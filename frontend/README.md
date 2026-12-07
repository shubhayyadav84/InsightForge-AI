# InsightForge AI — Frontend

Next.js (`16.5.0`) + React (`19.3.1`) web application for **InsightForge AI**.

## 🌐 Live Deployments

| Service | Platform | Live URL |
|---|---|---|
| **Frontend Application** | Vercel | https://insight-forge-ai-six.vercel.app/ |
| **Backend & AI API** | Render | https://insightforge-ai-5h9b.onrender.com/ |
| **Backend Health Check** | Render | https://insightforge-ai-5h9b.onrender.com/api/health |

> [!NOTE]
> See the root [README.md](../README.md) for full architecture, tech stack, and backend setup instructions.

## 🛠️ Tech Stack

- **Framework:** Next.js `16.5.0` (App Router, Turbopack), React `19.3.1`, TypeScript `5`
- **Styling & UI:** Tailwind CSS `4`, Lucide Icons, Recharts
- **Auth & Exports:** Firebase Auth (`firebase`), `jsPDF`, `jspdf-autotable`

## 🚀 Running Locally

```bash
# 1. Start Backend (from c:\InsightForge AI\backend)
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000

# 2. Start Frontend (from c:\InsightForge AI\frontend)
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.
