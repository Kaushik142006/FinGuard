"""
tab5_batch_screening.py
=======================
Batch Transaction Screening engine for FinGuard Tab 5.

Processes every uploaded transaction independently through:
  - Random Forest (ML1)   — using existing unified_result.get_ml1_risk_score()
  - Rule-Based Engine     — using existing unified_result.get_rule_engine_risk_score()
  - Unified Result        — using a 2-engine weighted average (no Isolation Forest in Tab 5)

Does NOT modify or import the Isolation Forest (ML2).
Does NOT retrain any model.
Reuses all existing backend functions through imports.
"""

from __future__ import annotations

import io
import math
from datetime import datetime
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

# ── Reuse existing backend functions ──────────────────────────────────────────
from unified_result import get_ml1_risk_score, get_rule_engine_risk_score

# ── Project paths ─────────────────────────────────────────────────────────────
BASE_DIR = Path(__file__).resolve().parent
USER_HISTORY_PATH = BASE_DIR / "dataset" / "user_history.xlsx"

# ── Required columns the uploaded file must contain ───────────────────────────
REQUIRED_UPLOAD_COLS = [
    "type",
    "amount",
    "nameorig",
    "oldbalanceorg",
    "namedest",
    "oldbalancedest",
]


# ─────────────────────────────────────────────────────────────────────────────
# 1.  INPUT VALIDATION
# ─────────────────────────────────────────────────────────────────────────────

def validate_upload(df: pd.DataFrame) -> None:
    """
    Raises ValueError with a human-readable message if the DataFrame is
    missing required columns or contains no rows.
    """
    if len(df) == 0:
        raise ValueError("The uploaded file contains no data rows.")

    lower_cols = [c.strip().lower() for c in df.columns]
    missing = [req for req in REQUIRED_UPLOAD_COLS if req not in lower_cols]
    if missing:
        raise ValueError(
            f"The uploaded file is missing required column(s): {missing}. "
            f"Required columns are: {REQUIRED_UPLOAD_COLS}"
        )


# ─────────────────────────────────────────────────────────────────────────────
# 2.  BALANCE CALCULATION
# ─────────────────────────────────────────────────────────────────────────────

def _calc_new_balances(df: pd.DataFrame) -> pd.DataFrame:
    """
    Appends `newbalanceorig` and `newbalancedest` columns derived from the
    PaySim transaction-type semantics used in the training dataset (Fraud.csv).

    Rules confirmed by inspecting Fraud.csv:

        CASH_IN   : money flows INTO origin account from destination ATM/merchant
                    newbalanceorig  = oldbalanceorg  + amount
                    newbalancedest  = max(oldbalancedest - amount, 0)   (ATM/merchant drains)

        PAYMENT   : payment from origin to merchant (dest balance stays 0 in PaySim)
                    newbalanceorig  = max(oldbalanceorg  - amount, 0)
                    newbalancedest  = oldbalancedest   (merchants are not tracked)

        CASH_OUT  : cash withdrawn by origin via agent (dest account is agent)
                    newbalanceorig  = max(oldbalanceorg  - amount, 0)
                    newbalancedest  = oldbalancedest + amount

        TRANSFER  : direct fund transfer from origin to destination customer
                    newbalanceorig  = max(oldbalanceorg  - amount, 0)
                    newbalancedest  = oldbalancedest + amount

        DEBIT     : debit from origin, destination receives (like TRANSFER)
                    newbalanceorig  = max(oldbalanceorg  - amount, 0)
                    newbalancedest  = oldbalancedest + amount

        Default   : treat as debit-like (subtract from origin, add to dest)

    Note: The existing unified_result.get_ml1_risk_score() already performs
    an equivalent derivation when these columns are absent, so the values
    computed here will be consistent with that implementation.
    """
    df = df.copy()
    tx_type = df["type"].astype(str).str.strip().str.upper()
    amount = df["amount"]
    old_orig = df["oldbalanceorg"]
    old_dest = df["oldbalancedest"]

    is_cash_in = tx_type == "CASH_IN"
    is_payment = tx_type == "PAYMENT"

    # newbalanceorig
    new_orig = np.where(
        is_cash_in,
        old_orig + amount,
        np.maximum(old_orig - amount, 0.0)
    )

    # newbalancedest
    # PAYMENT destinations are merchants (always 0 in PaySim model)
    new_dest = np.where(
        is_cash_in,
        np.maximum(old_dest - amount, 0.0),
        np.where(
            is_payment,
            old_dest,                   # merchant dest unchanged
            old_dest + amount           # CASH_OUT / TRANSFER / DEBIT
        )
    )

    df["newbalanceorig"] = np.round(new_orig, 2)
    df["newbalancedest"] = np.round(new_dest, 2)
    return df


# ─────────────────────────────────────────────────────────────────────────────
# 3.  UNIFIED RESULT — 2-ENGINE VERSION (no Isolation Forest)
# ─────────────────────────────────────────────────────────────────────────────

def _compute_batch_unified(rf_res: dict, rule_res: dict) -> dict:
    """
    Combines RF and Rule Engine scores with equal weight (50/50) since
    Tab 5 deliberately omits the Isolation Forest (ML2) model.

    Risk thresholds mirror the existing compute_unified_result() in
    unified_result.py so classifications stay consistent.
    """
    rf_score = float(rf_res.get("risk_score", 0.0))
    rule_score = float(rule_res.get("risk_score", 0.0))

    final_score = round((rf_score + rule_score) / 2.0, 2)

    if final_score >= 80.0:
        risk_level = "CRITICAL"
    elif final_score >= 60.0:
        risk_level = "HIGH"
    elif final_score >= 35.0:
        risk_level = "MEDIUM"
    else:
        risk_level = "LOW"

    prediction = "UNUSUAL" if final_score >= 50.0 else "USUAL"

    return {
        "risk_score": final_score,
        "risk_level": risk_level,
        "prediction": prediction,
        "detector_scores": {
            "random_forest": {
                "risk_score": rf_score,
                "prediction": rf_res.get("prediction"),
            },
            "rule_engine": {
                "risk_score": rule_score,
                "risk_level": rule_res.get("risk_level"),
                "prediction": rule_res.get("prediction"),
                "triggered_rules": rule_res.get("triggered_rules", []),
            },
        },
    }


# ─────────────────────────────────────────────────────────────────────────────
# 4.  CORE BATCH PROCESSING
# ─────────────────────────────────────────────────────────────────────────────

def process_batch(
    df_input: pd.DataFrame,
    user_history_path: str | Path = USER_HISTORY_PATH,
    progress_callback=None,
) -> list[dict]:
    """
    Processes every transaction in `df_input` independently through the
    Random Forest and Rule-Based Engine, then computes the unified result.

    Args:
        df_input            : DataFrame with the validated + balance-enriched
                              transaction rows.
        user_history_path   : Path to user_history.xlsx (or DataFrame) used
                              by the Rule Engine to build the financial profile.
        progress_callback   : Optional callable(current_index, total) for UI
                              progress updates.

    Returns:
        List of result dicts, one per row. Failed rows include an `error` key.
    """
    results: list[dict] = []
    total = len(df_input)

    for idx, row in df_input.iterrows():
        if progress_callback:
            progress_callback(len(results), total)

        row_data = row.to_dict()
        row_num = idx + 1  # 1-based for display

        try:
            tx = {
                "type": str(row_data.get("type", "")).strip().upper(),
                "amount": float(row_data.get("amount", 0.0)),
                "nameorig": str(row_data.get("nameorig", "")).strip(),
                "oldbalanceorg": float(row_data.get("oldbalanceorg", 0.0)),
                "newbalanceorig": float(row_data.get("newbalanceorig", 0.0)),
                "namedest": str(row_data.get("namedest", "")).strip(),
                "oldbalancedest": float(row_data.get("oldbalancedest", 0.0)),
                "newbalancedest": float(row_data.get("newbalancedest", 0.0)),
            }

            # Validate numeric sanity
            for field in ["amount", "oldbalanceorg", "newbalanceorig", "oldbalancedest", "newbalancedest"]:
                v = tx[field]
                if math.isnan(v) or math.isinf(v):
                    raise ValueError(f"Field '{field}' has an invalid numeric value ({v}).")

            if not tx["type"]:
                raise ValueError("Transaction 'type' is empty or missing.")

            # ML1 — Random Forest
            rf_res = get_ml1_risk_score(new_transaction=tx)

            # Rule Engine
            rule_res = get_rule_engine_risk_score(
                new_transaction=tx,
                user_history=user_history_path,
            )

            # Unified (2-engine)
            unified_res = _compute_batch_unified(rf_res, rule_res)

            results.append({
                "row_num": row_num,
                "status": "ok",
                # Original + calculated columns
                "type": tx["type"],
                "amount": tx["amount"],
                "nameorig": tx["nameorig"],
                "oldbalanceorg": tx["oldbalanceorg"],
                "newbalanceorig": tx["newbalanceorig"],
                "namedest": tx["namedest"],
                "oldbalancedest": tx["oldbalancedest"],
                "newbalancedest": tx["newbalancedest"],
                # Detection outputs
                "rf_risk_score": rf_res.get("risk_score"),
                "rf_prediction": rf_res.get("prediction"),
                "rule_risk_score": rule_res.get("risk_score"),
                "rule_prediction": rule_res.get("prediction"),
                "rule_risk_level": rule_res.get("risk_level"),
                "rule_triggered": ", ".join(rule_res.get("triggered_rules", [])) or "None",
                "unified_risk_score": unified_res.get("risk_score"),
                "unified_risk_level": unified_res.get("risk_level"),
                "unified_prediction": unified_res.get("prediction"),
                "is_suspicious": unified_res.get("prediction") == "UNUSUAL",
            })

        except Exception as exc:
            results.append({
                "row_num": row_num,
                "status": "error",
                "error": str(exc),
                # Preserve original fields even on error
                "type": str(row_data.get("type", "")),
                "amount": row_data.get("amount"),
                "nameorig": str(row_data.get("nameorig", "")),
                "oldbalanceorg": row_data.get("oldbalanceorg"),
                "newbalanceorig": row_data.get("newbalanceorig", None),
                "namedest": str(row_data.get("namedest", "")),
                "oldbalancedest": row_data.get("oldbalancedest"),
                "newbalancedest": row_data.get("newbalancedest", None),
                "rf_risk_score": None,
                "rf_prediction": "ERROR",
                "rule_risk_score": None,
                "rule_prediction": "ERROR",
                "rule_risk_level": "UNKNOWN",
                "rule_triggered": "N/A",
                "unified_risk_score": None,
                "unified_risk_level": "UNKNOWN",
                "unified_prediction": "ERROR",
                "is_suspicious": False,
            })

    if progress_callback:
        progress_callback(total, total)

    return results


# ─────────────────────────────────────────────────────────────────────────────
# 5.  SUMMARY STATISTICS
# ─────────────────────────────────────────────────────────────────────────────

def build_summary(results: list[dict]) -> dict:
    """
    Computes summary statistics from the processed results list.
    Returns a dict suitable for JSON serialisation and PDF rendering.
    """
    total_uploaded = len(results)
    successful = [r for r in results if r["status"] == "ok"]
    failed = [r for r in results if r["status"] == "error"]

    suspicious = [r for r in successful if r.get("is_suspicious")]
    safe = [r for r in successful if not r.get("is_suspicious")]

    total_amount = sum(
        float(r["amount"]) for r in successful if r.get("amount") is not None
    )
    suspicious_amount = sum(
        float(r["amount"]) for r in suspicious if r.get("amount") is not None
    )
    safe_amount = sum(
        float(r["amount"]) for r in safe if r.get("amount") is not None
    )

    # RF summary
    rf_suspicious = sum(1 for r in successful if r.get("rf_prediction") == "UNUSUAL")
    rf_safe = sum(1 for r in successful if r.get("rf_prediction") == "USUAL")

    # Rule Engine summary
    rule_suspicious = sum(1 for r in successful if r.get("rule_prediction") == "UNUSUAL")
    rule_safe = sum(1 for r in successful if r.get("rule_prediction") == "USUAL")

    return {
        "total_uploaded": total_uploaded,
        "total_processed": len(successful),
        "total_failed": len(failed),
        "total_suspicious": len(suspicious),
        "total_safe": len(safe),
        "total_amount": round(total_amount, 2),
        "suspicious_amount": round(suspicious_amount, 2),
        "safe_amount": round(safe_amount, 2),
        "rf_suspicious": rf_suspicious,
        "rf_safe": rf_safe,
        "rule_suspicious": rule_suspicious,
        "rule_safe": rule_safe,
        "generated_at": datetime.now().isoformat(),
    }


# ─────────────────────────────────────────────────────────────────────────────
# 6.  EXCEL EXPORT
# ─────────────────────────────────────────────────────────────────────────────

def generate_excel_report(results: list[dict], summary: dict) -> bytes:
    """
    Builds and returns a professional Excel workbook (.xlsx) in memory.

    Sheet 1 — Batch Screening Summary   : key metrics table
    Sheet 2 — Full Transaction Results  : complete per-row table
    """
    output = io.BytesIO()

    with pd.ExcelWriter(output, engine="openpyxl") as writer:
        # ── Sheet 1: Summary ──────────────────────────────────────────────
        summary_data = {
            "Metric": [
                "Total Transactions Uploaded",
                "Total Successfully Processed",
                "Total Failed / Error",
                "Total Suspicious Transactions",
                "Total Safe Transactions",
                "Total Transaction Amount (\u0024)",
                "Total Suspicious Amount (\u0024)",
                "Total Safe Amount (\u0024)",
                "Random Forest — Suspicious",
                "Random Forest — Safe",
                "Rule Engine — Suspicious",
                "Rule Engine — Safe",
                "Report Generated At",
            ],
            "Value": [
                summary["total_uploaded"],
                summary["total_processed"],
                summary["total_failed"],
                summary["total_suspicious"],
                summary["total_safe"],
                f"{summary['total_amount']:,.2f}",
                f"{summary['suspicious_amount']:,.2f}",
                f"{summary['safe_amount']:,.2f}",
                summary["rf_suspicious"],
                summary["rf_safe"],
                summary["rule_suspicious"],
                summary["rule_safe"],
                summary["generated_at"],
            ],
        }
        df_summary = pd.DataFrame(summary_data)
        df_summary.to_excel(writer, sheet_name="Batch Screening Summary", index=False)

        # Apply basic formatting to summary sheet
        ws_sum = writer.sheets["Batch Screening Summary"]
        ws_sum.column_dimensions["A"].width = 38
        ws_sum.column_dimensions["B"].width = 28

        try:
            from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
            from openpyxl.utils import get_column_letter

            header_font = Font(name="Calibri", bold=True, color="FFFFFF", size=11)
            header_fill = PatternFill("solid", fgColor="0F2942")
            center_align = Alignment(horizontal="center", vertical="center")
            left_align = Alignment(horizontal="left", vertical="center")
            thin_side = Side(style="thin", color="CBD5E1")
            thin_border = Border(left=thin_side, right=thin_side, top=thin_side, bottom=thin_side)

            # Header row
            for cell in ws_sum[1]:
                cell.font = header_font
                cell.fill = header_fill
                cell.alignment = center_align
                cell.border = thin_border

            # Data rows
            highlight_rows = {4, 5, 6, 7, 8}  # suspicious / safe rows
            for row_idx, row in enumerate(ws_sum.iter_rows(min_row=2), start=2):
                fill_color = "FEF2F2" if row_idx in highlight_rows else "F8FAFC"
                row_fill = PatternFill("solid", fgColor=fill_color)
                for cell in row:
                    cell.fill = row_fill
                    cell.alignment = left_align
                    cell.border = thin_border
        except Exception:
            pass  # Formatting is best-effort

        # ── Sheet 2: Full Results ─────────────────────────────────────────
        result_rows = []
        for r in results:
            result_rows.append({
                "Type": r.get("type", ""),
                "Amount": r.get("amount"),
                "Origin Account": r.get("nameorig", ""),
                "Old Origin Balance": r.get("oldbalanceorg"),
                "New Origin Balance": r.get("newbalanceorig"),
                "Destination Account": r.get("namedest", ""),
                "Old Dest Balance": r.get("oldbalancedest"),
                "New Dest Balance": r.get("newbalancedest"),
                "RF Risk Score": r.get("rf_risk_score"),
                "RF Prediction": r.get("rf_prediction", ""),
                "Rule Risk Score": r.get("rule_risk_score"),
                "Rule Prediction": r.get("rule_prediction", ""),
                "Rule Level": r.get("rule_risk_level", ""),
                "Triggered Rules": r.get("rule_triggered", ""),
                "Unified Risk Score": r.get("unified_risk_score"),
                "Unified Risk Level": r.get("unified_risk_level", ""),
                "Final Result": r.get("unified_prediction", ""),
                "Processing Status": r.get("status", ""),
                "Error": r.get("error", ""),
            })

        df_results = pd.DataFrame(result_rows)
        df_results.to_excel(writer, sheet_name="Transaction Results", index=False)

        # Format results sheet
        ws_res = writer.sheets["Transaction Results"]
        col_widths = {
            "A": 12, "B": 14, "C": 16, "D": 18, "E": 18,
            "F": 16, "G": 18, "H": 18, "I": 14, "J": 14,
            "K": 14, "L": 14, "M": 12, "N": 28, "O": 18,
            "P": 18, "Q": 14, "R": 18, "S": 30,
        }
        for col_letter, width in col_widths.items():
            ws_res.column_dimensions[col_letter].width = width

        try:
            from openpyxl.styles import Font, PatternFill, Alignment, Border, Side

            header_font = Font(name="Calibri", bold=True, color="FFFFFF", size=10)
            header_fill = PatternFill("solid", fgColor="0F2942")
            center_align = Alignment(horizontal="center", vertical="center", wrap_text=True)
            left_align = Alignment(horizontal="left", vertical="center")
            thin_side = Side(style="thin", color="CBD5E1")
            thin_border = Border(left=thin_side, right=thin_side, top=thin_side, bottom=thin_side)
            suspicious_fill = PatternFill("solid", fgColor="FEE2E2")
            safe_fill = PatternFill("solid", fgColor="DCFCE7")
            error_fill = PatternFill("solid", fgColor="FEF9C3")

            for cell in ws_res[1]:
                cell.font = header_font
                cell.fill = header_fill
                cell.alignment = center_align
                cell.border = thin_border

            final_result_col = 17  # column Q = "Final Result"
            status_col = 18        # column R = "Processing Status"

            for row in ws_res.iter_rows(min_row=2):
                final_val = row[final_result_col - 1].value
                status_val = row[status_col - 1].value

                if status_val == "error":
                    row_fill = error_fill
                elif final_val == "UNUSUAL":
                    row_fill = suspicious_fill
                else:
                    row_fill = safe_fill

                for cell in row:
                    cell.fill = row_fill
                    cell.alignment = left_align
                    cell.border = thin_border
        except Exception:
            pass  # Formatting is best-effort

    output.seek(0)
    return output.read()


# ─────────────────────────────────────────────────────────────────────────────
# 7.  PUBLIC ENTRY POINT
# ─────────────────────────────────────────────────────────────────────────────

def run_batch_screening(
    file_bytes: bytes,
    filename: str,
    user_history_path: str | Path = USER_HISTORY_PATH,
    progress_callback=None,
) -> tuple[list[dict], dict, bytes]:
    """
    Full pipeline: parse → validate → enrich balances → screen → summarise → Excel.

    Args:
        file_bytes          : Raw bytes of the uploaded Excel or CSV file.
        filename            : Original filename (used to detect extension).
        user_history_path   : Path to user_history.xlsx for the Rule Engine.
        progress_callback   : Optional callable(current, total) for progress.

    Returns:
        (results, summary, excel_bytes)
            results       — list of per-row result dicts
            summary       — aggregate statistics dict
            excel_bytes   — raw bytes of the generated Excel report
    """
    suffix = Path(filename).suffix.lower()
    if suffix not in (".xlsx", ".xls", ".csv"):
        raise ValueError(
            f"Unsupported file format '{suffix}'. "
            "Please upload an Excel (.xlsx, .xls) or CSV (.csv) file."
        )

    # Parse
    buf = io.BytesIO(file_bytes)
    if suffix == ".csv":
        try:
            df_raw = pd.read_csv(buf)
        except Exception as exc:
            raise ValueError(f"Could not parse CSV file: {exc}") from exc
    else:
        try:
            df_raw = pd.read_excel(buf)
        except Exception as exc:
            raise ValueError(f"Could not parse Excel file: {exc}") from exc

    # Normalise column names
    df_raw.columns = df_raw.columns.str.strip().str.lower()

    # Validate
    validate_upload(df_raw)

    # Keep only required columns (drop any extras silently)
    df_work = df_raw[REQUIRED_UPLOAD_COLS].copy()

    # Cast types
    df_work["type"] = df_work["type"].astype(str).str.strip().str.upper()
    for col in ["amount", "oldbalanceorg", "oldbalancedest"]:
        df_work[col] = pd.to_numeric(df_work[col], errors="coerce")

    # Drop rows where numeric coercion produced NaN (non-numeric data)
    invalid_mask = df_work[["amount", "oldbalanceorg", "oldbalancedest"]].isna().any(axis=1)
    if invalid_mask.all():
        raise ValueError(
            "All rows in the uploaded file have invalid numeric values in "
            "'amount', 'oldbalanceorg', or 'oldbalancedest'."
        )
    # Keep track of original row numbers before dropping
    df_work = df_work.reset_index(drop=True)

    # Calculate missing balance columns
    df_work = _calc_new_balances(df_work)

    # Process each row
    results = process_batch(
        df_input=df_work,
        user_history_path=user_history_path,
        progress_callback=progress_callback,
    )

    # Build summary
    summary = build_summary(results)

    # Generate Excel report
    excel_bytes = generate_excel_report(results, summary)

    return results, summary, excel_bytes
