# ScholarGraph — AI Research Intelligence Agent

An auditable, multi-agent academic research workbench built with **Next.js (App Router)**, **React Flow**, **FastAPI**, **LangGraph**, **LiteLLM**, and **SQLite + NetworkX**.

## Core Capabilities
- **Deep Full-Document PDF Reader (`PyMuPDF`):** Reads every page of uploaded PDFs, segments sections (`Abstract`, `Introduction`, `Methodology`, `Experiments`, `Results`, `Limitations`, `References`), extracts page-numbered verbatim quotes (`p. N`), quantitative metrics, and internal bibliographic citations.
- **4-Column Semantic Knowledge Graph (GraphRAG):** Left-to-right research swimlane layout (`Source Papers → Methods & Modules → Benchmarks → Limitations & Field Gaps`) with hover/click ego-subgraph isolation and verbatim evidence inspection.
- **Uncertainty Tracking (`U=1` vs `U=0`) & Field-Gap Synthesis:** Newly extracted claims start `U=1 Unverified` and transition to `U=0 Verified` upon multi-source corroboration or page-grounded verification. Limitations shared across ≥3 papers automatically promote into `FieldGap` nodes.
- **K=3 Epistemic Debate Arena:** **Innovator**, **Pragmatist**, and **Contrarian** agents critique extracted claims, metrics, and risks.
- **AREX Working Memory & `REFINE` Loop:** Compresses findings and confidence score (`0–100`), automatically triggering a targeted `REFINE` search loop if `confidence_score < 80`.
- **Deterministic 4-Layer Citation Verifier:** Audits every source and internal PDF reference via `CrossRef (DOI/Title)` → `OpenAlex` → `arXiv ID` → `Semantic Scholar`.

## Running Locally

### 1. Backend (FastAPI + LangGraph)
```powershell
cd backend
.\venv\Scripts\uvicorn.exe main:app --reload --port 8000
```
*(Configure `GROQ_API_KEY` or `OLLAMA_BASE_URL` in `backend/.env` for LLM-powered extraction and synthesis; deterministic full-document extraction and verification work even without an API key.)*

### 2. Frontend (Next.js Workbench)
```powershell
cd frontend
npm run dev
```
Open `http://localhost:3000` in your browser.
