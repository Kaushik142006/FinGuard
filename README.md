# FinGuard

**Agentic Financial Risk and Investigation System**

FinGuard is a full-stack financial crime investigation platform that combines transaction monitoring, machine-learning risk assessment, network analysis, evidence-based investigation, and human-reviewed case management.

The system is designed as a decision-support tool for AML, fraud, and financial compliance teams. It does not make final accusations or execute enforcement actions automatically.

## Features

- **Transaction monitoring** — assess individual transactions with Random Forest, Isolation Forest, and rule-based detection.
- **Explainable risk scores** — combine detector outputs into a unified 0–100 risk score and risk level.
- **Financial network investigation** — explore connected accounts, fund flows, circular transfers, intermediaries, and mule-account patterns.
- **Evidence assembly** — correlate transactions and suspicious sequences into a structured investigation timeline.
- **AI-assisted analysis** — use AI Defender to explain results and summarize evidence with the local Ollama model `gemma3:1b`.
- **Case management** — create cases, record investigator decisions, inspect history, and generate PDF reports.
- **Interactive dashboard** — monitor transaction volume, risk distribution, decisions, and recent cases from a React workspace.

## Workspace

| Section | Purpose |
| --- | --- |
| **Overview** | System statistics, transaction activity, risk distribution, and recent cases |
| **Transaction Monitoring** | Submit transactions, upload history, and review detector results |
| **Global Network Investigation** | Explore account relationships and suspicious network patterns |
| **Investigation Engine** | Build evidence, timelines, and suspicious sequences for a transaction |
| **Case Management** | Maintain case records, decisions, comments, and PDF reports |

## How It Works

```mermaid
flowchart LR
    T[Transaction and Account History] --> RF[Random Forest]
    T --> IF[Isolation Forest]
    T --> RE[Rule Engine]
    RF --> U[Unified Risk Assessment]
    IF --> U
    RE --> U
    U --> N[Network Analysis]
    U --> E[Evidence and Timeline]
    N --> E
    E --> C[Human-Reviewed Case]
    C --> R[PDF Investigation Report]
```

For each transaction, FinGuard gathers:

1. A supervised ML risk score from the Random Forest model.
2. An anomaly score from the per-user Isolation Forest model.
3. Risk indicators from the rule engine.
4. A unified assessment produced from the three detector outputs.
5. A linked network, evidence, and case-management record for further investigation.

## Technology Stack

### Backend

- Python
- FastAPI
- Pandas and NumPy
- scikit-learn
- Joblib
- LangChain and LangGraph
- Ollama
- ReportLab

### Frontend

- React
- TypeScript
- Vite
- Tailwind CSS
- Lucide React

## Project Structure

```text
my_ds/
├── server.py                         # FastAPI application and API routes
├── main.py                           # Core monitoring, investigation, and case workflows
├── unified_result.py                 # Random Forest, rule, and combined assessments
├── synchronizer.py                   # Active user and Isolation Forest management
├── network_ananlysis.py              # Transaction history analysis
├── tab_2_global_network_investigation.py
├── tab_3_investigation_engine.py
├── Tab_4_case_management.py
├── ai_defender.py                    # Ollama/LangGraph investigation assistant
├── pdf_generator.py                  # PDF report generation
├── models/                           # Saved ML artifacts
├── dataset/                          # Transaction and account-history datasets
├── cases/                            # Stored case records
└── frontend/                         # React and TypeScript interface
```

## Prerequisites

- Python 3.11 or later
- Node.js 20 or later
- npm
- Ollama, if AI-assisted explanations are required

Required Ollama model:

```bash
ollama pull gemma3:1b
```

## Installation

### 1. Clone the repository

```bash
git clone https://github.com/<your-username>/<your-repository>.git
cd <your-repository>
```

### 2. Set up the Python environment

```bash
python -m venv .venv
```

Activate the environment on Windows:

```powershell
.venv\Scripts\Activate.ps1
```

Activate the environment on macOS or Linux:

```bash
source .venv/bin/activate
```

Install the backend and model dependencies:

```bash
python -m pip install --upgrade pip
python -m pip install fastapi uvicorn numpy pandas joblib scikit-learn openpyxl
python -m pip install langchain langchain-core langgraph langchain-ollama reportlab python-multipart
python -m pip install -r requirements-models.txt
```

### 3. Set up the frontend

```bash
cd frontend
npm install
cd ..
```

## Running the Application

Start Ollama in a separate terminal:

```bash
ollama serve
```

Start the FastAPI backend from the repository root:

```bash
python -m uvicorn server:app --host 127.0.0.1 --port 8000
```

The backend and API documentation are available at:

- Application API: `http://127.0.0.1:8000`
- Swagger UI: `http://127.0.0.1:8000/docs`
- ReDoc: `http://127.0.0.1:8000/redoc`

Start the React frontend in another terminal:

```bash
cd frontend
npm run dev
```

Open the local address printed by Vite, normally `http://localhost:5173`.

## Data

The repository includes these example datasets:

| File | Use |
| --- | --- |
| `dataset/Fraud.csv` | Global transaction and network investigation |
| `dataset/tab2_test_ds.csv` | Network investigation tests and exploration |
| `dataset/user_history.xlsx` | Active user's transaction history |
| `cases/finguard_cases.json` | Persisted case records |

You can replace or upload transaction history through the application where supported. Custom data should use the transaction fields expected by the detector, including transaction type, amount, originating account, destination account, and available balance fields.

## API Overview

The FastAPI adapter exposes routes for system health, overview statistics, risk assessment, network investigation, AI chat, case management, and report generation.

```text
GET  /api/health
GET  /api/overview
POST /api/tab1/upload-history
POST /api/tab1/assess-transaction
POST /api/tab1/ai-defender-chat
GET  /api/tab2/account-explore
GET  /api/tab2/circular-transfers
GET  /api/tab2/multi-intermediary
GET  /api/tab2/mule-accounts
POST /api/tab3/investigate
POST /api/tab4/create-case
GET  /api/tab4/dashboard
GET  /api/tab4/cases/{case_id}
POST /api/tab4/cases/{case_id}/decision
GET  /api/tab4/cases/{case_id}/report/pdf
```

Use Swagger UI for the complete route list and request schemas.

## Responsible Use

FinGuard provides investigative leads and supporting evidence. A high risk score is not proof of fraud or other criminal activity.

Human reviewers remain responsible for:

- Validating model outputs and source records.
- Investigating findings and contradictory evidence.
- Recording case decisions.
- Determining whether accounts or transactions should be escalated or reported.
- Using the system consistently with applicable AML and data-protection requirements.

The application does not independently freeze accounts, block transactions, generate regulatory filings, or accuse customers.

## Development Commands

Backend:

```bash
python -m uvicorn server:app --reload --host 127.0.0.1 --port 8000
```

Frontend:

```bash
cd frontend
npm run dev
npm run build
npm run lint
```

## License

No license is currently specified in this repository. Add a license file and update this section before distributing or deploying the project.
