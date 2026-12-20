# SRM CAMPUS OS — QA BASELINE RECORD

**Audit Run Date & Time:** 2026-09-29T17:13:40+05:30  
**Branch:** `main`  
**Latest Git Commit:** `76e2521 docs: add live demo links and deployment details`  
**Host Environment:** Windows (x64) • Node.js `v24.11.1` • npm `11.6.2`  

---

## 1. Stack Specifications & Versions

| Layer | Framework / Library | Configured Version | Entrypoint / Config |
| :--- | :--- | :--- | :--- |
| **Frontend** | React + Vite | React `19.2.0`, Vite `7.3.2`, React Router `7.11.0` | `frontend/src/main.jsx` |
| **Backend** | Node.js + Express | Express `5.2.1` | `backend/index.js` |
| **ORM / Data Access**| Prisma Client + High-Perf Sync Store | `@prisma/client 5.22.0` | `backend/prismaClient.js` |
| **Database Mode** | Synchronized In-Memory MockStore Bridge (`USE_MOCK_DB=true`) | 16 Official Venues, 9 Buildings, 16 Floors | `backend/mockDatabase.js` |
| **AI Provider** | SRM Deterministic Grounded Engine (`AI_PROVIDER=deterministic`) | Zero-Hallucination Grounded Engine | `backend/services/ai/llmService.js` |

---

## 2. Environment Variables Baseline

### Backend (`backend/.env`)
- `PORT=5000`
- `NODE_ENV=development`
- `JWT_SECRET=[CONFIGURED]`
- `CORS_ORIGIN=http://localhost:5173,http://localhost:3000`
- `USE_MOCK_DB=true`
- `AI_PROVIDER=deterministic`
- `AI_MODEL=srm-grounded-engine-v1`
- `AI_RATE_LIMIT_PER_MINUTE=60`

### Frontend (`frontend/.env` / defaults)
- `VITE_API_URL` defaults to `http://localhost:5000`

---

## 3. Code Freeze Declaration

In compliance with QA Audit instructions:
- **Visual Styles & Layouts Frozen:** The current blue/neon UI, CSS tokens, and component structures are strictly locked.
- **No Feature Additions:** Code changes during this audit are restricted to zero. Any operational defects will be catalogued in the Defect Register rather than repaired silently.
