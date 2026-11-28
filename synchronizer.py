import hashlib
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path
import joblib
import numpy as np
import pandas as pd

# Paths and constants
BASE_DIR = Path(__file__).resolve().parent
STATE_FILE = BASE_DIR / "models" / "active_user.json"
ML2_MODEL_PATH = BASE_DIR / "models" / "ml2_isolation_forest.pkl"
DATASET_EXCEL_PATH = BASE_DIR / "dataset" / "user_history.xlsx"

# In-memory model cache to avoid duplicate disk reads
_CACHED_ML2 = None
_CACHED_USER_ID = None


def get_saved_user_id():
    """Read the previously trained user ID from persistent state file."""
    if not STATE_FILE.exists():
        return None
    try:
        with open(STATE_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)
            return data.get("user_id")
    except Exception:
        return None


def get_history_fingerprint(user_history=DATASET_EXCEL_PATH):
    """Return a content fingerprint for the history used to train ML2."""
    if isinstance(user_history, (str, Path)):
        history_path = Path(user_history)
        if not history_path.exists():
            raise FileNotFoundError(f"User history file not found: {history_path}")
        digest = hashlib.sha256()
        with history_path.open("rb") as history_file:
            for chunk in iter(lambda: history_file.read(1024 * 1024), b""):
                digest.update(chunk)
        return digest.hexdigest()
    if isinstance(user_history, pd.DataFrame):
        digest = hashlib.sha256()
        digest.update(pd.util.hash_pandas_object(user_history, index=True).values.tobytes())
        digest.update(repr(tuple(user_history.columns)).encode("utf-8"))
        return digest.hexdigest()
    raise ValueError("user_history must be a file path (str/Path) or a pandas DataFrame.")


def get_saved_history_fingerprint():
    """Read the history fingerprint associated with the saved ML2 model."""
    if not STATE_FILE.exists():
        return None
    try:
        with STATE_FILE.open("r", encoding="utf-8") as state_file:
            return json.load(state_file).get("history_fingerprint")
    except (OSError, json.JSONDecodeError):
        return None


def save_user_id(user_id, history_fingerprint):
    """Save the user ID and history fingerprint associated with the trained model."""
    STATE_FILE.parent.mkdir(parents=True, exist_ok=True)
    with STATE_FILE.open("w", encoding="utf-8") as state_file:
        json.dump(
            {
                "user_id": str(user_id),
                "history_fingerprint": history_fingerprint,
            },
            state_file,
            indent=2,
        )


def prepare_user_history_file(user_history):
    """
    Ensure the user history is available at dataset/user_history.xlsx
    as expected by ml_2.py training pipeline.
    """
    DATASET_EXCEL_PATH.parent.mkdir(parents=True, exist_ok=True)

    if isinstance(user_history, (str, Path)):
        src_path = Path(user_history)
        if not src_path.exists():
            raise FileNotFoundError(f"User history file not found: {src_path}")
        # If it's not already the target file, copy it over
        if src_path.resolve() != DATASET_EXCEL_PATH.resolve():
            shutil.copy2(src_path, DATASET_EXCEL_PATH)
    elif isinstance(user_history, pd.DataFrame):
        user_history.to_excel(DATASET_EXCEL_PATH, index=False)
    else:
        raise ValueError(
            "user_history must be a file path (str/Path) or a pandas DataFrame."
        )


def trigger_ml2_training(user_id, user_history):
    """
    Executes the existing ml_2.py script using subprocess without modifying it.
    """
    print(f"\n[Synchronizer] User change or missing model detected. Retraining ML2 for user: {user_id}...")

    # 1. Place the user's history file at dataset/user_history.xlsx
    prepare_user_history_file(user_history)

    # 2. Run ml_2.py in a separate process via sys.executable
    script_path = BASE_DIR / "ml_2.py"
    if not script_path.exists():
        raise FileNotFoundError(f"Training script not found: {script_path}")

    result = subprocess.run(
        [sys.executable, str(script_path)],
        cwd=str(BASE_DIR),
        capture_output=True,
        text=True
    )

    if result.returncode != 0:
        error_msg = result.stderr.strip() or result.stdout.strip()
        print(f"[Synchronizer] ML2 training failed with return code {result.returncode}!")
        raise RuntimeError(f"ML2 training failed:\n{error_msg}")

    print("[Synchronizer] ML2 retraining finished successfully.")

    # 3. Update persistent state file only upon success
    save_user_id(user_id, get_history_fingerprint(user_history))


def retrain_ml2_model(user_id, user_history):
    """Train ML2 on the supplied history and refresh the in-memory model cache."""
    global _CACHED_USER_ID
    trigger_ml2_training(user_id, user_history)
    load_ml2_model()
    _CACHED_USER_ID = str(user_id)


def load_ml2_model():
    """
    Loads models/ml2_isolation_forest.pkl containing preprocessor and model.
    """
    global _CACHED_ML2
    if not ML2_MODEL_PATH.exists():
        raise FileNotFoundError(f"ML2 model artifact not found at {ML2_MODEL_PATH}")

    data = joblib.load(ML2_MODEL_PATH)
    if not isinstance(data, dict) or "preprocessor" not in data or "model" not in data:
        raise ValueError("Invalid ML2 artifact structure. Expected dict with 'preprocessor' and 'model'.")

    _CACHED_ML2 = data
    return data


def format_transaction_df(transaction):
    """
    Standardizes new_transaction dictionary into a DataFrame with required columns
    and calculates new balances if not present, matching ml_2.py logic.
    """
    if isinstance(transaction, dict):
        df = pd.DataFrame([transaction])
    elif isinstance(transaction, pd.DataFrame):
        df = transaction.copy()
    else:
        raise ValueError("new_transaction must be a dict or pandas DataFrame.")

    # Lowercase column names
    df.columns = df.columns.str.strip().str.lower()
    df["type"] = df["type"].astype(str).str.strip().str.upper()

    # Ensure amount and old balance are numeric
    for col in ["amount", "oldbalanceorg"]:
        if col in df.columns:
            df[col] = pd.to_numeric(df[col], errors="coerce").fillna(0.0)

    if "oldbalancedest" in df.columns:
        df["oldbalancedest"] = pd.to_numeric(df["oldbalancedest"], errors="coerce").fillna(0.0)
    else:
        df["oldbalancedest"] = 0.0

    # Auto-derive new balances if missing, mirroring ml_2.py derivation
    if "newbalanceorig" not in df.columns:
        is_cash_in = df["type"].eq("CASH_IN").fillna(False)
        df["newbalanceorig"] = np.where(
            is_cash_in,
            df["oldbalanceorg"] + df["amount"],
            np.maximum(df["oldbalanceorg"] - df["amount"], 0.0)
        )

    if "newbalancedest" not in df.columns:
        is_merchant = False
        if "namedest" in df.columns:
            is_merchant = df["namedest"].astype(str).str.upper().str.startswith("M", na=False)
        is_cash_in = df["type"].eq("CASH_IN").fillna(False)

        df["newbalancedest"] = np.where(
            is_merchant,
            0.0,
            np.where(
                is_cash_in,
                np.maximum(df["oldbalancedest"] - df["amount"], 0.0),
                df["oldbalancedest"] + df["amount"]
            )
        )

    return df


def calibrate_if_score(decision_function_value):
    """
    Calibrates Isolation Forest decision_function into a 0-100 risk score.

    Isolation Forest decision_function(x):
      - Positive scores (> 0) indicate normal / inlier transactions (decision_func up to ~0.25).
      - Zero is the default separation boundary.
      - Negative scores (< 0) indicate anomalies / outliers (down to ~ -0.35 or lower).

    Calibration:
      Anomaly score = -decision_function
      We map this via sigmoid: risk_score = 100 / (1 + exp(-k * anomaly_score))
      With k=12:
        decision_function = +0.25 (very normal) -> anomaly = -0.25 -> risk ~ 4.7%
        decision_function = +0.10 (normal)      -> anomaly = -0.10 -> risk ~ 23%
        decision_function =  0.00 (boundary)    -> anomaly =  0.00 -> risk = 50%
        decision_function = -0.15 (anomalous)   -> anomaly = +0.15 -> risk ~ 85.8%
        decision_function = -0.25 (critical)    -> anomaly = +0.25 -> risk ~ 95.3%
    """
    anomaly_score = -float(decision_function_value)
    k = 12.0
    risk = 100.0 / (1.0 + np.exp(-k * anomaly_score))
    return round(float(np.clip(risk, 0.0, 100.0)), 2)


def get_ml2_score(user_id, new_transaction, user_history):
    """
    Coordinates ML2 check, retraining if necessary, and scores the incoming transaction.

    Returns:
        dict with:
            - risk_score (0-100 float)
            - decision_function (raw float)
            - prediction ("USUAL" or "UNUSUAL")
            - retrained (bool)
    """
    global _CACHED_ML2, _CACHED_USER_ID

    saved_user_id = get_saved_user_id()
    current_history_fingerprint = get_history_fingerprint(user_history)
    saved_history_fingerprint = get_saved_history_fingerprint()
    need_retrain = False

    # Check conditions for retraining:
    # 1. Missing model artifact
    # 2. No previously saved user
    # 3. Incoming user_id != saved user_id
    # 4. The active user history has changed since training
    if not ML2_MODEL_PATH.exists():
        need_retrain = True
    elif saved_user_id is None:
        need_retrain = True
    elif str(saved_user_id) != str(user_id):
        need_retrain = True
    elif saved_history_fingerprint != current_history_fingerprint:
        need_retrain = True

    if need_retrain:
        retrain_ml2_model(user_id, user_history)
        ml2_bundle = _CACHED_ML2
    else:
        # Reuse existing model
        if _CACHED_ML2 is None or _CACHED_USER_ID != str(user_id):
            ml2_bundle = load_ml2_model()
            _CACHED_USER_ID = str(user_id)
        else:
            ml2_bundle = _CACHED_ML2

    preprocessor = ml2_bundle["preprocessor"]
    model = ml2_bundle["model"]

    # Format new_transaction
    tx_df = format_transaction_df(new_transaction)
    tx_processed = preprocessor.transform(tx_df)

    # Prediction and anomaly score
    raw_pred = model.predict(tx_processed)[0]
    dec_func = model.decision_function(tx_processed)[0]

    risk_score = calibrate_if_score(dec_func)
    prediction = "UNUSUAL" if raw_pred == -1 else "USUAL"

    return {
        "risk_score": risk_score,
        "decision_function": float(dec_func),
        "prediction": prediction,
        "retrained": need_retrain
    }
