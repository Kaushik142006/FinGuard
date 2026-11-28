# tab_2_global_network_investigation.py

from functools import lru_cache

import pandas as pd


# 1. LOAD DATASET

df = pd.read_csv(
    "dataset/Fraud.csv",
    usecols=["step", "amount", "nameOrig", "nameDest"],
    dtype={"nameOrig": "string", "nameDest": "string"}
)

# 2. CONVERT COLUMN NAMES TO LOWERCASE

df.columns = df.columns.str.lower()

# 3. CREATE SENDER LOOKUP

sender_data = df.set_index("nameorig", drop=False)


def account_relationship_mapping(start_account):

    checked_accounts = {start_account}
    account_order = [start_account]
    accounts_to_check = [start_account]
    relationship_edges = []

    while accounts_to_check:

        current_account = accounts_to_check.pop(0)

        if current_account not in sender_data.index:
            continue

        transactions = sender_data.loc[
            [current_account],
            ["step", "nameorig", "namedest", "amount"]
        ]

        relationship_edges.append(transactions)

        destinations = transactions["namedest"].dropna().unique()

        for destination in destinations:

            if destination not in checked_accounts:

                checked_accounts.add(destination)
                account_order.append(destination)
                accounts_to_check.append(destination)

    if relationship_edges:

        network_edges = pd.concat(
            relationship_edges,
            ignore_index=True
        )

    else:

        network_edges = pd.DataFrame(
            columns=["step", "nameorig", "namedest", "amount"]
        )

    network_nodes = pd.DataFrame({
        "account_id": account_order
    })

    # DISPLAY ACCOUNT RELATIONSHIPS

    print("\n========== FEATURE 1: ACCOUNT RELATIONSHIP MAPPING ==========\n")

    for _, row in network_edges.iterrows():

        print(
            f"{row['nameorig']} -> {row['namedest']}"
            f" | Amount: {row['amount']:,.2f}"
        )

    print(f"\nTotal Accounts: {len(network_nodes)}")
    print(f"Total Transfers: {len(network_edges)}")

    return network_nodes, network_edges

# ==========================================================
# FEATURE 2: CIRCULAR FUND TRANSFER DETECTION
# ==========================================================
def circular_fund_transfer_detection(start_account):

    paths_to_check = [(start_account, [start_account], [])]

    cycles_found = []
    checked_cycles = set()

    while paths_to_check and len(cycles_found) < 20:

        current_account, account_path, transaction_path = (
            paths_to_check.pop(0)
        )

        if current_account not in sender_data.index:
            continue

        transactions = sender_data.loc[
            [current_account],
            ["step", "nameorig", "namedest", "amount"]
        ]

        if transaction_path:

            transactions = transactions[
                transactions["step"] >= transaction_path[-1]["step"]
            ]

        transactions = transactions.sort_values("step")

        for _, transaction in transactions.iterrows():

            destination = transaction["namedest"]

            new_transaction_path = (
                transaction_path + [transaction.to_dict()]
            )

            if destination in account_path:

                cycle_start = account_path.index(destination)

                cycle_accounts = (
                    account_path[cycle_start:] + [destination]
                )

                cycle_transactions = new_transaction_path[cycle_start:]

                cycle_key = tuple(cycle_accounts)

                if cycle_key not in checked_cycles:

                    checked_cycles.add(cycle_key)

                    cycles_found.append({
                        "cycle": " -> ".join(cycle_accounts),
                        "transactions": cycle_transactions
                    })

            elif len(account_path) < 10:

                paths_to_check.append((
                    destination,
                    account_path + [destination],
                    new_transaction_path
                ))

    cycle_results = []

    print("\n========== FEATURE 2: CIRCULAR FUND TRANSFER ==========")

    if not cycles_found:
        print("\nNo circular transfers found.")

    for cycle_number, cycle in enumerate(cycles_found, start=1):

        print(f"\nCycle {cycle_number}:")
        print(cycle["cycle"])

        for transaction in cycle["transactions"]:

            transaction["cycle_number"] = cycle_number
            transaction["cycle_path"] = cycle["cycle"]

            cycle_results.append(transaction)

    return pd.DataFrame(cycle_results)

# ==========================================================
# FEATURE 3: MULTI-INTERMEDIARY FUND TRACKING
# ==========================================================

def multi_intermediary_fund_tracking(start_account, target_account):

    paths_to_check = [(start_account, [start_account], [])]

    checked_accounts = {start_account}
    found_transactions = None

    while paths_to_check:

        current_account, account_path, transaction_path = (
            paths_to_check.pop(0)
        )

        if current_account not in sender_data.index:
            continue

        transactions = sender_data.loc[
            [current_account],
            ["step", "nameorig", "namedest", "amount"]
        ]

        if transaction_path:
            transactions = transactions[
                transactions["step"] >= transaction_path[-1]["step"]
            ]

        transactions = transactions.sort_values("step")

        for _, transaction in transactions.iterrows():

            destination = transaction["namedest"]

            new_transaction_path = (
                transaction_path + [transaction.to_dict()]
            )

            if destination == target_account:

                found_transactions = new_transaction_path
                break

            if destination not in checked_accounts:

                checked_accounts.add(destination)

                paths_to_check.append((
                    destination,
                    account_path + [destination],
                    new_transaction_path
                ))

        if found_transactions is not None:
            break

    if found_transactions is None:
        return pd.DataFrame()

    return pd.DataFrame(found_transactions)


# ==========================================================
# FEATURE 4: POTENTIAL MULE ACCOUNT DETECTION
# ==========================================================

@lru_cache(maxsize=4)
def potential_mule_account_detection(
    minimum_incoming_amount,
    time_window_steps=1
):

    # Find total incoming amount and transaction count
    # for each destination account during each step.

    incoming = (
        df.groupby(["namedest", "step"], as_index=False)
        .agg(
            incoming_amount=("amount", "sum"),
            incoming_count=("amount", "count")
        )
    )

    incoming = incoming.rename(columns={
        "namedest": "account",
        "step": "incoming_step"
    })

    # Keep accounts receiving multiple transfers
    # whose combined amount reaches the threshold.

    incoming = incoming[
        (incoming["incoming_amount"] >= minimum_incoming_amount) &
        (incoming["incoming_count"] >= 2)
    ]

    # Find outgoing transfers from those accounts.

    outgoing = (
        df.groupby(["nameorig", "step"], as_index=False)
        .agg(outgoing_amount=("amount", "sum"))
    )

    outgoing = outgoing.rename(columns={
        "nameorig": "account",
        "step": "outgoing_step"
    })

    # Check whether the account forwards money
    # during the configured time window.

    mule_alerts = incoming.merge(outgoing, on="account")

    mule_alerts = mule_alerts[
        (mule_alerts["outgoing_step"] >= mule_alerts["incoming_step"]) &
        (
            mule_alerts["outgoing_step"] <=
            mule_alerts["incoming_step"] + time_window_steps
        )
    ]

    return mule_alerts


# ==========================================================
# FEATURE 5: ACCOUNT-WISE TRANSACTION EXPLORATION
# ==========================================================

def account_wise_transaction_exploration(account_id):

    # Incoming transactions

    incoming = df[
        df["namedest"] == account_id
    ].copy()

    # Outgoing transactions

    outgoing = df[
        df["nameorig"] == account_id
    ].copy()

    # Connected accounts

    incoming_accounts = incoming["nameorig"].dropna()

    outgoing_accounts = outgoing["namedest"].dropna()

    connected_accounts = pd.concat([
        incoming_accounts,
        outgoing_accounts
    ]).drop_duplicates().reset_index(drop=True)

    # Combine incoming and outgoing transactions

    incoming["direction"] = "INCOMING"
    outgoing["direction"] = "OUTGOING"

    account_transactions = pd.concat([
        incoming,
        outgoing
    ]).sort_values("step")

    # Dataset-labelled suspicious transactions

    return {
        "incoming_transactions": incoming,
        "outgoing_transactions": outgoing,
        "connected_accounts": connected_accounts,
        "total_incoming_amount": incoming["amount"].sum(),
        "total_outgoing_amount": outgoing["amount"].sum(),
        "incoming_count": len(incoming),
        "outgoing_count": len(outgoing),
        "all_transactions": account_transactions
    }
