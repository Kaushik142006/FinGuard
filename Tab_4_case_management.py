# Tab_4_case_management.py
"""
FinGuard – Tab 4: Case Management
===================================
Central storage and review section for investigations completed in Tab 3.

Features:
1. Case Creation  – from Tab 3 investigation results, auto-generates a unique Case ID.
2. Case Dashboard – displays all cases with key metadata.
3. Case Details   – open a case and view all saved investigation data.
4. Case Decision  – record a final decision: Suspicious / Legitimate / Inconclusive.
5. Report Export  – generate a professional plain-text investigation report.

Persistence:
  Cases are stored in  cases/finguard_cases.json  relative to this file.
  DataFrames are serialised to list-of-dict records for JSON compatibility.
  NaN / NaT / pd.NA values are coerced to None so json.dumps never raises.
"""

from __future__ import annotations

import io
import json
import math
import re
from datetime import datetime
from pathlib import Path
from typing import Any

import pandas as pd

# ---------------------------------------------------------------------------
# PATHS
# ---------------------------------------------------------------------------

BASE_DIR = Path(__file__).resolve().parent
CASES_DIR = BASE_DIR / "cases"
CASES_FILE = CASES_DIR / "finguard_cases.json"

CASES_DIR.mkdir(parents=True, exist_ok=True)


# ---------------------------------------------------------------------------
# SERIALISATION HELPERS
# ---------------------------------------------------------------------------

def _coerce_value(val: Any) -> Any:
    """
    Recursively coerce a single value into a JSON-safe primitive.
    Handles:  NaN, NA, None, numpy scalar, pandas NA, sets, etc.
    """
    # Pandas NA / numpy NA
    try:
        import pandas as pd_inner
        if pd_inner.isna(val):
            return None
    except (TypeError, ValueError):
        pass

    # Python float / int NaN
    if isinstance(val, float) and math.isnan(val):
        return None

    # Numpy scalars -> Python builtins
    try:
        import numpy as np
        if isinstance(val, (np.integer,)):
            return int(val)
        if isinstance(val, (np.floating,)):
            return float(val)
        if isinstance(val, (np.bool_,)):
            return bool(val)
        if isinstance(val, (np.ndarray,)):
            return val.tolist()
    except ImportError:
        pass

    # sets -> sorted list
    if isinstance(val, set):
        return sorted([_coerce_value(v) for v in val])

    return val


def _safe_serialise(obj: Any) -> Any:
    """
    Recursively convert an arbitrary nested structure into something
    json.dumps can handle.
    """
    if isinstance(obj, dict):
        return {str(k): _safe_serialise(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return [_safe_serialise(item) for item in obj]
    if isinstance(obj, pd.DataFrame):
        return _safe_serialise(obj.to_dict(orient="records"))
    if isinstance(obj, pd.Series):
        return _safe_serialise(obj.tolist())
    return _coerce_value(obj)


def _df_from_records(records: list[dict] | None) -> pd.DataFrame:
    """Reconstruct a DataFrame from a list of dicts loaded from JSON."""
    if not records:
        return pd.DataFrame()
    return pd.DataFrame(records)


def _summary_for_record(record: dict) -> dict:
    """Return stored summary metadata, recovering legacy summaries from evidence."""
    summary = dict(record.get("summary") or {})
    investigation = record.get("investigation") or {}
    trigger = investigation.get("triggering_transaction")
    if isinstance(trigger, list):
        trigger = trigger[0] if trigger else {}
    elif isinstance(trigger, pd.DataFrame):
        trigger = trigger.iloc[0].to_dict() if not trigger.empty else {}
    elif not isinstance(trigger, dict):
        trigger = {}

    fields = {
        "triggering_sender": "nameorig",
        "triggering_destination": "namedest",
        "triggering_amount": "amount",
        "triggering_type": "type",
        "triggering_step": "step",
        "risk_score": "unified_risk_score",
        "risk_level": "unified_risk_level",
    }
    for summary_key, trigger_key in fields.items():
        if summary.get(summary_key) in (None, "") and trigger.get(trigger_key) is not None:
            summary[summary_key] = trigger[trigger_key]
    if not summary.get("connected_accounts"):
        summary["connected_accounts"] = investigation.get("connected_accounts", [])
    if not summary.get("suspicious_patterns"):
        summary["suspicious_patterns"] = len(investigation.get("suspicious_sequences") or [])
    return summary


# ---------------------------------------------------------------------------
# PERSISTENCE
# ---------------------------------------------------------------------------

def _load_all_cases() -> dict[str, dict]:
    """Return the cases dict from disk, or {} if file does not exist."""
    if not CASES_FILE.exists():
        return {}
    try:
        with open(CASES_FILE, "r", encoding="utf-8") as fh:
            return json.load(fh)
    except (json.JSONDecodeError, OSError):
        return {}


def _save_all_cases(cases: dict[str, dict]) -> None:
    """Write the full cases dict to disk atomically."""
    tmp = CASES_FILE.with_suffix(".tmp")
    with open(tmp, "w", encoding="utf-8") as fh:
        json.dump(cases, fh, indent=2, default=str)
    tmp.replace(CASES_FILE)


# ---------------------------------------------------------------------------
# CASE-ID GENERATOR
# ---------------------------------------------------------------------------

def _generate_case_id() -> str:
    """
    Generate the next sequential Case ID in the format FG-YYYY-NNNN.
    Reads existing cases to find the highest sequence number for the
    current year, then increments by 1.
    """
    year = datetime.now().year
    cases = _load_all_cases()
    pattern = re.compile(rf"FG-{year}-(\d{{4}})")
    max_seq = 0
    for case_id in cases:
        match = pattern.fullmatch(case_id)
        if match:
            max_seq = max(max_seq, int(match.group(1)))
    return f"FG-{year}-{max_seq + 1:04d}"


# ---------------------------------------------------------------------------
# FEATURE 1 – CASE CREATION
# ---------------------------------------------------------------------------

def create_case(investigation_result: dict) -> str:
    """
    Create a new case from a Tab 3 investigation result.

    Parameters
    ----------
    investigation_result : dict
        The dict returned by  investigate_transaction()  from Tab 3.
        Expected keys:
            triggering_transaction, associated_activity, connected_accounts,
            suspicious_sequences, evidence, timeline, evidence_classification

    Returns
    -------
    str
        The newly generated Case ID (e.g. "FG-2026-0001").

    Raises
    ------
    ValueError
        If investigation_result is empty or malformed.
    """
    if not investigation_result:
        raise ValueError("investigation_result must not be empty.")

    # -----------------------------------------------------------------
    # Extract triggering transaction metadata for the dashboard summary
    # -----------------------------------------------------------------
    trig_df = investigation_result.get("triggering_transaction")
    if isinstance(trig_df, pd.DataFrame) and not trig_df.empty:
        trig_row = trig_df.iloc[0]
        trig_tx_id   = str(trig_row.get("nameorig", ""))
        trig_dest    = str(trig_row.get("namedest", ""))
        trig_amount  = trig_row.get("amount")
        trig_type    = str(trig_row.get("type", ""))
        trig_step    = trig_row.get("step")
        risk_score   = trig_row.get("unified_risk_score")
        risk_level   = str(trig_row.get("unified_risk_level", ""))
    elif isinstance(trig_df, list) and trig_df:
        trig_row = trig_df[0]
        trig_tx_id = str(trig_row.get("nameorig", ""))
        trig_dest = str(trig_row.get("namedest", ""))
        trig_amount = trig_row.get("amount")
        trig_type = str(trig_row.get("type", ""))
        trig_step = trig_row.get("step")
        risk_score = trig_row.get("unified_risk_score")
        risk_level = str(trig_row.get("unified_risk_level", ""))
    elif isinstance(trig_df, dict):
        trig_tx_id   = str(trig_df.get("nameorig", ""))
        trig_dest    = str(trig_df.get("namedest", ""))
        trig_amount  = trig_df.get("amount")
        trig_type    = str(trig_df.get("type", ""))
        trig_step    = trig_df.get("step")
        risk_score   = trig_df.get("unified_risk_score")
        risk_level   = str(trig_df.get("unified_risk_level", ""))
    else:
        trig_tx_id = trig_dest = trig_type = risk_level = ""
        trig_amount = trig_step = risk_score = None

    connected_accounts = investigation_result.get("connected_accounts", [])
    if isinstance(connected_accounts, pd.Series):
        connected_accounts = connected_accounts.tolist()

    # -----------------------------------------------------------------
    # Serialise the full investigation result for storage
    # -----------------------------------------------------------------
    safe_result = _safe_serialise(investigation_result)

    case_id = _generate_case_id()
    now_str = datetime.now().isoformat(timespec="seconds")

    case_record = {
        "case_id":               case_id,
        "created_at":            now_str,
        "decision":              None,          # set later via record_decision()
        "decision_recorded_at":  None,
        # -- Dashboard summary --
        "summary": {
            "triggering_sender":      trig_tx_id,
            "triggering_destination": trig_dest,
            "triggering_amount":      _coerce_value(trig_amount),
            "triggering_type":        trig_type,
            "triggering_step":        _coerce_value(trig_step),
            "risk_score":             _coerce_value(risk_score),
            "risk_level":             risk_level,
            "connected_accounts":     _safe_serialise(connected_accounts),
            "suspicious_patterns":    _count_patterns(investigation_result),
        },
        # -- Full investigation data from Tab 3 --
        "investigation": safe_result,
    }

    cases = _load_all_cases()
    cases[case_id] = case_record
    _save_all_cases(cases)

    return case_id


def _count_patterns(investigation_result: dict) -> int:
    """Return the number of distinct suspicious patterns detected."""
    seq = investigation_result.get("suspicious_sequences")
    if isinstance(seq, pd.DataFrame):
        return len(seq)
    if isinstance(seq, list):
        return len(seq)
    return 0


# ---------------------------------------------------------------------------
# FEATURE 2 – CASE DASHBOARD
# ---------------------------------------------------------------------------

def get_case_dashboard() -> pd.DataFrame:
    """
    Return a DataFrame summarising all stored cases for the dashboard view.

    Columns:
        case_id, created_at, decision, triggering_sender,
        triggering_destination, triggering_amount, risk_level,
        risk_score, suspicious_patterns, connected_accounts_count
    """
    cases = _load_all_cases()
    if not cases:
        return pd.DataFrame(columns=[
            "case_id", "created_at", "decision",
            "triggering_sender", "triggering_destination",
            "triggering_amount", "risk_level", "risk_score",
            "suspicious_patterns", "connected_accounts_count"
        ])

    rows = []
    for case_id, record in cases.items():
        s = _summary_for_record(record)
        connected = s.get("connected_accounts", [])
        rows.append({
            "case_id":                   case_id,
            "created_at":                record.get("created_at", ""),
            "decision":                  record.get("decision") or "Pending",
            "triggering_sender":         s.get("triggering_sender", ""),
            "triggering_destination":    s.get("triggering_destination", ""),
            "triggering_amount":         s.get("triggering_amount"),
            "risk_level":                s.get("risk_level", ""),
            "risk_score":                s.get("risk_score"),
            "suspicious_patterns":       s.get("suspicious_patterns", 0),
            "connected_accounts_count":  len(connected) if isinstance(connected, list) else 0,
        })

    return pd.DataFrame(rows)


# ---------------------------------------------------------------------------
# FEATURE 3 – CASE DETAILS
# ---------------------------------------------------------------------------

def get_case_details(case_id: str) -> dict:
    """
    Retrieve the full stored investigation data for a given case.

    Parameters
    ----------
    case_id : str
        A valid Case ID such as "FG-2026-0001".

    Returns
    -------
    dict
        {
          "case_id":       str,
          "created_at":    str,
          "decision":      str | None,
          "summary":       dict,          <- dashboard-level metadata
          "triggering_transaction": pd.DataFrame,
          "associated_activity":    pd.DataFrame,
          "connected_accounts":     list,
          "suspicious_sequences":   pd.DataFrame,
          "evidence":               pd.DataFrame,
          "timeline":               pd.DataFrame,
          "evidence_classification": dict,
        }

    Raises
    ------
    KeyError
        If the case_id is not found in storage.
    """
    cases = _load_all_cases()
    if case_id not in cases:
        raise KeyError(f"Case '{case_id}' not found in FinGuard case storage.")

    record = cases[case_id]
    inv    = record.get("investigation", {})

    return {
        "case_id":                 record["case_id"],
        "created_at":              record.get("created_at", ""),
        "decision":                record.get("decision"),
        "decision_recorded_at":    record.get("decision_recorded_at"),
        "summary":                 _summary_for_record(record),
        # Reconstruct DataFrames from stored records
        "triggering_transaction":  _df_from_records(inv.get("triggering_transaction")),
        "associated_activity":     _df_from_records(inv.get("associated_activity")),
        "connected_accounts":      inv.get("connected_accounts", []),
        "suspicious_sequences":    _df_from_records(inv.get("suspicious_sequences")),
        "evidence":                _df_from_records(inv.get("evidence")),
        "timeline":                _df_from_records(inv.get("timeline")),
        "evidence_classification": inv.get("evidence_classification", {}),
    }


# ---------------------------------------------------------------------------
# FEATURE 4 – CASE DECISION
# ---------------------------------------------------------------------------

VALID_DECISIONS = {"Suspicious", "Legitimate", "Inconclusive"}


def record_decision(case_id: str, decision: str) -> None:
    """
    Record the investigator's final decision for a case.

    Parameters
    ----------
    case_id  : str  – A valid Case ID.
    decision : str  – One of "Suspicious", "Legitimate", "Inconclusive".

    Raises
    ------
    KeyError   – If case_id is not found.
    ValueError – If decision is not one of the allowed values.
    """
    if decision not in VALID_DECISIONS:
        raise ValueError(
            f"Invalid decision '{decision}'. "
            f"Must be one of: {sorted(VALID_DECISIONS)}"
        )

    cases = _load_all_cases()
    if case_id not in cases:
        raise KeyError(f"Case '{case_id}' not found in FinGuard case storage.")

    cases[case_id]["decision"]             = decision
    cases[case_id]["decision_recorded_at"] = datetime.now().isoformat(timespec="seconds")
    _save_all_cases(cases)


# ---------------------------------------------------------------------------
# FEATURE 5 – REPORT GENERATION
# ---------------------------------------------------------------------------

def generate_report(case_id: str) -> str:
    """
    Generate a professional plain-text investigation report for a case.

    The report covers:
      - Case metadata and decision
      - Triggering transaction details
      - Risk assessment (unified + individual detectors)
      - Connected accounts
      - Suspicious patterns
      - Evidence table (top 30 rows)
      - Investigation timeline (top 30 events)
      - Evidence classification summary

    Parameters
    ----------
    case_id : str  – A valid Case ID.

    Returns
    -------
    str
        Multi-line plain text formatted report.

    Raises
    ------
    KeyError – If the case is not found.
    """
    details = get_case_details(case_id)

    buf = io.StringIO()
    W   = 72  # report width

    def line(ch="─"):
        buf.write(ch * W + "\n")

    def header(title: str, ch="═"):
        buf.write("\n" + ch * W + "\n")
        buf.write(f"  {title}\n")
        buf.write(ch * W + "\n")

    def section(title: str):
        buf.write("\n" + "─" * W + "\n")
        buf.write(f"  {title}\n")
        buf.write("─" * W + "\n")

    def kv(label: str, value: Any, indent: int = 2):
        pad = " " * indent
        val = "N/A" if value is None or value == "" else str(value)
        buf.write(f"{pad}{label:<35}{val}\n")

    # ── HEADER ─────────────────────────────────────────────────────────
    header("FINGUARD – INVESTIGATION CASE REPORT", "═")
    buf.write(f"\n  Generated : {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}\n")
    kv("Case ID",          details["case_id"])
    kv("Created At",       details["created_at"])
    kv("Final Decision",   details["decision"] or "Pending")
    if details.get("decision_recorded_at"):
        kv("Decision Recorded", details["decision_recorded_at"])

    # ── TRIGGERING TRANSACTION ─────────────────────────────────────────
    section("1. TRIGGERING TRANSACTION")
    trig_df = details["triggering_transaction"]
    if not trig_df.empty:
        row = trig_df.iloc[0]
        kv("Sender Account",    row.get("nameorig", ""))
        kv("Destination Account", row.get("namedest", ""))
        amt = row.get("amount")
        kv("Amount",           f"{float(amt):,.2f}" if amt is not None else "N/A")
        kv("Transaction Type", row.get("type", ""))
        kv("Step",             row.get("step", ""))
    else:
        buf.write("  No triggering transaction data available.\n")

    # ── RISK ASSESSMENT ────────────────────────────────────────────────
    section("2. RISK ASSESSMENT")
    trig_df = details["triggering_transaction"]
    if not trig_df.empty:
        row = trig_df.iloc[0]
        kv("Unified Risk Score", row.get("unified_risk_score", ""))
        kv("Unified Risk Level", row.get("unified_risk_level", ""))

        # Individual detector results
        def _fmt_detector(label: str, result: Any):
            if result is None:
                buf.write(f"  {label}\n    (No result available)\n")
                return
            if isinstance(result, dict):
                rs  = result.get("risk_score", "N/A")
                pred = result.get("prediction", "N/A")
                buf.write(f"  {label}\n")
                buf.write(f"    Risk Score  : {rs}\n")
                buf.write(f"    Prediction  : {pred}\n")
                if "triggered_rules" in result:
                    rules = result["triggered_rules"] or []
                    buf.write(f"    Triggered   : {', '.join(rules) if rules else 'None'}\n")
            else:
                buf.write(f"  {label}: {result}\n")

        buf.write("\n  Individual Detector Results:\n")
        _fmt_detector("Random Forest (ML1)",    row.get("random_forest_result"))
        _fmt_detector("Isolation Forest (ML2)", row.get("isolation_forest_result"))
        _fmt_detector("Rule Engine",            row.get("rule_engine_result"))
    else:
        buf.write("  No risk assessment data available.\n")

    # ── CONNECTED ACCOUNTS ────────────────────────────────────────────
    section("3. CONNECTED ACCOUNTS")
    conn = details["connected_accounts"]
    if conn:
        for acc in conn:
            buf.write(f"  • {acc}\n")
    else:
        buf.write("  No connected accounts identified.\n")

    # ── SUSPICIOUS PATTERNS ───────────────────────────────────────────
    section("4. SUSPICIOUS PATTERNS DETECTED")
    seq_df = details["suspicious_sequences"]
    if not seq_df.empty:
        for idx, row in seq_df.iterrows():
            buf.write(f"\n  [{idx + 1}] Pattern : {row.get('pattern', '')}\n")
            buf.write(f"      Account : {row.get('account', '')}\n")
            buf.write(f"      Step    : {row.get('step', '')}\n")
            count = row.get("transaction_count", "")
            amt   = row.get("total_amount")
            buf.write(f"      Txns    : {count}  |  Total Amount: {float(amt):,.2f}\n"
                      if amt is not None else f"      Txns    : {count}\n")
            details_text = row.get("details", "")
            # Wrap detail text at ~65 chars
            if details_text:
                buf.write("      Detail  : ")
                words = str(details_text).split()
                line_len = 10
                for w in words:
                    if line_len + len(w) + 1 > 65:
                        buf.write("\n                ")
                        line_len = 16
                    buf.write(w + " ")
                    line_len += len(w) + 1
                buf.write("\n")
    else:
        buf.write("  No suspicious patterns detected.\n")

    # ── EVIDENCE TABLE ────────────────────────────────────────────────
    section("5. COLLECTED EVIDENCE  (up to 30 records)")
    ev_df = details["evidence"]
    if not ev_df.empty:
        display_ev = ev_df.head(30)
        col_widths = {"step": 6, "nameorig": 12, "namedest": 12,
                      "amount": 14, "evidence_category": 26}
        hdr_parts = [
            "Step".ljust(col_widths["step"]),
            "Sender".ljust(col_widths["nameorig"]),
            "Dest".ljust(col_widths["namedest"]),
            "Amount".rjust(col_widths["amount"]),
            "Category".ljust(col_widths["evidence_category"]),
        ]
        buf.write("  " + "  ".join(hdr_parts) + "\n")
        buf.write("  " + "  ".join("─" * w for w in col_widths.values()) + "\n")
        for _, r in display_ev.iterrows():
            step_v = str(r.get("step", "")).strip()
            orig_v = str(r.get("nameorig", "")).strip()[:12]
            dest_v = str(r.get("namedest", "")).strip()[:12]
            amt_v  = r.get("amount")
            amt_s  = f"{float(amt_v):>14,.2f}" if amt_v is not None else "            N/A"
            cat_v  = str(r.get("evidence_category", "")).strip()[:26]
            buf.write(
                f"  {step_v.ljust(col_widths['step'])}"
                f"  {orig_v.ljust(col_widths['nameorig'])}"
                f"  {dest_v.ljust(col_widths['namedest'])}"
                f"  {amt_s}"
                f"  {cat_v}\n"
            )
        if len(ev_df) > 30:
            buf.write(f"\n  ... and {len(ev_df) - 30} more records not shown.\n")
    else:
        buf.write("  No evidence records collected.\n")

    # ── INVESTIGATION TIMELINE ────────────────────────────────────────
    section("6. INVESTIGATION TIMELINE  (up to 30 events)")
    tl_df = details["timeline"]
    if not tl_df.empty:
        display_tl = tl_df.head(30)
        for _, r in display_tl.iterrows():
            step_v  = r.get("step", "")
            event_v = r.get("event", "")
            amt_v   = r.get("amount")
            cat_v   = r.get("evidence_category", "")
            amt_s   = f"{float(amt_v):,.2f}" if amt_v is not None else "N/A"
            buf.write(f"  [Step {step_v}]  {event_v}\n")
            buf.write(f"           Amount: {amt_s}  |  Category: {cat_v}\n")
        if len(tl_df) > 30:
            buf.write(f"\n  ... and {len(tl_df) - 30} more events not shown.\n")
    else:
        buf.write("  No timeline events recorded.\n")

    # ── EVIDENCE CLASSIFICATION ───────────────────────────────────────
    section("7. EVIDENCE CLASSIFICATION")
    ec = details.get("evidence_classification", {})

    # Confirmed facts
    cf = ec.get("confirmed_facts", {})
    buf.write("  Confirmed Facts:\n")
    if cf:
        accounts = cf.get("account_ids", [])
        buf.write(f"    Accounts involved      : {len(accounts)}\n")
        tx_steps = cf.get("transaction_steps", [])
        buf.write(f"    Transaction steps      : {tx_steps[:10]}{'...' if len(tx_steps) > 10 else ''}\n")
        amounts = cf.get("transaction_amounts", {})
        trig_a = amounts.get("triggering_amount")
        total_a = amounts.get("total_associated_amount")
        kv("    Triggering amount", f"{float(trig_a):,.2f}" if trig_a else "N/A", indent=0)
        kv("    Total associated", f"{float(total_a):,.2f}" if total_a else "N/A", indent=0)
    else:
        buf.write("    (No confirmed facts available.)\n")

    # Detected patterns summary
    dp = ec.get("detected_patterns", {})
    buf.write("\n  Detected Pattern Counts:\n")
    for key in ["rapid_fund_forwarding", "multiple_incoming_transfers",
                "fund_splitting", "repeated_transfers"]:
        label = key.replace("_", " ").title()
        count = len(dp.get(key, []))
        buf.write(f"    {label:<35}: {count}\n")

    # Risk indicators
    ri = ec.get("risk_indicators", {})
    buf.write("\n  Risk Indicators:\n")
    kv("    Unified Risk Score",  ri.get("unified_risk_score"), indent=0)
    kv("    Unified Risk Level",  ri.get("unified_risk_level"), indent=0)
    kv("    Random Forest",       ri.get("random_forest_prediction"), indent=0)
    kv("    Isolation Forest",    ri.get("isolation_forest_prediction"), indent=0)
    kv("    Rule Engine",         ri.get("rule_engine_result"), indent=0)

    # Missing information
    missing = ec.get("missing_investigation_information", [])
    if missing:
        buf.write("\n  Missing Investigation Information:\n")
        for m in missing:
            buf.write(f"    ⚠  {m}\n")

    # Supporting vs contradicting
    sup_df = ec.get("supporting_evidence")
    con_df = ec.get("contradicting_evidence")
    if isinstance(sup_df, list):
        sup_count = len(sup_df)
    elif isinstance(sup_df, pd.DataFrame):
        sup_count = len(sup_df)
    else:
        sup_count = 0
    if isinstance(con_df, list):
        con_count = len(con_df)
    elif isinstance(con_df, pd.DataFrame):
        con_count = len(con_df)
    else:
        con_count = 0
    buf.write(f"\n  Supporting Evidence Records     : {sup_count}\n")
    buf.write(f"  Contradicting Evidence Records  : {con_count}\n")

    # ── FOOTER ─────────────────────────────────────────────────────────
    header("END OF REPORT", "═")
    buf.write(
        f"  FinGuard Investigation Case  {details['case_id']}\n"
        f"  Decision: {details['decision'] or 'Pending'}\n"
        f"  This report is for authorised investigative use only.\n"
    )
    line("═")

    return buf.getvalue()


# ---------------------------------------------------------------------------
# CONVENIENCE – LIST ALL CASE IDs
# ---------------------------------------------------------------------------

def list_case_ids() -> list[str]:
    """Return a sorted list of all stored Case IDs."""
    return sorted(_load_all_cases().keys())


# ---------------------------------------------------------------------------
# CONVENIENCE – DELETE A CASE  (for testing / admin use)
# ---------------------------------------------------------------------------

def delete_case(case_id: str) -> None:
    """
    Permanently remove a case from storage.

    Use with caution – this action is irreversible.
    """
    cases = _load_all_cases()
    if case_id not in cases:
        raise KeyError(f"Case '{case_id}' not found.")
    del cases[case_id]
    _save_all_cases(cases)
