import json
import uuid
from pathlib import Path

# =====================================================================
# TAB 1 IMPORTS – Monitoring & Risk Assessment
# =====================================================================
from synchronizer import get_ml2_score
from unified_result import (
    get_ml1_risk_score,
    get_rule_engine_risk_score,
    compute_unified_result
)
from ai_defender import run_ai_defender_chat
import network_ananlysis as na

# =====================================================================
# TAB 2 IMPORTS – Global Financial Network Investigation
# =====================================================================
from tab_2_global_network_investigation import (
    account_relationship_mapping,
    circular_fund_transfer_detection,
    multi_intermediary_fund_tracking,
    potential_mule_account_detection,
    account_wise_transaction_exploration
)

# =====================================================================
# TAB 3 IMPORTS – Investigation & Evidence Analysis
# =====================================================================
from tab_3_investigation_engine import investigate_transaction

# =====================================================================
# TAB 4 IMPORTS – Case Management
# =====================================================================
from Tab_4_case_management import (
    create_case,
    get_case_dashboard,
    get_case_details,
    record_decision,
    generate_report,
    list_case_ids
)


# =====================================================================
# TAB 1: TRANSACTION MONITORING & RISK ASSESSMENT
# =====================================================================

def assess_transaction(user_id, new_transaction, user_history):
    """
    Unified entry point for FinGuard Risk Assessment (Tab 1).

    Args:
        user_id (str): Identifier of the user making the transaction.
        new_transaction (dict): Incoming transaction details.
        user_history (str, Path, or DataFrame): Historical transactions in Excel/DataFrame format.

    Returns:
        tuple: (ml1_result, ml2_result, rule_result, unified_result)
    """
    print(f"\n==================== TAB 1: FINGUARD RISK ASSESSMENT ====================")
    print(f"User ID: {user_id}")
    print(f"Transaction: {new_transaction}")

    # 1. ML2 Isolation Forest (Retrains if user changed or model missing, else reuses)
    ml2_result = get_ml2_score(
        user_id=user_id,
        new_transaction=new_transaction,
        user_history=user_history
    )
    if ml2_result.get("retrained"):
        print("[ML2 - Isolation Forest] Automatic retraining performed for new user.")
    else:
        print("[ML2 - Isolation Forest] Reusing existing trained model for active user.")

    # 2. ML1 Random Forest (Reuses existing pre-trained model)
    ml1_result = get_ml1_risk_score(new_transaction=new_transaction)

    # 3. Rule-Based Engine (Evaluates against user history financial profile)
    rule_result = get_rule_engine_risk_score(
        new_transaction=new_transaction,
        user_history=user_history
    )

    # 4. Unified Result
    final_assessment = compute_unified_result(
        rf_res=ml1_result,
        if_res=ml2_result,
        rule_res=rule_result
    )

    return ml1_result, ml2_result, rule_result, final_assessment


def print_assessment(assessment):
    """Prints a clear, formatted summary of the assessment."""
    print("\n------------------ DETECTOR BREAKDOWN ------------------")
    scores = assessment["detector_scores"]
    print(f"1. Random Forest (ML1)   : Risk Score = {scores['random_forest']['risk_score']:.2f}/100 | Prediction = {scores['random_forest']['prediction']}")
    print(f"2. Isolation Forest (ML2): Risk Score = {scores['isolation_forest']['risk_score']:.2f}/100 | Prediction = {scores['isolation_forest']['prediction']}")
    print(f"3. Rule Engine           : Risk Score = {scores['rule_engine']['risk_score']:.2f}/100 | Prediction = {scores['rule_engine']['prediction']} | Triggered: {scores['rule_engine']['triggered_rules']}")

    print("\n------------------ UNIFIED ASSESSMENT ------------------")
    print(f"FINAL RISK SCORE : {assessment['risk_score']} / 100")
    print(f"RISK LEVEL       : {assessment['risk_level']}")
    print(f"PREDICTION       : {assessment['prediction']}")
    print("========================================================\n")


def display_user_history_analysis(account_id=None):
    """
    Displays historical transaction metrics using Pandas (Tab 1 requirement):
    - Unique destination accounts count
    - Most frequent destinations
    - Largest transactions
    - Average transaction amount
    - Frequency analysis for selected account
    """
    print("==================== TAB 1: USER HISTORY ANALYSIS ====================")
    print(f"Total Unique Destinations: {len(na.unique_destinations)}")
    print("\nTop 5 Most Frequent Destinations:")
    print(na.top_five_destinations.to_string(index=False))

    print("\nTop 5 Largest Transactions:")
    print(na.top_five_largest_transactions.to_string(index=False))

    print(f"\nAverage Transaction Amount: {na.average_transaction_amount:,.2f}")

    if account_id:
        print(f"\nTransaction Frequency Analysis for Account '{account_id}':")
        freq = na.transaction_frequency_analysis(account_id)
        if isinstance(freq, dict):
            for k, v in freq.items():
                print(f"  {k:<25}: {v}")
        else:
            print(f"  {freq}")
    print("=====================================================================\n")


# =====================================================================
# TAB 2: GLOBAL FINANCIAL NETWORK INVESTIGATION
# =====================================================================

def run_network_investigation(account_id):
    """
    Executes network exploration for a target account using Fraud.csv dataset (Tab 2).

    Args:
        account_id (str): Target account to explore.

    Returns:
        dict: Exploration findings including incoming/outgoing counts and amounts.
    """
    print(f"\n==================== TAB 2: GLOBAL NETWORK INVESTIGATION ====================")
    print(f"Exploring Target Account: {account_id}")

    exploration = account_wise_transaction_exploration(account_id)
    print(f"Total Incoming Transactions: {exploration['incoming_count']} (Amount: {exploration['total_incoming_amount']:,.2f})")
    print(f"Total Outgoing Transactions: {exploration['outgoing_count']} (Amount: {exploration['total_outgoing_amount']:,.2f})")
    print(f"Connected Direct Accounts  : {len(exploration['connected_accounts'])}")

    return exploration


# =====================================================================
# TAB 3: INVESTIGATION & EVIDENCE ANALYSIS
# =====================================================================

def run_investigation(transaction, unified_result, step_window=2):
    """
    Performs automated deep-dive investigation on a suspicious transaction (Tab 3).

    Args:
        transaction (dict): Flagged transaction details.
        unified_result (dict): Assessment output from compute_unified_result.
        step_window (int): Step window for sequence analysis.

    Returns:
        dict: Complete structured investigation result.
    """
    print(f"\n==================== TAB 3: INVESTIGATION & EVIDENCE ANALYSIS ====================")
    print(f"Investigating Transaction: {transaction.get('nameorig')} -> {transaction.get('namedest')} (Amount: {transaction.get('amount')})")

    investigation_result = investigate_transaction(
        new_transaction=transaction,
        unified_result=unified_result,
        step_window=step_window
    )

    print(f"Connected Accounts Identified  : {len(investigation_result['connected_accounts'])}")
    print(f"Suspicious Sequences Detected  : {len(investigation_result['suspicious_sequences'])}")
    print(f"Total Evidence Records Stored  : {len(investigation_result['evidence'])}")
    print(f"Timeline Events Reconstructed  : {len(investigation_result['timeline'])}")

    if not investigation_result['suspicious_sequences'].empty:
        print("\nDetected Suspicious Sequences:")
        for idx, row in investigation_result['suspicious_sequences'].iterrows():
            print(f"  [{idx + 1}] {row['pattern']} on account {row['account']}: {row['details']}")

    print("================================================================================\n")
    return investigation_result


# =====================================================================
# TAB 4: CASE MANAGEMENT
# =====================================================================

def manage_case_workflow(investigation_result, decision="Suspicious"):
    """
    Central storage, review, decision, and reporting for Tab 3 findings (Tab 4).

    Workflow:
      1. Create case from Tab 3 findings (auto-generates Case ID).
      2. Display Case Dashboard.
      3. Retrieve and inspect Case Details.
      4. Record investigator decision (Suspicious, Legitimate, or Inconclusive).
      5. Generate and print investigation report.

    Args:
        investigation_result (dict): Output from investigate_transaction() in Tab 3.
        decision (str): Final investigator decision.

    Returns:
        str: Created Case ID.
    """
    print(f"\n==================== TAB 4: CASE MANAGEMENT ====================")

    # 1. Create Case
    case_id = create_case(investigation_result)
    print(f"[Case Creation] Case successfully created with ID: {case_id}")

    # 2. Case Dashboard
    print("\n--- Current Case Dashboard ---")
    dashboard = get_case_dashboard()
    print(dashboard.to_string(index=False))

    # 3. Case Details Verification
    details = get_case_details(case_id)
    print(f"\n[Case Details] Case ID: {details['case_id']} | Created: {details['created_at']}")
    print(f"  Triggering Transaction : {details['summary'].get('triggering_sender')} -> {details['summary'].get('triggering_destination')}")
    print(f"  Risk Level / Score     : {details['summary'].get('risk_level')} ({details['summary'].get('risk_score')})")
    print(f"  Connected Accounts     : {details['connected_accounts']}")

    # 4. Record Decision
    record_decision(case_id, decision)
    print(f"\n[Case Decision] Recorded investigator decision '{decision}' for {case_id}")

    # 5. Generate Professional Report
    print(f"\n--- Professional Investigation Report for {case_id} ---")
    report = generate_report(case_id)
    print(report)

    print("================================================================\n")
    return case_id


# =====================================================================
# MAIN PIPELINE DEMONSTRATION
# =====================================================================

if __name__ == "__main__":
    sample_user_id = "USER_1001"
    sample_history_file = "dataset/user_history.xlsx"

    # Sample transaction for demonstration
    sample_transaction = {
        "step": 1,
        "type": "CASH_IN",
        "amount": 3380.97,
        "nameorig": "C1000009",
        "oldbalanceorg": 10727.48,
        "namedest": "C9000013",
        "oldbalancedest": 751770.37
    }

    # -------------------------------------------------------------
    # STEP 1: TAB 1 - Risk Assessment & User History Analysis
    # -------------------------------------------------------------
    ml1_res, ml2_res, rule_res, unified_res = assess_transaction(
        user_id=sample_user_id,
        new_transaction=sample_transaction,
        user_history=sample_history_file
    )
    print_assessment(unified_res)
    display_user_history_analysis(account_id=sample_transaction["nameorig"])

    # -------------------------------------------------------------
    # STEP 2: TAB 2 - Global Financial Network Investigation
    # -------------------------------------------------------------
    run_network_investigation(account_id=sample_transaction["namedest"])

    # -------------------------------------------------------------
    # STEP 3: TAB 3 - Deep-Dive Investigation & Evidence Analysis
    # -------------------------------------------------------------
    investigation_result = run_investigation(
        transaction=sample_transaction,
        unified_result=unified_res
    )

    # -------------------------------------------------------------
    # STEP 4: TAB 4 - Case Management (Store, Review, Decision, Report)
    # -------------------------------------------------------------
    created_case_id = manage_case_workflow(
        investigation_result=investigation_result,
        decision="Suspicious"
    )

    # -------------------------------------------------------------
    # STEP 5: AI DEFENDER CHATBOT (Interactive explanations)
    # -------------------------------------------------------------
    session_thread_id = f"finguard-session-{uuid.uuid4()}"
    print("\n------------------ AI DEFENDER CONSULTATION ------------------")
    print("AI Defender is available for interactive questioning.")
    try:
        start_chat = input("Would you like to enter interactive chat with AI Defender? (y/N): ").strip().lower()
        if start_chat in ["y", "yes"]:
            run_ai_defender_chat(
                ml1_result=ml1_res,
                ml2_result=ml2_res,
                rule_result=rule_res,
                unified_result=unified_res,
                thread_id=session_thread_id
            )
        else:
            print("AI Defender session skipped.")
    except (EOFError, KeyboardInterrupt):
        print("\nSession terminated.")







# 1. Start the FastAPI backend
# python -m uvicorn server:app --host 127.0.0.1 --port 8000

# 2. (Optional) Run the Vite dev server
# cd frontend
# npm.cmd run dev -- --host 127.0.0.1 --port 5173