import pandas as pd

# 1. LOAD USER HISTORY
user_history = pd.read_excel("dataset/user_history.xlsx")

# 2. CONVERT COLUMN NAMES TO LOWERCASE
user_history.columns = user_history.columns.str.lower()


# 3. UNIQUE DESTINATION ACCOUNT MAPPING
unique_destinations = user_history["namedest"].dropna().unique()

account_mapping = (
    user_history["namedest"]
    .value_counts()
    .reset_index()
)

account_mapping.columns = ["namedest", "transfer_count"]


# 4. TOP 5 MOST FREQUENT DESTINATIONS
top_five_destinations = account_mapping.head(5)


# 5. LARGEST TRANSACTION ANALYSIS
top_five_largest_transactions = (
    user_history.nlargest(5, "amount")
    [["nameorig", "namedest", "amount"]]
)


# 6. AVERAGE TRANSACTION AMOUNT
average_transaction_amount = user_history["amount"].mean()


# 7. TRANSACTION FREQUENCY ANALYSIS BY ACCOUNT ID
def transaction_frequency_analysis(account_id):

    account_transactions = user_history[
        (user_history["nameorig"] == account_id) |
        (user_history["namedest"] == account_id)
    ]

    if account_transactions.empty:
        return "Invalid ID entered"

    incoming = account_transactions[
        account_transactions["namedest"] == account_id
    ]

    outgoing = account_transactions[
        account_transactions["nameorig"] == account_id
    ]

    return {
        "account_id": account_id,
        "total_transactions": len(account_transactions),
        "incoming_transactions": len(incoming),
        "outgoing_transactions": len(outgoing),
        "incoming_amount": incoming["amount"].sum(),
        "outgoing_amount": outgoing["amount"].sum()
    }


if __name__ == "__main__":
    # 8. DISPLAY RESULTS
    print("\n========== UNIQUE DESTINATION ACCOUNTS ==========")
    print(unique_destinations)

    print("\n========== TOP 5 MOST FREQUENT DESTINATIONS ==========")
    print(top_five_destinations)

    print("\n========== TOP 5 LARGEST TRANSACTIONS ==========")
    print(top_five_largest_transactions)

    print("\n========== AVERAGE TRANSACTION AMOUNT ==========")
    print(average_transaction_amount)


    # 9. ACCOUNT ID INPUT
    account_id = input("\nEnter Account ID for Transaction Frequency Analysis: ")

    result = transaction_frequency_analysis(account_id)

    print("\n========== ACCOUNT TRANSACTION FREQUENCY ==========")
    print(result)