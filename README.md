# FinGuard — Agentic Financial Risk & Investigation System

<p align="center">
  <strong>Full-Stack Financial Crime Detection, Network Topology Investigation, Evidence Assembly, Case Management &amp; Batch Screening Platform</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Backend-FastAPI%20%7C%20Python%203.11%2B-009688?style=flat-square" alt="FastAPI" />
  <img src="https://img.shields.io/badge/Frontend-React%2019%20%7C%20TypeScript%20%7C%20Tailwind%20v4-3178C6?style=flat-square" alt="React + TypeScript" />
  <img src="https://img.shields.io/badge/ML-scikit--learn%20(RF%20%2B%20Isolation%20Forest)-F7931E?style=flat-square" alt="scikit-learn" />
  <img src="https://img.shields.io/badge/AI%20Agent-LangGraph%20%2B%20Ollama%20(gemma3%3A1b)-1e40af?style=flat-square" alt="LangGraph + Ollama" />
  <img src="https://img.shields.io/badge/Reports-ReportLab%20PDF%20%2B%20OpenPyXL%20Excel-0f2942?style=flat-square" alt="ReportLab + OpenPyXL" />
</p>

---

**FinGuard** is an end-to-end, human-in-the-loop financial risk and anti-money laundering (AML) investigation platform. It combines supervised and unsupervised machine learning, deterministic behavioral heuristics, global transaction graph analysis, automated evidence correlation, persistent case management, local LLM-powered investigative explanations, and high-throughput batch transaction screening in a unified React + FastAPI workspace.

> **Governance Principle:** FinGuard is strictly a **decision-support system**. It surfaces risk scores, behavioral anomalies, network topologies, and structured evidence to assist compliance analysts. It never independently freezes accounts, blocks transactions, or files regulatory reports without human review.

---

## Table of Contents

1. [Key Capabilities](#key-capabilities)
2. [Workspace Architecture (Overview + 5 Functional Tabs)](#workspace-architecture-overview--5-functional-tabs)
3. [System & Data Flow](#system--data-flow)
4. [Detection Engines & Scoring Logic](#detection-engines--scoring-logic)
5. [Technology Stack](#technology-stack)
6. [Project Structure](#project-structure)
7. [Prerequisites & Installation](#prerequisites--installation)
8. [Running the Application](#running-the-application)
9. [Datasets & Saved Model Artifacts](#datasets--saved-model-artifacts)
10. [API Reference Overview](#api-reference-overview)
11. [Development & Build Commands](#development--build-commands)
12. [Responsible Use & Compliance](#responsible-use--compliance)
13. [License](#license)

---

## Key Capabilities

- **Multi-Engine Real-Time Risk Assessment (Tab 1):** Evaluates individual transactions using a pre-trained **Random Forest (`ML1`)** classifier, a dynamically synchronized per-user **Isolation Forest (`ML2`)**, and a **Deterministic Rule Engine**, producing an explainable `0–100` unified risk score (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`).
- **Dynamic User Profiling & Model Synchronization:** Upload custom user transaction histories (`.csv`, `.xlsx`, `.xls`) to rebuild the behavioral profile and automatically retrain `ML2` on a blended user-history and `Fraud.csv` baseline.
- **AI Defender Assistant:** Interactive **LangGraph** investigation agent backed by local **Ollama (`gemma3:1b`)** that explains model outputs, justifies risk scores, and drafts investigation summaries grounded strictly in actual detector results.
- **Global Financial Network Investigation (Tab 2):** Explores `dataset/Fraud.csv` without label leakage (`isFraud` / `isFlaggedFraud` are excluded from network discovery) for account relationship graphs, circular fund transfers, multi-intermediary hop paths, mule-account alerts, and account-level flow breakdowns.
- **Deep-Dive Evidence & Timeline Reconstruction (Tab 3):** Assembles surrounding transaction activity within a configurable `step_window`, detects suspicious sequence patterns (rapid forwarding, fund splitting, multiple incoming transfers, repeated transfers), classifies confirmed facts vs. gaps, and builds a chronological timeline.
- **Persistent Case Management & Audit PDFs (Tab 4):** Stores investigation dossiers in `cases/finguard_cases.json` with unique Case IDs, tracks analyst determinations (`Suspicious`, `Legitimate`, `Inconclusive`), and generates multi-page **ReportLab** compliance PDFs with official audit sign-off blocks.
- **Batch Transaction Screening & Reporting (Tab 5):** Screens bulk `.csv`, `.xlsx`, or `.xls` uploads sequentially through **Random Forest (`ML1`) + Rule-Based Engine**, derives missing post-transaction balances (`newbalanceOrig`, `newbalanceDest`) per PaySim transaction semantics, displays filterable results in-app, and exports both a formatted 2-sheet **Excel workbook** and a landscape multi-page **PDF report**.

---

## Workspace Architecture (Overview + 5 Functional Tabs)

| Workspace View | Navigation Label | Core Purpose | Primary Backend Module(s) |
| :--- | :--- | :--- | :--- |
| **Hub** | **Overview** | Real-time KPIs, historical volume, amount percentiles, risk distribution, and recent cases | `server.py` |
| **Tab 1** | **Transaction Monitoring** | History upload, analytics, 3-engine transaction risk assessment, and AI Defender chat | `main.py`, `unified_result.py`, `synchronizer.py`, `rule_engine.py`, `ai_defender.py`, `network_ananlysis.py` |
| **Tab 2** | **Network Investigation** | Account relationship mapping, circular transfers, multi-hop tracking, mule-account detection | `tab_2_global_network_investigation.py` |
| **Tab 3** | **Evidence Analysis** | Automated deep-dive context assembly, suspicious sequences, timeline, evidence classification | `tab_3_investigation_engine.py` |
| **Tab 4** | **Case Management** | Persistent case storage, investigator decisions, plain-text & portrait audit PDF export | `Tab_4_case_management.py`, `pdf_generator.py` |
| **Tab 5** | **Batch Screening** | Bulk Excel/CSV upload, missing balance derivation, RF + Rule screening, Excel & landscape PDF export | `tab5_batch_screening.py`, `tab5_pdf_report.py` |

---

## System & Data Flow

```mermaid
flowchart LR
    subgraph Tab1["Tab 1: Single Transaction Monitoring"]
        TX["Incoming Transaction + User History"] --> RF["Random Forest (ML1)"]
        TX --> IF["Isolation Forest (ML2)"]
        TX --> RE["Rule-Based Engine"]
        RF --> U1["Unified Risk Score (3-Engine Avg)"]
        IF --> U1
        RE --> U1
        U1 --> AI["AI Defender (LangGraph + Ollama)"]
    end

    subgraph Tab234["Tabs 2 - 4: Network, Evidence & Case Workflow"]
        U1 --> T2["Tab 2: Global Network Topology"]
        U1 --> T3["Tab 3: Evidence & Timeline Engine"]
        T2 --> T3
        T3 --> T4["Tab 4: Case Management"]
        T4 --> PDF1["Audit Case Dossier (PDF)"]
    end

    subgraph Tab5["Tab 5: Batch Transaction Screening"]
        BUP["Excel / CSV Upload (6 Columns)"] --> BAL["Derive newbalanceOrig & newbalanceDest"]
        BAL --> RF5["Random Forest (ML1)"]
        BAL --> RE5["Rule-Based Engine"]
        RF5 --> U5["Unified Batch Score (2-Engine Avg)"]
        RE5 --> U5
        U5 --> XLSX["Downloadable Excel Report"]
        U5 --> PDF5["Downloadable Landscape PDF Report"]
    end
```

---

## Detection Engines & Scoring Logic

### 1. Random Forest (`ML1`) — Supervised Ensemble
- Defined in `ml_1.py` and persisted in `models/ml1_finguard_fraud_detector.pkl` & `models/ml1_finguard_preprocessor.pkl`.
- Uses `6` input features: `amount`, `oldbalanceorg`, `newbalanceorig`, `oldbalancedest`, `newbalancedest`, and `type` (one-hot encoded). Note that `step` and `isFlaggedFraud` were dropped during training.
- Outputs `fraud_probability` and `risk_score = round(fraud_probability * 100, 2)` (`UNUSUAL` if `fraud_probability >= 0.5`).

### 2. Isolation Forest (`ML2`) — Unsupervised Per-User Outlier Detector
- Defined in `ml_2.py`, managed and auto-retrained by `synchronizer.py`, and persisted in `models/ml2_isolation_forest.pkl` alongside `models/active_user.json` (which tracks `user_id` and SHA-256 `history_fingerprint`).
- Automatically retrains whenever the active user ID or uploaded `user_history.xlsx` fingerprint changes, blending user history with a global `Fraud.csv` baseline.
- Used in **Tab 1** single-transaction monitoring (intentionally omitted in Tab 5 batch screening).

### 3. Rule-Based Engine — Deterministic Heuristics
- Defined in `rule_engine.py` and executed via `unified_result.get_rule_engine_risk_score()`.
- Profiles `dataset/user_history.xlsx` and evaluates four deterministic rules:
  - `UNUSUALLY_HIGH_AMOUNT` (`+40`): `amount > 99th percentile` of user history.
  - `NEW_DESTINATION` (`+20`): `namedest` not in known historical destinations.
  - `UNUSUAL_TRANSACTION_TYPE` (`+15`): `type` not seen in user history.
  - `HIGH_BALANCE_UTILIZATION` (`+25`): `TRANSFER`, `CASH_OUT`, `DEBIT`, or `PAYMENT` where `amount >= 80%` of `oldbalanceorg` (when `oldbalanceorg > 0`).
- Capped at `100` (`UNUSUAL` if `risk_score >= 40`).

### 4. Unified Risk Classification
- **Tab 1 (3-Engine Average):** `(rf_score + if_score + rule_score) / 3.0`
- **Tab 5 Batch Screening (2-Engine Average):** `(rf_score + rule_score) / 2.0`
- **Risk Levels:** `>= 80` (`CRITICAL`), `60–79.99` (`HIGH`), `35–59.99` (`MEDIUM`), `< 35` (`LOW`).
- **Prediction:** `UNUSUAL` if `final_score >= 50.0`, else `USUAL`.

### 5. Missing Balance Derivation (PaySim Semantics)
When `newbalanceOrig` and `newbalanceDest` are absent (as in Tab 5 uploads containing only `type`, `amount`, `nameOrig`, `oldbalanceOrg`, `nameDest`, `oldbalanceDest`), FinGuard computes them according to transaction type:
- **`CASH_IN`:** `newbalanceorig = oldbalanceorg + amount`; `newbalancedest = max(oldbalancedest - amount, 0)`
- **`PAYMENT`:** `newbalanceorig = max(oldbalanceorg - amount, 0)`; `newbalancedest = oldbalancedest` (merchant accounts)
- **`CASH_OUT` / `TRANSFER` / `DEBIT`:** `newbalanceorig = max(oldbalanceorg - amount, 0)`; `newbalancedest = oldbalancedest + amount`

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend API** | Python 3.11+, FastAPI, Uvicorn, Pydantic |
| **Data & ML** | Pandas, NumPy, scikit-learn (`1.8.0` for model compatibility), Joblib |
| **AI Agent** | LangChain, LangGraph (`InMemorySaver`), `langchain-ollama`, Ollama (`gemma3:1b`) |
| **Reporting** | ReportLab (PDF generation), OpenPyXL (Excel `.xlsx` reading & styled export) |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React |

---

## Project Structure

```text
FinGuard/
├── server.py                               # FastAPI backend adapter & static SPA server
├── main.py                                 # Orchestration entry points (Tabs 1–4 CLI & API helpers)
├── ml_1.py                                 # Supervised Random Forest training & artifact export
├── ml_2.py                                 # Unsupervised Isolation Forest training pipeline
├── rule_engine.py                          # User financial profiling & deterministic rule detection
├── unified_result.py                       # ML1 inference, cached rule profiling & 3-engine fusion
├── synchronizer.py                         # Active user state & automatic ML2 retraining manager
├── network_ananlysis.py                    # Pandas analytics on user_history.xlsx
├── tab_2_global_network_investigation.py   # Tab 2: Graph mapping, cycles, intermediaries, mule detection
├── tab_3_investigation_engine.py           # Tab 3: Sequence detection, timeline & evidence assembly
├── Tab_4_case_management.py                # Tab 4: JSON case persistence, decisions & text reports
├── pdf_generator.py                        # Tab 4: Portrait audit-ready case dossier PDF generator
├── tab5_batch_screening.py                 # Tab 5: Batch validation, balance derivation, RF+Rule screening & Excel
├── tab5_pdf_report.py                      # Tab 5: Landscape 2-section batch screening PDF generator
├── ai_defender.py                          # LangGraph + Ollama (gemma3:1b) explanation agent
├── requirements-models.txt                 # Pinned scikit-learn==1.8.0 for saved .pkl artifacts
├── models/                                 # Saved ML artifacts & active_user.json state
├── dataset/                                # Fraud.csv, tab2_test_ds.csv, user_history.xlsx
├── cases/                                  # Persisted cases (finguard_cases.json)
└── frontend/                               # React + TypeScript + Tailwind CSS v4 SPA
    ├── vite.config.ts                      # Dev server (port 5173) & /api proxy to port 8000
    ├── package.json
    ├── dist/                               # Production build served directly by server.py
    └── src/
        ├── App.tsx
        ├── api/client.ts
        ├── types/index.ts
        └── components/
            ├── LandingPage.tsx
            ├── Sidebar.tsx
            ├── WorkspaceHeader.tsx
            ├── OverviewTab.tsx
            ├── Tab1Monitoring.tsx
            ├── Tab2Network.tsx
            ├── Tab3Investigation.tsx
            ├── Tab4CaseManagement.tsx
            └── Tab5BatchScreening.tsx
```

---

## Prerequisites & Installation

### Prerequisites
- **Python 3.11+** (tested with Python 3.12)
- **Node.js 20+** and **npm**
- **Ollama** (optional, required only for the AI Defender chat assistant in Tab 1)

### 1. Clone the Repository
```bash
git clone https://github.com/<your-username>/<your-repository>.git
cd <your-repository>
```

### 2. Backend Setup
Create and activate a virtual environment:
```bash
python -m venv .venv
```

- **Windows (PowerShell):**
  ```powershell
  .venv\Scripts\Activate.ps1
  ```
- **macOS / Linux:**
  ```bash
  source .venv/bin/activate
  ```

Install Python dependencies:
```bash
python -m pip install --upgrade pip
python -m pip install fastapi uvicorn numpy pandas joblib openpyxl reportlab python-multipart
python -m pip install langchain langchain-core langgraph langchain-ollama
python -m pip install -r requirements-models.txt
```

> **Note:** `requirements-models.txt` pins `scikit-learn==1.8.0` to match the serialized `models/ml1_finguard_*.pkl` and `models/ml2_isolation_forest.pkl` artifacts without version mismatch warnings.

### 3. Frontend Setup
```bash
cd frontend
npm install
cd ..
```

### 4. Optional: Pull Ollama Model for AI Defender
```bash
ollama pull gemma3:1b
```

---

## Running the Application

### Option A: Single-Server Mode (FastAPI serving API + Built Frontend)
`server.py` automatically mounts `frontend/dist` if it exists:

1. Start Ollama (if using AI Defender):
   ```bash
   ollama serve
   ```
2. Start the FastAPI server from the repository root:
   ```bash
   python -m uvicorn server:app --host 127.0.0.1 --port 8000
   ```
3. Access the application and API docs:
   - **FinGuard Web App:** `http://127.0.0.1:8000`
   - **Swagger UI:** `http://127.0.0.1:8000/docs`
   - **ReDoc:** `http://127.0.0.1:8000/redoc`

### Option B: Development Mode (Vite HMR + FastAPI)
Run the FastAPI backend on port `8000` as above, then start the Vite dev server in a second terminal (`frontend/vite.config.ts` proxies `/api/*` to `http://127.0.0.1:8000`):

```bash
cd frontend
npm run dev
```
Open the Vite URL printed in the terminal (default: `http://localhost:5173`).

---

## Datasets & Saved Model Artifacts

| Path | Purpose |
| :--- | :--- |
| `dataset/Fraud.csv` | PaySim global transaction dataset used for ML training, ML2 baseline blending, Tab 2 network analysis, and Tab 3 evidence context |
| `dataset/tab2_test_ds.csv` | Test dataset for Tab 2 network investigation |
| `dataset/user_history.xlsx` | Active user's historical transactions used by the Rule Engine, Tab 1 analytics, and ML2 retraining |
| `cases/finguard_cases.json` | Persistent JSON store for Tab 4 investigation cases |
| `models/ml1_finguard_fraud_detector.pkl` | Pre-trained Random Forest supervised classifier |
| `models/ml1_finguard_preprocessor.pkl` | Fitted `ColumnTransformer` preprocessing pipeline for `ML1` |
| `models/ml2_isolation_forest.pkl` | Active user's fitted Isolation Forest model |
| `models/active_user.json` | Tracks the active `user_id` and SHA-256 fingerprint of `user_history.xlsx` |

---

## API Reference Overview

All endpoints are served under `/api` by `server.py`. See `http://127.0.0.1:8000/docs` for interactive schemas.

| Group | Method & Endpoint | Description |
| :--- | :--- | :--- |
| **System** | `GET /api/health` | Backend status, active user, history file check, case count |
| **Overview** | `GET /api/overview` | Aggregated volume, percentiles, risk distribution, and recent cases |
| **Tab 1** | `POST /api/tab1/upload-history` | Upload `.csv`/`.xlsx`/`.xls` user history & retrain `ML2` |
| **Tab 1** | `GET /api/tab1/history-analytics` | History metrics, top destinations, largest transactions, account frequency |
| **Tab 1** | `POST /api/tab1/assess-transaction` | Run `ML1` + `ML2` + Rule Engine + Unified Risk Assessment |
| **Tab 1** | `POST /api/tab1/ai-defender-chat` | Query LangGraph AI Defender grounded in assessment results |
| **Tab 2** | `GET /api/tab2/account-relationships` | Interactive account relationship graph nodes & edges |
| **Tab 2** | `GET /api/tab2/circular-transfers` | Detect circular fund-transfer cycles for an account |
| **Tab 2** | `GET /api/tab2/multi-intermediary` | Trace multi-hop transfer paths between two accounts |
| **Tab 2** | `GET /api/tab2/mule-accounts` | Identify potential mule accounts within a step/amount threshold |
| **Tab 2** | `GET /api/tab2/account-explore` | Incoming/outgoing transactions and connected accounts summary |
| **Tab 3** | `POST /api/tab3/investigate` | Run automated sequence detection, timeline, and evidence classification |
| **Tab 4** | `POST /api/tab4/create-case` | Create a persistent case from Tab 3 findings |
| **Tab 4** | `GET /api/tab4/dashboard` | List all saved cases with summary risk metrics |
| **Tab 4** | `GET /api/tab4/cases/{case_id}` | Retrieve full details for a specific case |
| **Tab 4** | `POST /api/tab4/cases/{case_id}/decision` | Record investigator determination (`Suspicious`, `Legitimate`, `Inconclusive`) |
| **Tab 4** | `GET /api/tab4/cases/{case_id}/report/text` | Retrieve plain-text investigation report |
| **Tab 4** | `GET /api/tab4/cases/{case_id}/report/pdf` | Download audit-ready portrait PDF case dossier |
| **Tab 5** | `POST /api/tab5/batch-screen` | Upload batch `.csv`/`.xlsx`/`.xls`, screen sequentially via `ML1` + Rules, return session & results |
| **Tab 5** | `GET /api/tab5/download-excel/{session_id}` | Download styled 2-sheet Excel batch screening report |
| **Tab 5** | `GET /api/tab5/download-pdf/{session_id}` | Download 2-section A4 landscape PDF batch screening report |

---

## Development & Build Commands

### Backend (Hot Reload)
```bash
python -m uvicorn server:app --reload --host 127.0.0.1 --port 8000
```

### Frontend
```bash
cd frontend
npm run dev      # Start Vite development server on port 5173
npm run build    # Type-check (tsc -b) and build production bundle into frontend/dist
npm run lint     # Run oxlint across frontend sources
npm run preview  # Preview the production Vite build
```

---

## Responsible Use & Compliance

FinGuard is built to support financial crime analysts and compliance officers—**not** to replace human judgment:

- High risk scores or `UNUSUAL` classifications are **investigative indicators**, not proof of fraud or criminal intent.
- Human reviewers remain responsible for validating source records, reviewing corroborating and contradicting evidence, recording formal case determinations, and complying with applicable AML/CFT and data-protection regulations.
- If Ollama is unavailable locally, the AI Defender endpoint gracefully falls back to a deterministic summary while all ML, rule, network, case, and batch-screening features continue operating normally.

---


