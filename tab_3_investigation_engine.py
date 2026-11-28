# investigation_engine.py
"""
FinGuard Investigation & Evidence Analysis Engine
=================================================
Automated deep-dive investigation into transactions flagged as unusual or
suspicious by the unified risk engine.

Features:
1. Triggering Transaction Investigation
2. Associated Account Activity
3. Suspicious Transaction Sequence Identification
4. Evidence Collection
5. Investigation Timeline
6. Evidence Classification
"""

import io
import contextlib
import numpy as np
import pandas as pd

from tab_2_global_network_investigation import (
    df,
    account_wise_transaction_exploration,
    account_relationship_mapping
)


# =====================================================================
# MAIN FUNCTION: INVESTIGATE TRANSACTION
# =====================================================================

def investigate_transaction(new_transaction, unified_result, step_window=2):
    """
    Main entry point for transaction investigation and evidence analysis.

    Args:
        new_transaction (dict or pd.DataFrame or pd.Series): Triggering transaction details.
        unified_result (dict or str): Assessment output from compute_unified_result.
        step_window (int): Time step window for sequence analysis (default: 2 steps).

    Returns:
        dict: Structured investigation result containing:
            - triggering_transaction
            - associated_activity
            - connected_accounts
            - suspicious_sequences
            - evidence
            - timeline
            - evidence_classification
    """

    # -----------------------------------------------------------------
    # SECTION 1: TRIGGERING TRANSACTION INVESTIGATION
    # -----------------------------------------------------------------

    # Standardize input transaction into a clean dictionary
    if isinstance(new_transaction, pd.DataFrame):
        tx_data = new_transaction.iloc[0].to_dict()
    elif isinstance(new_transaction, pd.Series):
        tx_data = new_transaction.to_dict()
    elif isinstance(new_transaction, dict):
        tx_data = new_transaction.copy()
    else:
        tx_data = {}

    # Extract transaction attributes safely (supporting multiple case conventions)
    sender = tx_data.get("nameorig") or tx_data.get("nameOrig")
    sender = str(sender).strip() if sender is not None and not pd.isna(sender) else None

    destination = tx_data.get("namedest") or tx_data.get("nameDest")
    destination = str(destination).strip() if destination is not None and not pd.isna(destination) else None

    amount = tx_data.get("amount") or tx_data.get("Amount")
    if amount is not None and not pd.isna(amount):
        try:
            amount = float(amount)
        except (ValueError, TypeError):
            pass
    else:
        amount = None

    tx_type = tx_data.get("type") or tx_data.get("Type")
    tx_type = str(tx_type).strip().upper() if tx_type is not None and not pd.isna(tx_type) else None

    # Step extraction: preserve pd.NA if unavailable (do not invent 0)
    raw_step = tx_data.get("step") if "step" in tx_data else tx_data.get("Step")
    if raw_step is not None and not pd.isna(raw_step):
        try:
            step = int(raw_step)
        except (ValueError, TypeError):
            step = raw_step
    else:
        step = pd.NA

    # Extract unified risk engine results
    if isinstance(unified_result, dict):
        unified_risk_score = unified_result.get("risk_score")
        unified_risk_level = unified_result.get("risk_level")
        detector_scores = unified_result.get("detector_scores", {})
        rf_result = detector_scores.get("random_forest") or unified_result.get("random_forest")
        if_result = detector_scores.get("isolation_forest") or unified_result.get("isolation_forest")
        rule_result = detector_scores.get("rule_engine") or unified_result.get("rule_engine")
    else:
        unified_risk_score = None
        unified_risk_level = str(unified_result) if unified_result is not None else None
        rf_result = None
        if_result = None
        rule_result = None

    # Build triggering transaction record
    triggering_transaction = pd.DataFrame([{
        "step": step,
        "nameorig": sender,
        "namedest": destination,
        "amount": amount,
        "type": tx_type,
        "unified_risk_score": unified_risk_score,
        "unified_risk_level": unified_risk_level,
        "random_forest_result": rf_result,
        "isolation_forest_result": if_result,
        "rule_engine_result": rule_result
    }])


    # -----------------------------------------------------------------
    # SECTION 2: ASSOCIATED ACCOUNT ACTIVITY
    # -----------------------------------------------------------------

    primary_accounts = {acc for acc in [sender, destination] if acc}

    # 1. Destination account exploration using Tab 2 functionality
    dest_exploration = (
        account_wise_transaction_exploration(destination)
        if destination
        else {
            "incoming_transactions": pd.DataFrame(),
            "outgoing_transactions": pd.DataFrame(),
            "connected_accounts": pd.Series(dtype="string"),
            "total_incoming_amount": 0.0,
            "total_outgoing_amount": 0.0,
            "incoming_count": 0,
            "outgoing_count": 0,
            "all_transactions": pd.DataFrame()
        }
    )

    # 2. Sender account exploration using Tab 2 functionality
    if sender and sender != destination:
        sender_exploration = account_wise_transaction_exploration(sender)
    else:
        sender_exploration = {
            "incoming_transactions": pd.DataFrame(),
            "outgoing_transactions": pd.DataFrame(),
            "connected_accounts": pd.Series(dtype="string"),
            "total_incoming_amount": 0.0,
            "total_outgoing_amount": 0.0,
            "incoming_count": 0,
            "outgoing_count": 0,
            "all_transactions": pd.DataFrame()
        }

    # 3. Account relationship mapping from Tab 2 (stdout suppressed to avoid log pollution)
    with contextlib.redirect_stdout(io.StringIO()):
        network_nodes, network_edges = (
            account_relationship_mapping(destination)
            if destination
            else (pd.DataFrame(columns=["account_id"]), pd.DataFrame(columns=["step", "nameorig", "namedest", "amount"]))
        )

    # 4. Connected accounts identification
    connected_series = []
    if not dest_exploration["connected_accounts"].empty:
        connected_series.append(dest_exploration["connected_accounts"])
    if not sender_exploration["connected_accounts"].empty:
        connected_series.append(sender_exploration["connected_accounts"])
    if not network_nodes.empty and "account_id" in network_nodes.columns:
        connected_series.append(network_nodes["account_id"])

    if connected_series:
        all_raw_connected = pd.concat(connected_series).dropna().unique().tolist()
    else:
        all_raw_connected = []

    connected_accounts = [acc for acc in all_raw_connected if acc not in primary_accounts]

    # 5. Transfers between connected accounts
    connected_transfers = pd.DataFrame()
    if connected_accounts:
        connected_transfers = df[
            (df["nameorig"].isin(connected_accounts)) &
            (df["namedest"].isin(connected_accounts))
        ].copy()

    # 6. Combine all associated transactions
    activity_dfs = []
    required_cols = ["step", "nameorig", "namedest", "amount"]

    if not dest_exploration["all_transactions"].empty:
        activity_dfs.append(dest_exploration["all_transactions"][required_cols])
    if not sender_exploration["all_transactions"].empty:
        activity_dfs.append(sender_exploration["all_transactions"][required_cols])
    if not network_edges.empty and all(col in network_edges.columns for col in required_cols):
        activity_dfs.append(network_edges[required_cols])
    if not connected_transfers.empty:
        activity_dfs.append(connected_transfers[required_cols])

    if activity_dfs:
        valid_activity_dfs = [adf for adf in activity_dfs if not adf.empty]
        if valid_activity_dfs:
            associated_activity = (
                pd.concat(valid_activity_dfs, ignore_index=True)
                .drop_duplicates(subset=required_cols)
                .sort_values("step")
                .reset_index(drop=True)
            )
        else:
            associated_activity = pd.DataFrame(columns=required_cols)
    else:
        associated_activity = pd.DataFrame(columns=required_cols)


    # -----------------------------------------------------------------
    # SECTION 3: SUSPICIOUS TRANSACTION SEQUENCE IDENTIFICATION
    # -----------------------------------------------------------------

    suspicious_sequences_list = []
    sequence_evidence_txs = []

    # Combine associated dataset activity with the triggering transaction if available
    combined_txs = associated_activity.copy()
    if pd.notna(step) and sender and destination and amount is not None:
        trigger_row = pd.DataFrame([{
            "step": step,
            "nameorig": sender,
            "namedest": destination,
            "amount": amount
        }])
        if not combined_txs.empty:
            combined_txs = pd.concat([trigger_row, combined_txs], ignore_index=True).drop_duplicates(subset=required_cols)
        else:
            combined_txs = trigger_row.copy()

    accounts_to_analyze = list(primary_accounts) + [acc for acc in connected_accounts if acc in combined_txs["nameorig"].values or acc in combined_txs["namedest"].values]

    if not combined_txs.empty:
        # Sort chronologically by step
        combined_txs["step_num"] = pd.to_numeric(combined_txs["step"], errors="coerce")
        sorted_txs = combined_txs.dropna(subset=["step_num"]).sort_values("step_num").copy()

        for account in accounts_to_analyze:
            acc_incoming = sorted_txs[sorted_txs["namedest"] == account]
            acc_outgoing = sorted_txs[sorted_txs["nameorig"] == account]

            # Pattern A: Rapid Fund Forwarding
            # Account receives money and sends to another account within step_window
            for _, inc_tx in acc_incoming.iterrows():
                inc_step = inc_tx["step_num"]
                forwarded = acc_outgoing[
                    (acc_outgoing["step_num"] >= inc_step) &
                    (acc_outgoing["step_num"] <= inc_step + step_window) &
                    (acc_outgoing["namedest"] != inc_tx["nameorig"])
                ]

                if not forwarded.empty:
                    fwd_amount = float(forwarded["amount"].sum())
                    suspicious_sequences_list.append({
                        "pattern": "Rapid Fund Forwarding",
                        "account": account,
                        "step": inc_tx["step"],
                        "transaction_count": len(forwarded),
                        "total_amount": fwd_amount,
                        "details": (
                            f"Account {account} received {inc_tx['amount']:,.2f} at step {inc_tx['step']} "
                            f"and forwarded funds across {len(forwarded)} transaction(s) totaling "
                            f"{fwd_amount:,.2f} within {step_window} step(s)."
                        )
                    })
                    sequence_evidence_txs.append(inc_tx[required_cols].to_dict())
                    for _, fwd_row in forwarded.iterrows():
                        sequence_evidence_txs.append(fwd_row[required_cols].to_dict())

            # Pattern B: Multiple Incoming Transfers
            # Account receives money from multiple different accounts within short period
            for inc_step, inc_group in acc_incoming.groupby("step_num"):
                if len(inc_group) >= 2:
                    unique_senders = inc_group["nameorig"].nunique()
                    combined_incoming = float(inc_group["amount"].sum())
                    suspicious_sequences_list.append({
                        "pattern": "Multiple Incoming Transfers",
                        "account": account,
                        "step": inc_group["step"].iloc[0],
                        "transaction_count": len(inc_group),
                        "total_amount": combined_incoming,
                        "details": (
                            f"Account {account} received {len(inc_group)} incoming transfers from "
                            f"{unique_senders} distinct sender(s) totaling {combined_incoming:,.2f} "
                            f"at step {inc_group['step'].iloc[0]}."
                        )
                    })
                    for _, row in inc_group.iterrows():
                        sequence_evidence_txs.append(row[required_cols].to_dict())

            # Pattern C: Fund Splitting
            # Account receives money and subsequently distributes across multiple destination accounts
            for _, inc_tx in acc_incoming.iterrows():
                inc_step = inc_tx["step_num"]
                subsequent_splits = acc_outgoing[
                    (acc_outgoing["step_num"] >= inc_step) &
                    (acc_outgoing["step_num"] <= inc_step + step_window)
                ]

                if len(subsequent_splits) >= 2 and subsequent_splits["namedest"].nunique() >= 2:
                    split_amount = float(subsequent_splits["amount"].sum())
                    dest_list = subsequent_splits["namedest"].unique().tolist()
                    suspicious_sequences_list.append({
                        "pattern": "Fund Splitting",
                        "account": account,
                        "step": inc_tx["step"],
                        "transaction_count": len(subsequent_splits),
                        "total_amount": split_amount,
                        "details": (
                            f"Account {account} received {inc_tx['amount']:,.2f} at step {inc_tx['step']} "
                            f"and distributed {split_amount:,.2f} across {len(dest_list)} destination accounts "
                            f"({', '.join(dest_list[:3])}{'...' if len(dest_list) > 3 else ''}) "
                            f"in {len(subsequent_splits)} transfer(s)."
                        )
                    })
                    sequence_evidence_txs.append(inc_tx[required_cols].to_dict())
                    for _, split_row in subsequent_splits.iterrows():
                        sequence_evidence_txs.append(split_row[required_cols].to_dict())

        # Pattern D: Repeated Transfers
        # Identify repeated transfers between the same sender and destination accounts
        repeated_groups = (
            sorted_txs.groupby(["nameorig", "namedest"])
            .filter(lambda g: len(g) >= 2)
        )
        if not repeated_groups.empty:
            for (orig, dest), pair_group in repeated_groups.groupby(["nameorig", "namedest"]):
                rep_count = len(pair_group)
                rep_amount = float(pair_group["amount"].sum())
                steps_list = pair_group["step"].dropna().unique().tolist()
                suspicious_sequences_list.append({
                    "pattern": "Repeated Transfers",
                    "account": f"{orig} -> {dest}",
                    "step": pair_group["step"].iloc[0],
                    "transaction_count": rep_count,
                    "total_amount": rep_amount,
                    "details": (
                        f"{rep_count} repeated transfer(s) between sender {orig} and destination {dest} "
                        f"totaling {rep_amount:,.2f} across step(s) {steps_list}."
                    )
                })
                for _, rep_row in pair_group.iterrows():
                    sequence_evidence_txs.append(rep_row[required_cols].to_dict())

    # Create DataFrame of suspicious sequences
    if suspicious_sequences_list:
        suspicious_sequences = (
            pd.DataFrame(suspicious_sequences_list)
            .drop_duplicates(subset=["pattern", "account", "step", "transaction_count", "total_amount"])
            .reset_index(drop=True)
        )
    else:
        suspicious_sequences = pd.DataFrame(
            columns=["pattern", "account", "step", "transaction_count", "total_amount", "details"]
        )


    # -----------------------------------------------------------------
    # SECTION 4: EVIDENCE COLLECTION
    # -----------------------------------------------------------------

    evidence_records = []

    # 1. Triggering transaction record
    if sender or destination:
        evidence_records.append({
            "step": step,
            "nameorig": sender,
            "namedest": destination,
            "amount": amount,
            "type": tx_type if tx_type else pd.NA,
            "evidence_category": "Triggering Transaction",
            "reason": "Initial transaction flagged by unified risk engine for investigation"
        })

    # 2. Relevant incoming transactions to primary accounts
    if not dest_exploration["incoming_transactions"].empty:
        for _, row in dest_exploration["incoming_transactions"].iterrows():
            evidence_records.append({
                "step": row["step"],
                "nameorig": row["nameorig"],
                "namedest": row["namedest"],
                "amount": row["amount"],
                "type": pd.NA,
                "evidence_category": "Relevant Incoming",
                "reason": f"Incoming transfer to target destination account {destination}"
            })

    # 3. Relevant outgoing transactions from primary accounts
    if not dest_exploration["outgoing_transactions"].empty:
        for _, row in dest_exploration["outgoing_transactions"].iterrows():
            evidence_records.append({
                "step": row["step"],
                "nameorig": row["nameorig"],
                "namedest": row["namedest"],
                "amount": row["amount"],
                "type": pd.NA,
                "evidence_category": "Relevant Outgoing",
                "reason": f"Outgoing transfer from target destination account {destination}"
            })

    if not sender_exploration["outgoing_transactions"].empty and sender != destination:
        for _, row in sender_exploration["outgoing_transactions"].iterrows():
            evidence_records.append({
                "step": row["step"],
                "nameorig": row["nameorig"],
                "namedest": row["namedest"],
                "amount": row["amount"],
                "type": pd.NA,
                "evidence_category": "Relevant Outgoing",
                "reason": f"Outgoing transfer from sender account {sender}"
            })

    # 4. Transfers involving connected accounts
    if not connected_transfers.empty:
        for _, row in connected_transfers.iterrows():
            evidence_records.append({
                "step": row["step"],
                "nameorig": row["nameorig"],
                "namedest": row["namedest"],
                "amount": row["amount"],
                "type": pd.NA,
                "evidence_category": "Connected Account Transfer",
                "reason": "Transfer between accounts connected to primary investigation targets"
            })

    # 5. Transactions forming detected suspicious sequences
    if sequence_evidence_txs:
        for seq_tx in sequence_evidence_txs:
            evidence_records.append({
                "step": seq_tx["step"],
                "nameorig": seq_tx["nameorig"],
                "namedest": seq_tx["namedest"],
                "amount": seq_tx["amount"],
                "type": pd.NA,
                "evidence_category": "Suspicious Sequence Record",
                "reason": "Transaction forms part of detected suspicious sequence pattern"
            })

    # 6. Relevant evidence that contradicts a suspicious hypothesis
    # Identify transactions that exhibit normal behavior (e.g. merchant transfers, low amounts, absence of rapid forwarding)
    if not associated_activity.empty:
        contradicting_df = associated_activity[
            (associated_activity["namedest"].str.startswith("M", na=False)) |
            (associated_activity["amount"] < 500.0)
        ]
        for _, row in contradicting_df.iterrows():
            evidence_records.append({
                "step": row["step"],
                "nameorig": row["nameorig"],
                "namedest": row["namedest"],
                "amount": row["amount"],
                "type": pd.NA,
                "evidence_category": "Contradicting Evidence",
                "reason": "Normal transaction behavior / routine commercial payment without rapid fund forwarding"
            })

    # Deduplicate evidence records prioritizing specific evidence categories
    category_priority = {
        "Triggering Transaction": 1,
        "Suspicious Sequence Record": 2,
        "Relevant Incoming": 3,
        "Relevant Outgoing": 4,
        "Connected Account Transfer": 5,
        "Contradicting Evidence": 6
    }

    if evidence_records:
        evidence_df = pd.DataFrame(evidence_records)
        evidence_df["priority"] = evidence_df["evidence_category"].map(category_priority).fillna(99)
        evidence_df = evidence_df.sort_values("priority")
        evidence = (
            evidence_df.drop_duplicates(subset=["step", "nameorig", "namedest", "amount"], keep="first")
            .drop(columns=["priority"])
            .reset_index(drop=True)
        )
    else:
        evidence = pd.DataFrame(
            columns=["step", "nameorig", "namedest", "amount", "type", "evidence_category", "reason"]
        )


    # -----------------------------------------------------------------
    # SECTION 5: INVESTIGATION TIMELINE
    # -----------------------------------------------------------------

    timeline_records = []

    # Format timeline from deduplicated evidence
    for _, row in evidence.iterrows():
        orig_acc = row["nameorig"]
        dest_acc = row["namedest"]
        cat = row["evidence_category"]

        # Generate descriptive event text
        if cat == "Triggering Transaction":
            event_desc = f"Triggering transfer: {orig_acc} -> {dest_acc}"
        elif dest_acc == destination:
            event_desc = f"Incoming transfer to destination {destination}"
        elif orig_acc == destination:
            event_desc = f"Outgoing transfer from destination {destination}"
        elif orig_acc == sender:
            event_desc = f"Outgoing transfer from sender {sender}"
        elif cat == "Connected Account Transfer":
            event_desc = f"Connected transfer: {orig_acc} -> {dest_acc}"
        elif cat == "Contradicting Evidence":
            event_desc = f"Routine transfer: {orig_acc} -> {dest_acc}"
        else:
            event_desc = f"Transfer: {orig_acc} -> {dest_acc}"

        timeline_records.append({
            "step": row["step"],
            "transaction": f"{orig_acc} → {dest_acc}",
            "nameorig": orig_acc,
            "namedest": dest_acc,
            "amount": row["amount"],
            "type": row["type"],
            "event": event_desc,
            "evidence_category": cat
        })

    if timeline_records:
        timeline = pd.DataFrame(timeline_records)
        timeline["step_sort"] = pd.to_numeric(timeline["step"], errors="coerce")
        timeline = (
            timeline.sort_values("step_sort", na_position="last")
            .drop(columns=["step_sort"])
            .reset_index(drop=True)
        )
    else:
        timeline = pd.DataFrame(
            columns=["step", "transaction", "nameorig", "namedest", "amount", "type", "event", "evidence_category"]
        )


    # -----------------------------------------------------------------
    # SECTION 6: EVIDENCE CLASSIFICATION
    # -----------------------------------------------------------------

    # A. Confirmed Facts
    confirmed_facts = {
        "transaction_records": evidence.copy(),
        "account_ids": list(primary_accounts | set(connected_accounts)),
        "transaction_amounts": {
            "triggering_amount": amount,
            "total_associated_amount": float(associated_activity["amount"].sum()) if not associated_activity.empty else 0.0,
            "total_evidence_amount": float(evidence["amount"].sum()) if not evidence.empty else 0.0
        },
        "transaction_steps": sorted([int(s) for s in evidence["step"].dropna().unique() if pd.notna(s) and str(s).isdigit()])
    }

    # B. Detected Patterns
    detected_patterns = {
        "rapid_fund_forwarding": suspicious_sequences[suspicious_sequences["pattern"] == "Rapid Fund Forwarding"].to_dict("records"),
        "multiple_incoming_transfers": suspicious_sequences[suspicious_sequences["pattern"] == "Multiple Incoming Transfers"].to_dict("records"),
        "fund_splitting": suspicious_sequences[suspicious_sequences["pattern"] == "Fund Splitting"].to_dict("records"),
        "repeated_transfers": suspicious_sequences[suspicious_sequences["pattern"] == "Repeated Transfers"].to_dict("records"),
        "all_patterns": suspicious_sequences.copy()
    }

    # C. Risk Indicators
    risk_indicators = {
        "unified_risk_score": unified_risk_score,
        "unified_risk_level": unified_risk_level,
        "random_forest_prediction": rf_result,
        "isolation_forest_prediction": if_result,
        "rule_engine_result": rule_result
    }

    # Missing investigation information detection
    missing_info = []
    if pd.isna(step):
        missing_info.append("Triggering transaction step number was not provided.")
    if "oldbalanceorg" not in tx_data:
        missing_info.append("Origin account initial balance unavailable.")
    if "oldbalancedest" not in tx_data:
        missing_info.append("Destination account initial balance unavailable.")
    if dest_exploration["incoming_count"] == 0 and dest_exploration["outgoing_count"] == 0:
        missing_info.append(f"Destination account {destination} has no prior historical transaction records in Fraud.csv.")
    if sender and sender_exploration["incoming_count"] == 0 and sender_exploration["outgoing_count"] == 0:
        missing_info.append(f"Sender account {sender} has no prior historical transaction records in Fraud.csv.")

    # Supporting vs Contradicting Evidence
    supporting_evidence = evidence[
        evidence["evidence_category"].isin(["Triggering Transaction", "Suspicious Sequence Record", "Relevant Incoming", "Relevant Outgoing"])
    ].copy()

    contradicting_evidence = evidence[
        evidence["evidence_category"] == "Contradicting Evidence"
    ].copy()

    evidence_classification = {
        "confirmed_facts": confirmed_facts,
        "detected_patterns": detected_patterns,
        "risk_indicators": risk_indicators,
        "missing_investigation_information": missing_info,
        "supporting_evidence": supporting_evidence,
        "contradicting_evidence": contradicting_evidence
    }

    # Final structured result dictionary
    return {
        "triggering_transaction": triggering_transaction,
        "associated_activity": associated_activity,
        "connected_accounts": connected_accounts,
        "suspicious_sequences": suspicious_sequences,
        "evidence": evidence,
        "timeline": timeline,
        "evidence_classification": evidence_classification
    }
