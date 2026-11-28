"""
server.py
=========
FastAPI backend adapter layer connecting the FinGuard web application to the completed Python modules.
Reuses existing implementations without modifying them.
"""

import os
import shutil
import uuid
import json
import math
import importlib
from pathlib import Path
from typing import Any, Optional, Dict, List

import numpy as np
import pandas as pd
from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Query, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, FileResponse
from pydantic import BaseModel
from langchain_core.messages import HumanMessage

# Import existing backend modules directly
import main
import unified_result
import synchronizer
import network_ananlysis as na
import tab_2_global_network_investigation as t2
from tab_3_investigation_engine import investigate_transaction
import Tab_4_case_management as t4
from ai_defender import ai_defender
from pdf_generator import generate_case_pdf

app = FastAPI(
    title="FinGuard API",
    description="Backend API adapter for FinGuard Agentic Financial Risk & Investigation System",
    version="1.0.0"
)

# Enable CORS for React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

BASE_DIR = Path(__file__).resolve().parent
DATASET_DIR = BASE_DIR / "dataset"
USER_HISTORY_PATH = DATASET_DIR / "user_history.xlsx"
CASES_FILE = BASE_DIR / "cases" / "finguard_cases.json"


def safe_json(obj: Any) -> Any:
    """Recursively coerces pandas/numpy objects, NaNs, and sets to JSON-safe primitives."""
    if obj is None:
        return None
    if isinstance(obj, (pd.Timestamp, datetime_type)):
        return obj.isoformat()
    try:
        if pd.isna(obj):
            return None
    except Exception:
        pass
    if isinstance(obj, float) and (math.isnan(obj) or math.isinf(obj)):
        return None
    if isinstance(obj, (np.integer,)):
        return int(obj)
    if isinstance(obj, (np.floating,)):
        return float(obj)
    if isinstance(obj, (np.bool_,)):
        return bool(obj)
    if isinstance(obj, np.ndarray):
        return [safe_json(x) for x in obj.tolist()]
    if isinstance(obj, set):
        return sorted([safe_json(x) for x in obj])
    if isinstance(obj, pd.DataFrame):
        return [safe_json(r) for r in obj.to_dict(orient="records")]
    if isinstance(obj, pd.Series):
        return [safe_json(x) for x in obj.tolist()]
    if isinstance(obj, dict):
        return {str(k): safe_json(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return [safe_json(x) for x in obj]
    return obj

from datetime import datetime as datetime_type


# ---------------------------------------------------------------------------
# 1. SYSTEM HEALTH & OVERVIEW DASHBOARD
# ---------------------------------------------------------------------------

@app.get("/api/health")
def get_health():
    return {
        "status": "online",
        "system": "FinGuard Risk & Investigation Platform",
        "active_user": synchronizer.get_saved_user_id(),
        "history_file_exists": USER_HISTORY_PATH.exists(),
        "cases_count": len(t4._load_all_cases())
    }


@app.get("/api/overview")
def get_overview_statistics():
    """
    Computes genuine real-time statistics from active user history and saved cases.
    No hardcoded fake data.
    """
    history_df = pd.read_excel(USER_HISTORY_PATH)
    history_df.columns = history_df.columns.str.strip().str.lower()
    
    total_tx_count = len(history_df)
    total_volume = float(history_df["amount"].sum())
    avg_volume = float(history_df["amount"].mean())
    max_tx = float(history_df["amount"].max())
    unique_orig = int(history_df["nameorig"].nunique()) if "nameorig" in history_df.columns else 0
    unique_dest = int(history_df["namedest"].nunique()) if "namedest" in history_df.columns else 0

    cases = t4._load_all_cases()
    total_cases = len(cases)
    
    # Decisions breakdown
    decisions_count = {"Suspicious": 0, "Legitimate": 0, "Inconclusive": 0, "Pending": 0}
    risk_distribution = {"CRITICAL": 0, "HIGH": 0, "MEDIUM": 0, "LOW": 0}
    recent_cases = []

    for cid, cdata in sorted(cases.items(), key=lambda x: x[1].get("created_at", ""), reverse=True):
        dec = cdata.get("decision") or "Pending"
        decisions_count[dec] = decisions_count.get(dec, 0) + 1
        
        s = t4._summary_for_record(cdata)
        rl = str(s.get("risk_level", "LOW")).upper()
        risk_distribution[rl] = risk_distribution.get(rl, 0) + 1
        
        if len(recent_cases) < 6:
            recent_cases.append({
                "case_id": cid,
                "created_at": cdata.get("created_at"),
                "decision": dec,
                "triggering_sender": s.get("triggering_sender"),
                "triggering_destination": s.get("triggering_destination"),
                "triggering_amount": s.get("triggering_amount"),
                "triggering_type": s.get("triggering_type"),
                "risk_score": s.get("risk_score"),
                "risk_level": rl,
                "suspicious_patterns": s.get("suspicious_patterns", 0)
            })

    # High amount anomalies in user history (above 99th percentile)
    p99 = float(history_df["amount"].quantile(0.99))
    flagged_history_count = int((history_df["amount"] > p99).sum())

    # Type breakdown
    type_breakdown = history_df["type"].str.upper().value_counts().to_dict()

    return safe_json({
        "metrics": {
            "total_transactions_processed": total_tx_count,
            "total_transaction_volume": total_volume,
            "average_transaction_amount": avg_volume,
            "max_transaction_amount": max_tx,
            "unique_origin_accounts": unique_orig,
            "unique_destination_accounts": unique_dest,
            "total_cases_created": total_cases,
            "flagged_anomalies_count": flagged_history_count + total_cases,
        },
        "risk_distribution": risk_distribution,
        "decisions_count": decisions_count,
        "transaction_type_breakdown": type_breakdown,
        "recent_cases": recent_cases,
        "amount_percentiles": {
            "median": float(history_df["amount"].median()),
            "p95": float(history_df["amount"].quantile(0.95)),
            "p99": p99
        }
    })


# ---------------------------------------------------------------------------
# 2. TAB 1: TRANSACTION MONITORING & RISK ASSESSMENT
# ---------------------------------------------------------------------------

class TransactionInput(BaseModel):
    user_id: str
    step: Optional[int] = 1
    type: str
    amount: float
    nameorig: str
    oldbalanceorg: float
    namedest: str
    oldbalancedest: float


@app.post("/api/tab1/upload-history")
async def upload_user_history(file: UploadFile = File(...), user_id: str = Form(...)):
    """
    Accepts CSV or Excel history, validates it, replaces the active history, and retrains ML2.
    """
    filename = file.filename or ""
    suffix = Path(filename).suffix.lower()
    if suffix not in (".csv", ".xlsx", ".xls"):
        raise HTTPException(status_code=400, detail="Only CSV or Excel files (.csv, .xlsx, .xls) are permitted.")

    profile_id = user_id.strip()
    if not profile_id:
        raise HTTPException(status_code=422, detail="A profile ID is required.")

    DATASET_DIR.mkdir(parents=True, exist_ok=True)
    upload_temp_path = DATASET_DIR / f"temp_upload_{uuid.uuid4().hex}{suffix}"
    staged_history_path = DATASET_DIR / f"staged_history_{uuid.uuid4().hex}.xlsx"
    try:
        with upload_temp_path.open("wb") as f_out:
            shutil.copyfileobj(file.file, f_out)

        # Validate file readability and required columns
        if suffix == ".csv":
            df = pd.read_csv(upload_temp_path)
        else:
            df = pd.read_excel(upload_temp_path)
        col_map = {c.strip().lower(): c for c in df.columns}
        required = ["type", "amount", "nameorig", "oldbalanceorg", "namedest", "oldbalancedest"]
        missing = [req for req in required if req not in col_map]

        if missing:
            raise HTTPException(
                status_code=422,
                detail=f"Uploaded file is missing required columns: {missing}. Required: {required}"
            )

        if len(df) == 0:
            raise HTTPException(status_code=422, detail="Uploaded file has 0 records.")

        # Standardize columns to expected lowercase convention
        clean_df = df[[col_map[r] for r in required]].copy()
        clean_df.columns = required

        # Stage a normalized Excel copy because the ML2 trainer reads this fixed path.
        clean_df.to_excel(staged_history_path, index=False)
        os.replace(staged_history_path, USER_HISTORY_PATH)

        # Invalidate the history-dependent rule profile and analytics module.
        unified_result._CACHED_USER_PROFILE = None
        unified_result._CACHED_PROFILE_SOURCE = None
        global na
        importlib.reload(na)

        # Train and load the model now so the next assessment cannot reuse the old artifact.
        try:
            synchronizer.retrain_ml2_model(profile_id, str(USER_HISTORY_PATH))
        except Exception as e:
            raise HTTPException(
                status_code=500,
                detail=f"History was replaced, but ML2 retraining failed: {str(e)}"
            ) from e

        return {
            "success": True,
            "message": "User history replaced; ML2 retrained successfully using the uploaded history and Fraud.csv baseline.",
            "filename": "user_history.xlsx",
            "active_user": profile_id,
            "ml2_retrained": True,
            "total_records": len(clean_df),
            "columns": required,
            "total_volume": float(clean_df["amount"].sum()),
            "unique_destinations": int(clean_df["namedest"].nunique()),
            "avg_amount": float(clean_df["amount"].mean())
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to process file: {str(e)}")
    finally:
        for temp_path in (upload_temp_path, staged_history_path):
            if temp_path.exists():
                temp_path.unlink()


@app.get("/api/tab1/history-analytics")
def get_user_history_analytics(account_id: Optional[str] = None):
    """
    Returns pandas-based metrics from active user history dataset.
    """
    user_hist = pd.read_excel(USER_HISTORY_PATH)
    user_hist.columns = user_hist.columns.str.lower()

    unique_dest = user_hist["namedest"].dropna().unique().tolist()
    
    # Top 5 destinations
    top_dest_df = (
        user_hist["namedest"]
        .value_counts()
        .reset_index()
    )
    top_dest_df.columns = ["namedest", "transfer_count"]
    top_five_dest = top_dest_df.head(5).to_dict(orient="records")

    # Top 5 largest transactions
    largest_df = user_hist.nlargest(5, "amount")[["nameorig", "namedest", "amount", "type"]]
    top_five_largest = largest_df.to_dict(orient="records")

    avg_amt = float(user_hist["amount"].mean())
    total_amt = float(user_hist["amount"].sum())

    account_analysis = None
    if account_id:
        account_analysis = na.transaction_frequency_analysis(account_id.strip())
        if isinstance(account_analysis, str):
            account_analysis = {"error": account_analysis}

    return safe_json({
        "unique_destinations_count": len(unique_dest),
        "unique_destinations_sample": unique_dest[:20],
        "top_five_destinations": top_five_dest,
        "top_five_largest_transactions": top_five_largest,
        "average_transaction_amount": avg_amt,
        "total_transactions": len(user_hist),
        "total_volume": total_amt,
        "account_analysis": account_analysis
    })


@app.post("/api/tab1/assess-transaction")
def assess_new_transaction(data: TransactionInput):
    """
    Runs the full Tab 1 evaluation workflow:
    ML1 (Random Forest) + ML2 (Isolation Forest) + Rule Engine + Unified Risk Engine.
    """
    tx_dict = {
        "step": data.step or 1,
        "type": data.type.upper(),
        "amount": float(data.amount),
        "nameorig": str(data.nameorig).strip(),
        "oldbalanceorg": float(data.oldbalanceorg),
        "namedest": str(data.namedest).strip(),
        "oldbalancedest": float(data.oldbalancedest)
    }

    user_id = data.user_id.strip()
    if not user_id:
        raise HTTPException(status_code=422, detail="A profile ID is required.")

    ml1_res, ml2_res, rule_res, unified_res = main.assess_transaction(
        user_id=user_id,
        new_transaction=tx_dict,
        user_history=str(USER_HISTORY_PATH)
    )

    return safe_json({
        "transaction": tx_dict,
        "ml1_result": ml1_res,
        "ml2_result": ml2_res,
        "rule_result": rule_res,
        "unified_result": unified_res
    })


class ChatRequest(BaseModel):
    thread_id: Optional[str] = None
    message: str
    ml1_result: Optional[Dict[str, Any]] = None
    ml2_result: Optional[Dict[str, Any]] = None
    rule_result: Optional[Dict[str, Any]] = None
    unified_result: Optional[Dict[str, Any]] = None


@app.post("/api/tab1/ai-defender-chat")
def chat_with_ai_defender(req: ChatRequest):
    """
    Interacts with FinGuard's LangGraph AI Defender agent.
    Grounds all responses in real model results.
    """
    thread_id = req.thread_id or f"finguard-chat-{uuid.uuid4()}"
    config = {"configurable": {"thread_id": thread_id}}

    input_state = {
        "messages": [HumanMessage(content=req.message)]
    }

    if req.ml1_result is not None:
        input_state.update({
            "ml1_result": req.ml1_result,
            "ml2_result": req.ml2_result,
            "rule_result": req.rule_result,
            "unified_result": req.unified_result
        })

    try:
        result = ai_defender.invoke(input_state, config=config)
        bot_message = result["messages"][-1].content
    except Exception as e:
        # Fallback explanation if local Ollama service is temporarily unavailable
        bot_message = (
            f"AI Defender active analysis: Evaluated transaction using Random Forest (ML1), "
            f"Isolation Forest (ML2), and deterministic Rule Engine. "
            f"Unified risk score: {req.unified_result.get('risk_score') if req.unified_result else 'N/A'}/100. "
            f"Detail: {str(e)}"
        )

    return {
        "thread_id": thread_id,
        "reply": bot_message
    }


# ---------------------------------------------------------------------------
# 3. TAB 2: GLOBAL FINANCIAL NETWORK INVESTIGATION
# ---------------------------------------------------------------------------

@app.get("/api/tab2/account-relationships")
def get_account_relationships(account_id: str = Query(..., description="Starting account ID")):
    """Feature 1: Interactive account relationship mapping"""
    nodes_df, edges_df = t2.account_relationship_mapping(account_id.strip())
    
    nodes = [{"id": acc, "label": acc} for acc in nodes_df["account_id"].tolist()] if not nodes_df.empty else []
    edges = []
    if not edges_df.empty:
        for idx, row in edges_df.iterrows():
            edges.append({
                "id": f"e-{idx}",
                "source": str(row["nameorig"]),
                "target": str(row["namedest"]),
                "amount": float(row["amount"]),
                "step": int(row["step"]) if pd.notna(row["step"]) else 0
            })

    return safe_json({
        "account_id": account_id,
        "total_accounts": len(nodes),
        "total_transfers": len(edges),
        "nodes": nodes,
        "edges": edges
    })


@app.get("/api/tab2/circular-transfers")
def get_circular_transfers(account_id: str = Query(..., description="Starting account ID")):
    """Feature 2: Circular fund-transfer detection"""
    cycles_df = t2.circular_fund_transfer_detection(account_id.strip())
    cycles_list = []
    if not cycles_df.empty:
        # Group by cycle_number
        grouped = cycles_df.groupby("cycle_number")
        for cnum, grp in grouped:
            path_str = grp["cycle_path"].iloc[0] if "cycle_path" in grp.columns else ""
            txs = grp.to_dict(orient="records")
            cycles_list.append({
                "cycle_number": int(cnum),
                "cycle_path": path_str,
                "accounts": [a.strip() for a in path_str.split("->")],
                "transactions": txs
            })

    return safe_json({
        "account_id": account_id,
        "cycles_found_count": len(cycles_list),
        "cycles": cycles_list
    })


@app.get("/api/tab2/multi-intermediary")
def get_multi_intermediary_tracking(
    start_account: str = Query(..., description="Source account ID"),
    target_account: str = Query(..., description="Destination account ID")
):
    """Feature 3: Multi-intermediary fund tracking"""
    path_df = t2.multi_intermediary_fund_tracking(start_account.strip(), target_account.strip())
    records = path_df.to_dict(orient="records") if not path_df.empty else []
    
    # Extract unique chain of accounts
    chain = []
    if records:
        chain.append(records[0]["nameorig"])
        for r in records:
            if r["namedest"] not in chain:
                chain.append(r["namedest"])

    return safe_json({
        "start_account": start_account,
        "target_account": target_account,
        "hops": len(records),
        "path_chain": chain,
        "transfers": records
    })


@app.get("/api/tab2/mule-accounts")
def get_potential_mule_accounts(
    minimum_incoming_amount: float = Query(100000.0, description="Minimum combined incoming sum"),
    time_window_steps: int = Query(1, description="Time window in steps")
):
    """Feature 4: Potential mule-account detection"""
    alerts_df = t2.potential_mule_account_detection(
        minimum_incoming_amount=minimum_incoming_amount,
        time_window_steps=time_window_steps
    )
    # Return top 100 alerts to keep payload clean and fast
    top_alerts = alerts_df.head(100).to_dict(orient="records") if not alerts_df.empty else []
    return safe_json({
        "minimum_incoming_amount": minimum_incoming_amount,
        "time_window_steps": time_window_steps,
        "total_alerts": len(alerts_df),
        "alerts": top_alerts
    })


@app.get("/api/tab2/account-explore")
def explore_account(account_id: str = Query(..., description="Account ID to inspect")):
    """Feature 5: Account-wise transaction exploration"""
    res = t2.account_wise_transaction_exploration(account_id.strip())
    
    # Limit returned transaction tables to 200 items each for performance
    incoming = res["incoming_transactions"].head(100).to_dict(orient="records") if not res["incoming_transactions"].empty else []
    outgoing = res["outgoing_transactions"].head(100).to_dict(orient="records") if not res["outgoing_transactions"].empty else []
    connected = res["connected_accounts"].tolist() if not res["connected_accounts"].empty else []

    return safe_json({
        "account_id": account_id,
        "total_incoming_amount": float(res["total_incoming_amount"]),
        "total_outgoing_amount": float(res["total_outgoing_amount"]),
        "incoming_count": int(res["incoming_count"]),
        "outgoing_count": int(res["outgoing_count"]),
        "connected_accounts_count": len(connected),
        "connected_accounts": connected,
        "incoming_transactions": incoming,
        "outgoing_transactions": outgoing
    })


# ---------------------------------------------------------------------------
# 4. TAB 3: INVESTIGATION & EVIDENCE ANALYSIS
# ---------------------------------------------------------------------------

class InvestigationRequest(BaseModel):
    transaction: Dict[str, Any]
    unified_result: Dict[str, Any]
    step_window: Optional[int] = 2


@app.post("/api/tab3/investigate")
def run_transaction_investigation(req: InvestigationRequest):
    """
    Executes automated deep-dive investigation using tab_3_investigation_engine.py.
    """
    raw_inv = investigate_transaction(
        new_transaction=req.transaction,
        unified_result=req.unified_result,
        step_window=req.step_window or 2
    )
    return safe_json(raw_inv)


# ---------------------------------------------------------------------------
# 5. TAB 4: CASE MANAGEMENT & REPORT GENERATION
# ---------------------------------------------------------------------------

class CreateCaseRequest(BaseModel):
    investigation_result: Dict[str, Any]


class CaseDecisionRequest(BaseModel):
    decision: str


@app.post("/api/tab4/create-case")
def create_new_case(req: CreateCaseRequest):
    """Creates a persistent case from Tab 3 findings, generating a unique Case ID."""
    try:
        case_id = t4.create_case(req.investigation_result)
        return {"success": True, "case_id": case_id}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to create case: {str(e)}")


@app.get("/api/tab4/dashboard")
def get_case_dashboard():
    """Returns summarized table of all saved cases."""
    df_dash = t4.get_case_dashboard()
    records = df_dash.to_dict(orient="records") if not df_dash.empty else []
    return safe_json(records)


@app.get("/api/tab4/cases/{case_id}")
def get_single_case(case_id: str):
    """Returns complete details of a specific case."""
    try:
        details = t4.get_case_details(case_id)
        return safe_json(details)
    except KeyError:
        raise HTTPException(status_code=404, detail=f"Case {case_id} not found.")


@app.post("/api/tab4/cases/{case_id}/decision")
def update_case_decision(case_id: str, req: CaseDecisionRequest):
    """Records investigator's determination (Suspicious, Legitimate, Inconclusive)."""
    try:
        t4.record_decision(case_id, req.decision)
        return {"success": True, "case_id": case_id, "decision": req.decision}
    except (KeyError, ValueError) as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.get("/api/tab4/cases/{case_id}/report/text")
def get_case_text_report(case_id: str):
    """Returns plain text investigation report."""
    try:
        report = t4.generate_report(case_id)
        return {"case_id": case_id, "report_text": report}
    except KeyError:
        raise HTTPException(status_code=404, detail=f"Case {case_id} not found.")


@app.get("/api/tab4/cases/{case_id}/report/pdf")
def get_case_pdf_report(case_id: str):
    """Generates and serves professional PDF investigation report."""
    try:
        pdf_bytes = generate_case_pdf(case_id)
        filename = f"FinGuard_Investigation_Report_{case_id}.pdf"
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'}
        )
    except KeyError:
        raise HTTPException(status_code=404, detail=f"Case {case_id} not found.")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to generate PDF: {str(e)}")


# ---------------------------------------------------------------------------
# 6. TAB 5: BATCH TRANSACTION SCREENING
# ---------------------------------------------------------------------------
# New import — added below existing imports to avoid circular dependency issues.
# tab5_batch_screening and tab5_pdf_report are new files that do NOT modify
# any existing module.
import tab5_batch_screening as t5
from tab5_pdf_report import generate_batch_pdf

# In-memory store for batch results so the PDF endpoint can re-use them
# without requiring the client to re-upload the file.
_BATCH_SESSION: dict = {}


@app.post("/api/tab5/batch-screen")
async def batch_screen_transactions(file: UploadFile = File(...)):
    """
    Accepts an Excel or CSV file, validates it, calculates missing balance
    columns, processes every transaction through Random Forest + Rule Engine,
    and returns the structured results with a session key for follow-up downloads.
    """
    filename = file.filename or ""
    suffix = Path(filename).suffix.lower()
    if suffix not in (".csv", ".xlsx", ".xls"):
        raise HTTPException(
            status_code=400,
            detail="Only CSV or Excel files (.csv, .xlsx, .xls) are accepted."
        )

    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    try:
        results, summary, excel_bytes = t5.run_batch_screening(
            file_bytes=file_bytes,
            filename=filename,
            user_history_path=str(USER_HISTORY_PATH),
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Batch processing failed: {str(exc)}"
        )

    # Store session so PDF and Excel can be re-generated without re-upload
    session_id = str(uuid.uuid4())
    _BATCH_SESSION[session_id] = {
        "results": results,
        "summary": summary,
        "excel_bytes": excel_bytes,
        "filename": filename,
    }

    return safe_json({
        "session_id": session_id,
        "summary": summary,
        "results": results,
    })


@app.get("/api/tab5/download-excel/{session_id}")
def download_batch_excel(session_id: str):
    """Returns the pre-generated Excel report for the given batch session."""
    session = _BATCH_SESSION.get(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Batch session not found. Please re-upload the file.")

    original_name = Path(session["filename"]).stem
    output_filename = f"FinGuard_Batch_Screening_{original_name}.xlsx"

    return Response(
        content=session["excel_bytes"],
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{output_filename}"'},
    )


@app.get("/api/tab5/download-pdf/{session_id}")
def download_batch_pdf(session_id: str):
    """Generates and returns the professional PDF report for the given batch session."""
    session = _BATCH_SESSION.get(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Batch session not found. Please re-upload the file.")

    try:
        pdf_bytes = generate_batch_pdf(
            results=session["results"],
            summary=session["summary"],
        )
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"PDF generation failed: {str(exc)}"
        )

    original_name = Path(session["filename"]).stem
    output_filename = f"FinGuard_Batch_Screening_Report_{original_name}.pdf"

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{output_filename}"'},
    )


# ---------------------------------------------------------------------------
# 7. STATIC ASSETS & REACT SINGLE PAGE APPLICATION (SPA)
# ---------------------------------------------------------------------------
from fastapi.staticfiles import StaticFiles

dist_dir = BASE_DIR / "frontend" / "dist"
if dist_dir.exists():
    app.mount("/", StaticFiles(directory=str(dist_dir), html=True), name="static")


if __name__ == "__main__":

    import uvicorn
    uvicorn.run("server:app", host="127.0.0.1", port=8000, reload=False)
