from pathlib import Path
from functools import lru_cache
import math
import joblib
import pandas as pd
import numpy as np

# Rule Engine import (using existing rule_based_detection function)
from rule_engine import rule_based_detection

BASE_DIR = Path(__file__).resolve().parent
MODELS_DIR = BASE_DIR / "models"

# ML1 Artifact paths
RF_MODEL_PATHS = [
    MODELS_DIR / "ml1_finguard_fraud_detector.pkl",
    MODELS_DIR / "ml_finguard_fraud_detector.pkl",
    MODELS_DIR / "ml_swingard_fraud_detector.pkl"
]

RF_PREPROCESSOR_PATHS = [
    MODELS_DIR / "ml1_finguard_preprocessor.pkl",
    MODELS_DIR / "ml_one_finguard_preprocessor.pkl",
    MODELS_DIR / "finguard_preprocessor.pkl"
]


@lru_cache(maxsize=1)
def load_ml1_artifacts():
    """
    Loads saved Random Forest model and preprocessor once.
    """
    rf_model_path = next((p for p in RF_MODEL_PATHS if p.is_file()), None)
    if rf_model_path is None:
        raise FileNotFoundError(f"Random Forest model not found in {MODELS_DIR}")

    rf_prep_path = next((p for p in RF_PREPROCESSOR_PATHS if p.is_file()), None)
    if rf_prep_path is None:
        raise FileNotFoundError(f"Random Forest preprocessor not found in {MODELS_DIR}")

    model = joblib.load(rf_model_path)
    preprocessor = joblib.load(rf_prep_path)
    return model, preprocessor


def get_ml1_risk_score(new_transaction):
    """
    Computes Random Forest risk score (0-100) for incoming transaction.
    """
    model, preprocessor = load_ml1_artifacts()

    if isinstance(new_transaction, dict):
        df = pd.DataFrame([new_transaction])
    elif isinstance(new_transaction, pd.DataFrame):
        df = new_transaction.copy()
    else:
        raise ValueError("new_transaction must be a dict or DataFrame.")

    df.columns = df.columns.str.strip().str.lower()
    df["type"] = df["type"].astype(str).str.strip().str.upper()

    # Calculate balances if missing
    for col in ["amount", "oldbalanceorg"]:
        if col in df.columns:
            df[col] = pd.to_numeric(df[col], errors="coerce").fillna(0.0)

    if "oldbalancedest" in df.columns:
        df["oldbalancedest"] = pd.to_numeric(df["oldbalancedest"], errors="coerce").fillna(0.0)
    else:
        df["oldbalancedest"] = 0.0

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

    features = preprocessor.transform(df)
    fraud_prob = float(model.predict_proba(features)[0, 1])
    risk_score = round(fraud_prob * 100.0, 2)

    return {
        "risk_score": risk_score,
        "fraud_probability": round(fraud_prob, 4),
        "prediction": "UNUSUAL" if fraud_prob >= 0.5 else "USUAL"
    }


# Cached user profile to avoid expensive re-reading and re-parsing of user_history.xlsx on every transaction
_CACHED_USER_PROFILE = None
_CACHED_PROFILE_SOURCE = None


def build_user_profile(user_history):
    """
    Builds and caches the user financial profile from the Excel user_history file.
    Re-reading an Excel file (.xlsx) with thousands of rows via pandas on every transaction
    is CPU and I/O expensive. We cache the computed profile in-memory and only recalculate
    when the source or file changes.
    """
    global _CACHED_USER_PROFILE, _CACHED_PROFILE_SOURCE

    # Check cache validity
    source_key = None
    if isinstance(user_history, (str, Path)):
        p = Path(user_history)
        if p.exists():
            # Use path + modification timestamp as cache key
            source_key = (str(p.resolve()), p.stat().st_mtime)

    if source_key is not None and source_key == _CACHED_PROFILE_SOURCE and _CACHED_USER_PROFILE is not None:
        return _CACHED_USER_PROFILE

    # Read Excel file or DataFrame
    if isinstance(user_history, (str, Path)):
        rule_df = pd.read_excel(user_history)
    elif isinstance(user_history, pd.DataFrame):
        rule_df = user_history.copy()
    else:
        raise ValueError("user_history must be a path or DataFrame.")

    rule_df.columns = rule_df.columns.str.strip().str.lower()
    required_cols = ["type", "amount", "nameorig", "oldbalanceorg", "namedest", "oldbalancedest"]
    for col in required_cols:
        if col not in rule_df.columns:
            rule_df[col] = np.nan

    rule_df = rule_df[required_cols].copy()
    rule_df["type"] = rule_df["type"].astype("string").str.strip().str.upper()

    for col in ["amount", "oldbalanceorg", "oldbalancedest"]:
        rule_df[col] = pd.to_numeric(rule_df[col], errors="coerce")

    rule_df.dropna(subset=required_cols, inplace=True)

    user_profile = {
        "total_transactions": len(rule_df),
        "total_transaction_amount": float(rule_df["amount"].sum()),
        "average_amount": float(rule_df["amount"].mean()) if len(rule_df) else 0.0,
        "median_amount": float(rule_df["amount"].median()) if len(rule_df) else 0.0,
        "maximum_amount": float(rule_df["amount"].max()) if len(rule_df) else 0.0,
        "amount_99_percentile": float(rule_df["amount"].quantile(0.99)) if len(rule_df) else 0.0,
        "average_origin_balance": float(rule_df["oldbalanceorg"].mean()) if len(rule_df) else 0.0,
        "average_destination_balance": float(rule_df["oldbalancedest"].mean()) if len(rule_df) else 0.0,
        "transaction_types": set(rule_df["type"].unique()),
        "known_destinations": set(rule_df["namedest"].dropna().astype(str).str.strip().str.upper())
    }

    if source_key is not None:
        _CACHED_PROFILE_SOURCE = source_key
        _CACHED_USER_PROFILE = user_profile

    return user_profile


def get_rule_engine_risk_score(new_transaction, user_history):
    """
    Executes rule_based_detection from rule_engine.py.
    """
    profile = build_user_profile(user_history)

    # Prepare transaction dict with expected fields
    tx_dict = {
        "amount": float(new_transaction.get("amount", 0.0)),
        "type": str(new_transaction.get("type", "")).strip().upper(),
        "namedest": str(new_transaction.get("namedest", "")).strip().upper(),
        "oldbalanceorg": float(new_transaction.get("oldbalanceorg", 0.0))
    }

    result = rule_based_detection(tx_dict, profile)
    return result


def compute_unified_result(rf_res, if_res, rule_res):
    """
    Combines detector scores into an equal-weight average:
        final_score = (rf_score + if_score + rule_score) / 3

    Risk Classifications:
      - >= 80: CRITICAL
      - 60 - 79.99: HIGH
      - 35 - 59.99: MEDIUM
      - < 35: LOW

    Prediction:
      - >= 50: UNUSUAL
      - < 50: USUAL
    """
    rf_score = float(rf_res.get("risk_score", 0.0))
    if_score = float(if_res.get("risk_score", 0.0))
    rule_score = float(rule_res.get("risk_score", 0.0))

    final_score = (rf_score + if_score + rule_score) / 3.0
    final_score = round(final_score, 2)

    # Risk level classification
    if final_score >= 80.0:
        risk_level = "CRITICAL"
    elif final_score >= 60.0:
        risk_level = "HIGH"
    elif final_score >= 35.0:
        risk_level = "MEDIUM"
    else:
        risk_level = "LOW"

    # Prediction
    prediction = "UNUSUAL" if final_score >= 50.0 else "USUAL"

    return {
        "risk_score": final_score,
        "risk_level": risk_level,
        "prediction": prediction,
        "detector_scores": {
            "random_forest": {
                "risk_score": rf_score,
                "prediction": rf_res.get("prediction")
            },
            "isolation_forest": {
                "risk_score": if_score,
                "prediction": if_res.get("prediction")
            },
            "rule_engine": {
                "risk_score": rule_score,
                "risk_level": rule_res.get("risk_level"),
                "prediction": rule_res.get("prediction"),
                "triggered_rules": rule_res.get("triggered_rules", [])
            }
        }
    }
