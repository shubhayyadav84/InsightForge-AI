# InsightForge AI

**InsightForge AI** is an AI-powered Customer Feedback Intelligence & Agentic Product Strategy platform. It ingests raw customer feedback (`CSV`, `JSON`, `TXT`, `PDF`) and product documentation, performs aspect-based sentiment analysis and semantic clustering, enables grounded RAG Q&A with evidence citations, generates prioritized user stories via a 4-agent planning workflow, and exports executive PDF strategy reports.

---

## 🌐 Live Deployments

| Service | Platform | Live URL |
|---|---|---|
| **Frontend Application** | Vercel | https://insight-forge-ai-six.vercel.app/ |
| **Backend & AI API** | Render | https://insightforge-ai-5h9b.onrender.com/ |
| **Backend Health Check** | Render | https://insightforge-ai-5h9b.onrender.com/api/health |

> [!NOTE]
> **First-Time Startup Instructions (Render Free Tier)**
>
> The FastAPI backend (including AI analysis, RAG, and multi-agent planning services) is hosted on Render's free tier. Due to Render's inactivity policy, the service automatically goes to sleep after 15 minutes of inactivity and takes approximately **50 seconds to wake up and initialize**.
>
> The frontend automatically pings `/api/health` in the background on startup without blocking the UI. If you prefer to wake the backend manually before signing in:
> 1. Open **Backend Health Check**: https://insightforge-ai-5h9b.onrender.com/api/health
> 2. Wait until it returns `"status": "ok"`.
> 3. Use **InsightForge AI**: https://insight-forge-ai-six.vercel.app/

---

## ✨ Key Features

- **Feedback Hub & Sentiment Engine:** Upload `CSV`, `JSON`, `TXT`, or `PDF` files (up to 25MB) or paste feedback directly for sentiment scoring, aspect extraction, and semantic clustering.
- **4-Agent Product Planner:** Multi-agent pipeline (*Feedback Analyst → Product Researcher → Prioritizer → Requirements Writer*) that drafts prioritized features, user stories, and acceptance criteria with Human-in-the-Loop approval.
- **RAG Knowledge Assistant:** Upload product documentation (`PDF`, `MD`, `TXT`) and query your knowledge base with grounded inline citations (`[FB-X]`, `[DOC-X]`) and evaluation metrics.
- **Executive Strategy Reports & History:** Review archived batches, workspace analytics, light/dark themes, and download structured executive PDF reports.
- **Security Hardening:** Server-side Firebase ID token verification, strict per-user resource ownership isolation, MIME + magic-byte upload validation, Jira SSRF protection, prompt-injection delimiters, and route-tiered rate limiting.

---

## 🛠️ Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | Next.js `16.5.0`, React `19.3.1`, TypeScript, Tailwind CSS `4`, Recharts, Lucide Icons, jsPDF |
| **Backend** | FastAPI, Python `3.12`, Uvicorn, Pydantic v2, `pypdf`, `httpx` |
| **AI & RAG** | Google Gemini (`google-genai`), OpenAI fallback, Qdrant / NeonDB Vector Similarity |
| **Database** | NeonDB (PostgreSQL via `asyncpg`) |
| **Authentication** | Firebase Auth (Email/Password + Google Sign-In) with server-side `google-auth` verification |
| **Hosting** | Vercel (Frontend) & Render (Backend) |

---

## 🚀 Local Setup

### 1. Clone the Repository

```bash
git clone https://github.com/shubhayyadav84/InsightForge-AI.git
cd InsightForge-AI
```

### 2. Backend Setup (`backend/`)

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate

pip install -r requirements.txt
```

Create `backend/.env` (see `backend/.env.example`):

```env
DATABASE_URL=<your-neondb-postgres-url>
GEMINI_API_KEY=<your-gemini-api-key>
GEMINI_MODEL=gemini-3.8-flash
OPENAI_API_KEY=<your-openai-api-key>
OPENAI_MODEL=gpt-4o-mini
FIREBASE_PROJECT_ID=insightforge-ai-a0ca3
FRONTEND_URL=http://localhost:3000
ENV=development
```

Start the FastAPI server:

```bash
uvicorn app.main:app --reload --port 8000
```

### 3. Frontend Setup (`frontend/`)

```bash
cd frontend
npm install
```

Create `frontend/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_FIREBASE_API_KEY=<your-firebase-api-key>
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=<your-firebase-auth-domain>
NEXT_PUBLIC_FIREBASE_PROJECT_ID=<your-firebase-project-id>
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=<your-firebase-storage-bucket>
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=<your-messaging-sender-id>
NEXT_PUBLIC_FIREBASE_APP_ID=<your-firebase-app-id>
NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=<your-measurement-id>
```

Start the Next.js development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.
