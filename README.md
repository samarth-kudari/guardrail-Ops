# Hold On — The Live Scam-Call Co-Pilot

> **Theme:** The Scam Cycle — Stage 2: *The Hook*  
> **Tagline:** *Spot it. Stop it. Before it costs anything.*

**Hold On** is a real-time, panic-proof AI anti-scam co-pilot that listens to a live call on speaker, recognizes the psychological script of a "digital arrest" or coercion scam as it unfolds, and tells the victim to hang up **before any money moves**.

---

## Problem Statement

Scammers don't break into bank accounts—they talk victims into emptying them. In **"digital arrest"** scams across India, fraudsters impersonate CBI, Police, ED, NCB, TRAI, or judicial officers, accuse the victim of a crime, flash forged court orders, isolate them from family, and pressure them into transferring life savings to fake "RBI verification accounts."

- **Real-World Scale:** In September 2025, a senior couple in Ambala lost over ₹1.05 crore across 13 days of fake CBI/ED/court video calls. The Supreme Court of India was informed that over ₹3,000 crore has been extorted nationwide through digital-arrest scams, including well-educated victims losing tens of crores.
- **Why Existing Solutions Fall Short:**

| Existing Approach | Gap Addressed by Hold On |
| --- | --- |
| Caller-ID / spam-number apps | Scammers rotate fresh or spoofed numbers and apps cannot evaluate spoken coercion. |
| SMS and link filters | Do not inspect live voice or video call scripts. |
| Awareness campaigns | Knowledge fades under psychological siege and panic. |
| Bank fraud alerts | Trigger only *after* money has already moved. |

---

## Solution Overview

Hold On intervenes **during the call** by judging the **script**, not the voice—making it effective even against AI-cloned voices and deepfake video calls.

1. **Live Speech-to-Text:** Captures live audio on speaker via the browser Web Speech API (`en-IN`) with an instant text fallback.
2. **Two-Tier Detection Engine:**
   - **Tier 1 (Offline Rules + Dataset-Calibrated Lexicon):** Sub-millisecond regex stage matching combined with a zero-dependency Naive Bayes log-odds scorer calibrated on real scam & non-scam phone dialogues. Works 100% offline.
   - **Tier 2 (Live LLM Classifier):** Google Gemini (`gemini-2.5-flash`) with automatic Groq (`llama-3.3-70b-versatile`) failover classifies subtle paraphrases across the 5 scam stages and explains why in grade-5 plain English.
3. **Strict Anti-Hallucination Quote Guard:** Every AI-returned quote is verified verbatim against the actual transcript before reaching the UI—never inventing evidence.
4. **Panic-Proof Intervention:** At high risk, Hold On triggers a full-screen red alert (`STOP. This is a scam. Hang up now. Do not send money.`), speaks a calm voice warning aloud, quotes the exact phrases that triggered the alert, and gives two giant 1-tap actions: **Tell My Family on WhatsApp** and **Call Cyber Helpline: 1930**.

---

## Key Features

- **Panic-Proof UI (Anti-Engineer Design):** Zero login, zero complex dashboards, `72px` primary listen button, high-contrast Green / Amber / Red verdicts, and a **1-tap multilingual switch (`English` / `हिंदी` / `मराठी` / `தமிழ்`)** built for elderly parents and stressed users.
- **5-Stage Scam Anatomy Tracker & Pressure Meter:** Tracks the fixed escalation curve:
  `Authority → Fear → Isolation → Fake Documents → Payment Redirection`, applying extra risk weight when **Isolation + Payment** appear together across English, Hindi, and Hinglish scripts.
- **Multimodal Fake Warrant & SMS/Link Scanner (`POST /api/analyze-document`, `POST /api/analyze-sms`):** Uses Gemini Vision (with Groq Vision fallback) to inspect forged CBI/ED/Court images, plus a two-tier SMS & phishing-link scanner that flags shortened URLs, lookalike bank/KYC domains, `.apk` lures, and electricity/challan scams.
- **Breaks Psychological Isolation & Aids 1930 Reporting:** Pre-configured trusted family contact in `localStorage` powers an instant WhatsApp SOS button, **Send to Parents** WhatsApp share, calm **"what to say before hanging up"** shield script, and **1-tap Copy 1930 Police Report**.
- **False-Positive Guard:** Keeps legitimate bank EMI reminders, delivery confirmations, and calls saying *"do not share your OTP"* safely Green.
- **Graceful Degradation Everywhere:** Gemini → Groq failover → Offline Rules Engine → Browser Emergency Guard (`localSafetyFallback.js`).
- **Live Multi-Scam Demo Mode (Real Pipeline):** Spoken caller simulation streams **CBI Digital Arrest**, **Hinglish FedEx / Customs Parcel**, **Bank KYC / AnyDesk**, and a **Safe Bank Call** through the real `/api/analyze` backend.

---

## System Architecture

```mermaid
flowchart LR
    A["Caller on Speaker<br/>(Audio / Demo Script)"] --> B["React Frontend<br/>Web Speech API (en-IN)"]
    B -->|"POST /api/analyze"| C["FastAPI Backend"]
    B -.->|"If Backend Offline"| G["Browser Emergency Guard<br/>(localSafetyFallback.js)"]

    subgraph Detection["Two-Tier Detection Pipeline"]
        C --> D["Tier 1: Offline Rules Engine<br/>+ Trained Scam Lexicon (JSON)"]
        C --> E["Tier 2: Live LLM Classifier<br/>Gemini 2.5 Flash -> Groq Fallback"]
        E --> F["Verbatim Quote Verifier<br/>(Anti-Hallucination Filter)"]
        D --> H["Stage & Pressure Aggregator<br/>+ False-Positive Guard"]
        F --> H
    end

    H -->|"Verdict + Verified Quotes"| I["Panic-Proof UI"]
    G --> I
    I -->|"SAFE"| J["Green Calm Banner"]
    I -->|"CAUTION"| K["Amber Warning Banner"]
    I -->|"DANGER"| L["Full-Screen Red Stop Alert<br/>Voice Warning + WhatsApp + 1930"]
```

---

## Dataset Calibration & Empirical Benchmarks

To sharpen detection without heavy ML infrastructure, `backend/scripts/train_engine.py` fits a pure-Python, Laplace-smoothed unigram + bigram Naive Bayes log-odds lexicon (`backend/app/data/trained_lexicon.json`, 2,271 weighted features) on `scam-dialogue_train.csv` (1,280 multi-turn dialogues) and calibrates Tier 1 pattern coverage:

| Evaluation Set (Offline Tier 1 Only) | Samples | Accuracy / Recall | False-Positive Rate |
| --- | --- | --- | --- |
| `scam-dialogue_test.csv` (unseen dialogues) | 320 (160 scam, 160 safe) | **99.69%** (159 TP, 160 TN, 1 FN) | **0.0%** |
| `youtube_scam_conversations.csv` (real scam calls) | 20 scam transcripts | **80.0%** recall (16/20) | **0.0%** |

*(Live Tier 2 Gemini/Groq LLM inference upgrades detection further on paraphrased and contextual scams.)*

---

## Tech Stack

- **Frontend:** React 19, Vite 7, Tailwind CSS, Lucide Icons, Web Speech API (`SpeechRecognition` & `speechSynthesis`), `localStorage`
- **Backend:** Python 3.12, FastAPI, Uvicorn, Pydantic Settings, HTTPX
- **AI & Detection:** Google Gemini (`gemini-2.5-flash`), Groq (`llama-3.3-70b-versatile`), Custom 5-Stage Rules Engine + Pure-Python Trained Lexicon

---

## Setup Instructions

### 1. Configure Environment Variables
```powershell
Copy-Item .env.example .env
```
Open `.env` and add your `GEMINI_API_KEY` and/or `GROQ_API_KEY` (never commit `.env`—it is ignored by `.gitignore`).

### 2. Run the Backend (Terminal 1)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
Health check: open `http://localhost:8000/health`.

### 3. Run the Frontend (Terminal 2)
```powershell
cd frontend
npm install
npm run dev
```
Open **`http://localhost:5173`** in Google Chrome or Microsoft Edge for live microphone transcription.

### 4. Run Automated Tests
```powershell
backend\.venv\Scripts\python.exe -m unittest discover -s backend\tests -v
```

### 5. Deploy to Cloud (Google Cloud Run / Render / Vercel)
1. **1-Command Google Cloud Run (`Dockerfile`):**
   ```bash
   gcloud run deploy hold-on --source . --region asia-south1 --allow-unauthenticated
   ```
   *(Serves both the React frontend and FastAPI backend from one HTTPS `.run.app` origin.)*
2. **1-Click Render Blueprint (`render.yaml`):**
   - Push to GitHub and create a **New → Blueprint** on [Render](https://render.com) pointing to this repo.
   - Set `GEMINI_API_KEY`, `GROQ_API_KEY`, and `CORS_ORIGINS` (your `hold-on-web` HTTPS URL) on `hold-on-api`.
   - Set `VITE_API_BASE_URL` (your `hold-on-api` HTTPS URL) on `hold-on-web`.
3. **Alternative (Vercel Frontend + Docker/Render Backend):**
   - Deploy `frontend/` on Vercel (`frontend/vercel.json` includes security headers & SPA rewrites).
   - Deploy `backend/` using `backend/Dockerfile` or `backend/Procfile`.

---

## API Reference & Repository Structure

| Method & Path | Purpose |
| --- | --- |
| `GET /health` | Returns backend status, active AI provider, and Rules Tier readiness. |
| `POST /api/analyze` | Runs Tier 1 offline rules + calibrated lexicon and Tier 2 Gemini/Groq LLM stage detection. |
| `POST /api/analyze-document` | Runs multimodal Gemini Vision (with Groq Vision fallback) on uploaded warrant/court-order images. |
| `POST /api/analyze-sms` | Scans suspicious SMS/WhatsApp messages and embedded links for lookalike domains, `.apk` downloads, and phishing lures. |

```text
├── .github/workflows/ci.yml             # Automated backend unittest + frontend Vite build CI
├── .env.example                         # Safe environment variable template (no hardcoded secrets)
├── backend/
│   ├── requirements.txt
│   ├── scripts/train_engine.py          # Optional pure-Python lexicon calibrator (--dataset-dir)
│   ├── tests/test_detection.py          # Automated verification suite
│   └── app/
│       ├── main.py                      # FastAPI routes & CORS
│       ├── config.py                    # Env-var configuration loader
│       ├── schemas.py                   # Pydantic request/response contracts
│       ├── data/trained_lexicon.json    # Calibrated scam log-odds lexicon
│       └── services/
│           ├── rules_engine.py          # Tier 1: 5-stage rules + lexicon + false-positive guard
│           ├── ai_detector.py           # Tier 2: Gemini + Groq classifier & quote verifier
│           ├── document_scanner.py      # Multimodal WhatsApp warrant/court-order scanner
│           └── analyzer.py              # Two-tier verdict & pressure-score aggregator
└── frontend/
    └── src/
        ├── App.jsx                      # Panic-proof 1-tap UI & live orchestration
        ├── hooks/useSpeechListener.js   # Continuous Web Speech API (en-IN/hi-IN/mr-IN/ta-IN)
        ├── services/                    # API client + browser offline emergency fallback
        ├── data/                        # Multilingual copy + realistic demo scenarios
        └── components/                  # StatusBanner, StageTracker, EvidenceCard, WarrantCheckCard, TrustedContactCard, DemoBar
```

---

## Constraint Compliance

| Requirement / Constraint | Implementation in Hold On |
| --- | --- |
| **Acts during the call** | Real-time debounced analysis (`350ms`) on live Web Speech transcript in `App.jsx` & `useSpeechListener.js`. |
| **Judges the script, not voice** | Transcript-based 5-stage analysis defeats AI-cloned voices and deepfake video calls. |
| **Two-tier detection (offline + AI)** | Tier 1 offline `rules_engine.py` + `trained_lexicon.json`; Tier 2 `ai_detector.py` (Gemini → Groq). |
| **Tracks 5 fixed scam stages** | `authority`, `fear`, `isolation`, `documents`, `payment` tracked in `rules_engine.py` & `StageTracker.jsx`. |
| **Extra weight for Isolation + Payment** | `compute_pressure_and_verdict()` adds `+25` synergy score and forces `danger` verdict. |
| **Never invents evidence** | `_verify_quotes()` in `ai_detector.py` drops any phrase not found verbatim in the transcript. |
| **Panic-proof Red alert + 1930 + WhatsApp** | Full-screen `alertdialog` in `StatusBanner.jsx` with `tel:1930` and pre-filled `wa.me` family SOS. |
| **False-positive guard** | `GENUINE_CALL_PATTERNS` + LLM `is_genuine_call` flag keep normal reminders Green. |
| **No DB / no auth / no paid infra** | Stateless FastAPI + `localStorage` contact + free-tier APIs & browser Web Speech API. |
| **Zero hardcoded secrets** | All keys loaded via `pydantic-settings` from `.env`; `.env` excluded in `.gitignore`. |
| **Defense-in-depth app security** | Per-IP rate limiting (`429`), payload caps (`413`), strict CORS, security headers (`CSP`, `X-Frame-Options: DENY`, `nosniff`, `no-store`), image magic-byte validation, and `<untrusted_call_transcript>` prompt-injection isolation. |

---

## Limitations, Roadmap & Real-World Impact

- **Current Limitation (Honest Framing):** Mobile operating systems restrict third-party apps from tapping raw cellular call audio directly, so the current prototype listens via device microphone with the call on speakerphone.
- **Next Steps:**
  1. OS-level Accessibility / Call-Screening API or telecom/OEM partnership for direct audio stream access.
  2. Multilingual support across Hindi, Marathi, Tamil, Telugu, Bengali, and Kannada (Web Speech + regional prompts).
  3. Opt-in family guardian alerts for elderly parents who consent to remote protection.
- **Impact:** Interrupts extortion at the exact moment of psychological coercion—protecting elderly parents, students, and first-time smartphone users before a single rupee is transferred.
