import pandas as pd
rule_df = pd.read_excel("dataset/user_history.xlsx")

# Convert column names to lowercase
rule_df.columns = rule_df.columns.str.strip().str.lower()

required_cols = [
    "type",
    "amount",
    "nameorig",
    "oldbalanceorg",
    "namedest",
    "oldbalancedest"
]

missing_cols = [col for col in required_cols if col not in rule_df.columns]

if missing_cols:
    raise ValueError(f"Missing columns: {missing_cols}")

# Keep required columns
rule_df = rule_df[required_cols].copy()

# Prepare data for profiling
rule_df["type"] = rule_df["type"].astype("string").str.strip().str.upper()

for col in ["amount", "oldbalanceorg", "oldbalancedest"]:
    rule_df[col] = pd.to_numeric(rule_df[col], errors="coerce")

rule_df.dropna(subset=required_cols, inplace=True)

print("User History Shape:", rule_df.shape)


user_profile = {
    "total_transactions": len(rule_df),

    "total_transaction_amount": rule_df["amount"].sum(),

    "average_amount": rule_df["amount"].mean(),

    "median_amount": rule_df["amount"].median(),

    "maximum_amount": rule_df["amount"].max(),

    "amount_99_percentile": rule_df["amount"].quantile(0.99),

    "average_origin_balance": rule_df["oldbalanceorg"].mean(),

    "average_destination_balance": rule_df["oldbalancedest"].mean(),

    "transaction_types": set(rule_df["type"].unique()),

    "known_destinations": set(
        rule_df["namedest"].dropna().astype(str).str.strip().str.upper()
    )
}

print("\n========== USER FINANCIAL PROFILE ==========")

for key, value in user_profile.items():
    if not isinstance(value, set):
        print(f"{key}: {value}")

print("\nTransaction Type Distribution:")
print(rule_df["type"].value_counts())

print("\n============================================")
def rule_based_detection(transaction, profile):

    risk_score = 0
    triggered_rules = []

    amount = float(transaction["amount"])
    transaction_type = str(transaction["type"]).strip().upper()
    destination = str(transaction["namedest"]).strip().upper()
    old_balance = float(transaction["oldbalanceorg"])

    # RULE 1: Unusually high transaction amount
    if amount > profile["amount_99_percentile"]:
        risk_score += 40
        triggered_rules.append("UNUSUALLY_HIGH_AMOUNT")

    # RULE 2: New destination account
    if destination not in profile["known_destinations"]:
        risk_score += 20
        triggered_rules.append("NEW_DESTINATION")

    # RULE 3: Unusual transaction type
    if transaction_type not in profile["transaction_types"]:
        risk_score += 15
        triggered_rules.append("UNUSUAL_TRANSACTION_TYPE")

    # RULE 4: High origin balance utilization
    if (
        transaction_type in ["TRANSFER", "CASH_OUT", "DEBIT", "PAYMENT"]
        and old_balance > 0
        and amount >= 0.80 * old_balance
    ):
        risk_score += 25
        triggered_rules.append("HIGH_BALANCE_UTILIZATION")

    risk_score = min(risk_score, 100)

    # Determine risk level
    if risk_score >= 60:
        risk_level = "CRITICAL"
    elif risk_score >= 40:
        risk_level = "HIGH"
    elif risk_score >= 20:
        risk_level = "MEDIUM"
    else:
        risk_level = "LOW"

    prediction = "UNUSUAL" if risk_score >= 40 else "USUAL"

    return {
        "prediction": prediction,
        "risk_score": risk_score,
        "risk_level": risk_level,
        "triggered_rules": triggered_rules,
        "explanation": (
            ", ".join(triggered_rules)
            if triggered_rules
            else "No predefined rules were triggered."
        )
    }
