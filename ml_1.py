import pandas as pd
import pickle
import os
from sklearn.preprocessing import StandardScaler, OneHotEncoder
from sklearn.ensemble import RandomForestClassifier
from sklearn.pipeline import Pipeline
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.model_selection import train_test_split


df=pd.read_csv("dataset/Fraud.csv")
df=df.drop('isFlaggedFraud',axis=1)
df=df.drop('step',axis=1)

df.columns=df.columns.str.lower()

num_features = [
    "amount",
    "oldbalanceorg",
    "newbalanceorig",
    "oldbalancedest",
    "newbalancedest"
]

cat_features = [
    "type"
]

target = "isfraud"

x = df[num_features + cat_features]
y = df[target]


def create_pipeline():
    num_pipe = Pipeline([
        ("imputer", SimpleImputer(strategy="median")),
        ("scaler", StandardScaler())
    ])
    cat_pipe = Pipeline([
        ("imputer", SimpleImputer(strategy="most_frequent")),
        ("encoder", OneHotEncoder(handle_unknown="ignore"))
    ])
    com_pip = ColumnTransformer([
        ("num", num_pipe, num_features),
        ("cat", cat_pipe, cat_features)
    ], remainder="drop")

    return com_pip

# Train-test split
x_train, x_test, y_train, y_test = train_test_split(
    x, y,
    test_size=0.2,
    random_state=42,
    stratify=y
)

pipeline = create_pipeline()

x_train = pipeline.fit_transform(x_train)
x_test = pipeline.transform(x_test)

model = RandomForestClassifier(
    n_estimators=50,
    random_state=42,
    n_jobs=-1,
    class_weight="balanced_subsample"
)

model.fit(x_train, y_train)

y_pred = model.predict(x_test)

y_proba = model.predict_proba(x_test)[:, 1]

results = pd.DataFrame({
    "Actual": y_test,
    "Predicted": y_pred,
    "Fraud_Probability": y_proba
})

print(results.head(10))


from sklearn.metrics import classification_report, confusion_matrix, roc_auc_score, average_precision_score

print("\nClassification Report:")
print(classification_report(y_test, y_pred, zero_division=0))

print("\nConfusion Matrix:")
print(confusion_matrix(y_test, y_pred))

print("\nROC-AUC Score:", roc_auc_score(y_test, y_proba))

print("PR-AUC Score:", average_precision_score(y_test, y_proba))


# Create models folder
os.makedirs("models", exist_ok=True)

# Save preprocessing pipeline
with open("models/finguard_preprocessor.pkl", "wb") as file:
    pickle.dump(pipeline, file)

# Save trained ML model
with open("models/finguard_fraud_detector.pkl", "wb") as file:
    pickle.dump(model, file)

print("Model and preprocessing pipeline saved successfully!")