import gc
import numpy as np
import pandas as pd

from sklearn.model_selection import train_test_split
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import IsolationForest
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    confusion_matrix,
    classification_report,
    roc_auc_score
)

user_df = pd.read_excel("dataset/user_history.xlsx")

# Convert column names to lowercase
user_df.columns = user_df.columns.str.strip().str.lower()

# Required columns
user_cols = [
    "type",
    "amount",
    "nameorig",
    "oldbalanceorg",
    "namedest",
    "oldbalancedest"
]

# Check missing columns
missing_cols = [col for col in user_cols if col not in user_df.columns]

if missing_cols:
    raise ValueError(f"Missing User columns: {missing_cols}")
else:
    print("All cols there")
# Select required columns
user_df = user_df[user_cols].copy()

print("User History Shape:", user_df.shape)

user_df["type"] = user_df["type"].str.upper()

is_cash_in = user_df["type"].eq("CASH_IN").fillna(False)

is_merchant = user_df["namedest"].str.upper().str.startswith("M", na=False)

user_df["newbalanceorig"] = np.where(
    is_cash_in,
    user_df["oldbalanceorg"] + user_df["amount"],
    np.maximum(user_df["oldbalanceorg"] - user_df["amount"], 0)
)

user_df["newbalancedest"] = np.where(
    is_merchant,
    0,
    np.where(
        is_cash_in,
        np.maximum(user_df["oldbalancedest"] - user_df["amount"], 0),
        user_df["oldbalancedest"] + user_df["amount"]
    )
)


print("Updated User History Shape:", user_df.shape)
print(user_df.head())

sim_df = pd.read_csv("dataset/Fraud.csv", nrows=4_000_000)

# Convert all column names to lowercase immediately
sim_df.columns = sim_df.columns.str.strip().str.lower()

# Check fraud label
if "isfraud" not in sim_df.columns:
    raise ValueError("isfraud column is missing")

# Drop target columns
sim_df.drop(
    columns=["isfraud", "isflaggedfraud","step"],
    errors="ignore",
    inplace=True
)

# Required simulation columns
sim_cols = [
    "type",
    "amount",
    "nameorig",
    "oldbalanceorg",
    "newbalanceorig",
    "namedest",
    "oldbalancedest",
    "newbalancedest"
]

# Check missing columns
missing_cols = [col for col in sim_cols if col not in sim_df.columns]

if missing_cols:
    raise ValueError(f"Missing Simulation columns: {missing_cols}")
else:
    print("All cols there")
# Select required columns

sim_df["type"] = sim_df["type"].str.upper()

print("Simulation Dataset Shape:", sim_df.shape)

df = pd.concat(
    [user_df, sim_df],
    ignore_index=True
)

del user_df, sim_df
gc.collect()

print("Combined Dataset Shape:", df.shape)
print(df.head())

num_features = [
    "amount",
    "oldbalanceorg",
    "newbalanceorig",
    "oldbalancedest",
    "newbalancedest"
]

cat_features = ["type"]

MODEL_COLS = num_features + cat_features

# Numerical pipeline
num_pipe = Pipeline([
    ("imputer", SimpleImputer(strategy="median")),
    ("scaler", StandardScaler())
])

# Categorical pipeline
cat_pipe = Pipeline([
    ("imputer", SimpleImputer(strategy="most_frequent")),
    ("encoder", OneHotEncoder(handle_unknown="ignore", dtype=np.float32))
])

# Combined pipeline
preprocessor = ColumnTransformer([
    ("num", num_pipe, num_features),
    ("cat", cat_pipe, cat_features)
])

model = IsolationForest(
    n_estimators=100,
    max_samples=256,
    contamination=0.01,
    random_state=42,
    n_jobs=-1
)

X = df[MODEL_COLS]

X_train, X_test = train_test_split(
    X,
    test_size=0.20,
    random_state=42
)

del X, df
gc.collect()

print("Training Shape:", X_train.shape)
print("Testing Shape:", X_test.shape)

X_train_processed = preprocessor.fit_transform(X_train)

X_test_processed = preprocessor.transform(X_test)

X_train_processed = X_train_processed.astype(np.float32)
X_test_processed = X_test_processed.astype(np.float32)

del X_train, X_test
gc.collect()

print("Processed Training Shape:", X_train_processed.shape)
print("Processed Testing Shape:", X_test_processed.shape)

model.fit(X_train_processed)

print("Isolation Forest Training Completed")

# Predict test transactions
y_pred = model.predict(X_test_processed)

# Classify transactions
predictions = np.where(
    y_pred == -1,
    "UNUSUAL",
    "USUAL"
)

# Count predictions
prediction_counts = pd.Series(predictions).value_counts()

print("\n========== ANOMALY DETECTION RESULTS ==========")

print("\nPrediction Counts:")
print(prediction_counts)

print("\nPrediction Percentages:")
print(
    (pd.Series(predictions).value_counts(normalize=True) * 100)
    .round(2)
)

# Calculate anomaly scores
anomaly_scores = -model.decision_function(X_test_processed)

# Store predictions and scores
results = pd.DataFrame({
    "prediction": predictions,
    "anomaly_score": anomaly_scores
})

print("\nSample Predictions:")
print(results.head(10))

print("\n===============================================")

import joblib

joblib.dump(
    {
        "preprocessor": preprocessor,
        "model": model
    },
    "models/ml2_isolation_forest.pkl"
)

print("Model and Preprocessor Saved Successfully!")