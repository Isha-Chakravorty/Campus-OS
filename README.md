# Campus OS — Intelligent Campus Operations & Timetabling Platform

**Campus OS (SRM Campus OS)** is a full-stack smart campus operations platform that unifies **constraint-based academic timetabling**, **campus space discovery & booking**, **approval governance**, **conflict resolution & multi-criteria optimization**, a **grounded AI Campus Copilot**, **what-if scenario simulation**, and **analytics with audit logging**.

Modeled on the **SRM Institute of Science and Technology, Kattankulathur (`SRMIST-KTR`)** campus dataset, it supports both **PostgreSQL (via Prisma 5)** and a **zero-dependency synchronized in-memory mock store** for instant local evaluation and testing.

---

## Key Features

- **Constraint-Based Timetabling Engine** — Generates conflict-free weekly schedules inside atomic transactions. Enforces hard constraints (no batch/faculty/room double-booking, faculty availability windows, room-type matching, weekly load caps, consecutive lab slots) and optimizes soft constraints (day spread, room consistency).
- **Campus Topology & Space Discovery** — Browse buildings, floors, venues, and equipment (`CampusExplorer` & `SpacesExplorer`) with capacity, facility, and verification provenance tags.
- **Space Booking & Approval Governance** — Submit booking requests, check live slot availability, cancel bookings, and process admin approvals/rejections (`MyBookings`, `AdminApprovals`).
- **Intelligence & Optimization Engine** — Multi-criteria venue recommendations with explainable factor scoring, automated conflict detection with ranked alternative substitutions, and campus-wide utilization insights.
- **Grounded AI Campus Copilot** — Natural-language campus assistant (`AICopilot`) built on a provider-neutral architecture (`deterministic` grounded engine by default; optional `openai`, `gemini`, or `anthropic` keys). Includes prompt-injection sanitization, 7 schema-validated tools, role-based access enforcement, session memory with TTL, and endpoint rate limiting.
- **What-If Simulation Lab** — Admin-only, zero-mutation in-memory simulation engine (`SimulationLab`) for testing venue outages, demand spikes, and scheduling changes before applying them.
- **Analytics & Audit Trail** — Utilization dashboards, conflict center, live system health/status panel, and administrative audit log viewer (`AnalyticsDashboard`, `ConflictCenter`, `AuditTrail`).
- **Role-Based Access Control** — Separate dashboards and protected routes for `ADMIN`, `FACULTY`, and `STUDENT` roles using JWT authentication and `bcrypt` password hashing.
- **One-Click Windows Launchers** — Includes `START_CAMPUS_OS.bat` and `STOP_CAMPUS_OS.bat` for starting/stopping both backend and frontend servers.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | React 19, React Router v7, Vite 7, `jwt-decode` |
| **Backend** | Node.js, Express 5 |
| **ORM & Data** | Prisma 5 (PostgreSQL ≥ 14) + In-Memory Synchronized Mock Store fallback |
| **Auth & Security** | JWT (`jsonwebtoken`), `bcrypt`, CORS origin allowlist, JSON body limit (`1mb`), per-endpoint rate limiting, prompt-injection guard |
| **AI & Intelligence** | Provider-neutral tool-calling pipeline (`deterministic`, `openai`, `gemini`, `anthropic`) |

---

## Seeded Dataset Overview

Out of the box, the SRM Campus OS dataset includes:

| Entity | Count |
|--------|-------|
| Campus | 1 (`SRMIST-KTR`) |
| Buildings | 9 |
| Floors | 16 |
| Venues / Spaces | 16 |
| Equipment Assets | 7 |
| Departments | 2 (`CSE`, `ECE`) |
| Batches | 5 |
| Courses | 13 |
| Faculty | 6 |
| Academic Rooms | 5 |
| Demo Users | 12 |

---

## Demo Credentials

The seeded database and the built-in in-memory mock store provision the following accounts.

**Password for all seeded accounts: `password123`**

| Role | Email | Notes |
|------|-------|-------|
| Admin | `admin@uni.com` | Full governance — resources, timetables, approvals, conflicts, analytics, simulation, audit trail |
| Faculty | `sharma@uni.com` | Dr. Sharma — teaching schedule, spaces, bookings, AI Copilot |
| Faculty | `mehta@uni.com` | Dr. Mehta — teaching schedule, spaces, bookings, AI Copilot |
| Faculty | `rao@uni.com` | Dr. Rao |
| Faculty | `singh@uni.com` | Dr. Singh |
| Faculty | `verma@uni.com` | Dr. Verma |
| Faculty | `iyer@uni.com` | Dr. Iyer |
| Student | `cse3a1@uni.com` | CSE Semester 3 batch |
| Student | `cse3a2@uni.com` | CSE Semester 3 batch |
| Student | `cse5a1@uni.com` | CSE Semester 5 batch |
| Student | `ece3a1@uni.com` | ECE Semester 3 batch |
| Student | `ece7a1@uni.com` | ECE Semester 7 batch |

> **Note:** For full PostgreSQL seeding, run `npx prisma db seed` inside `backend/`. In mock mode, these accounts are initialized automatically on startup.

---

## Project Structure

```text
├── START_CAMPUS_OS.bat               # One-click Windows launcher (backend + frontend)
├── STOP_CAMPUS_OS.bat                # One-click Windows shutdown script
├── RUN_CAMPUS_OS.md                  # Detailed launcher & troubleshooting guide
├── backend/
│   ├── index.js                      # Express app entry point, CORS, rate limiting, routes
│   ├── prismaClient.js               # Dual-mode wrapper (PostgreSQL or in-memory mock store)
│   ├── mockDatabase.js               # Synchronized in-memory dataset & state store
│   ├── middlewares/
│   │   ├── auth.middleware.js        # JWT authentication & admin authorization
│   │   ├── errorHandler.middleware.js# Global error handler
│   │   └── rateLimiter.middleware.js # Request rate limiting (AI Copilot protection)
│   ├── prisma/
│   │   ├── schema.prisma             # 19 Prisma models (Campus, Space, Booking, Timetable, AuditLog, etc.)
│   │   └── migrations/               # SQL migration history
│   ├── routes/
│   │   ├── health.routes.js          # GET /api/health
│   │   ├── demo.routes.js            # System status, demo scenarios, admin demo reset
│   │   ├── auth.routes.js            # POST /api/login
│   │   ├── user.routes.js            # POST /api/users, GET /api/me
│   │   ├── admin.routes.js           # Admin CRUD (faculty, courses, rooms)
│   │   ├── department.routes.js      # Departments
│   │   ├── course.routes.js          # Courses
│   │   ├── faculty.routes.js         # Faculty teaching schedule
│   │   ├── batch.routes.js           # Batches
│   │   ├── room.routes.js            # Rooms
│   │   ├── space.routes.js           # Space catalog & live availability checks
│   │   ├── booking.routes.js         # Booking requests, bookings & cancellations
│   │   ├── approval.routes.js        # Admin approval/rejection workflow
│   │   ├── analytics.routes.js       # Conflicts, resource utilization & audit logs
│   │   ├── intelligence.routes.js    # Recommendations, conflict resolution, AI Copilot, simulation
│   │   ├── generate.routes.js        # Constraint-based timetable generation engine
│   │   ├── timetable.routes.js       # Timeslots & batch timetable reset
│   │   └── timetable.view.routes.js  # Batch timetable view
│   ├── services/
│   │   ├── ai/
│   │   │   ├── llmService.js         # Grounded AI orchestration, memory & injection guard
│   │   │   └── toolRegistry.js       # 7 validated campus tools with role checks
│   │   ├── intelligence/
│   │   │   ├── allocationOptimizationService.js
│   │   │   ├── campusQueryService.js
│   │   │   ├── conflictResolutionService.js
│   │   │   ├── resourceRecommendationService.js
│   │   │   ├── simulationService.js
│   │   │   └── utilizationInsightService.js
│   │   ├── auditService.js           # Audit trail recording
│   │   ├── observability.js          # Structured event logging
│   │   └── spaceAvailabilityService.js
│   └── seed/
│       ├── masterSeed.js             # Master Prisma seed script
│       ├── data/                     # Academic datasets (departments, courses, faculty, batches, users, etc.)
│       └── srm/                      # SRM KTR campus, buildings, floors, venues, equipment, demo ops
└── frontend/
    └── src/
        ├── App.jsx                   # Role-aware routes & protected route guards
        ├── main.jsx
        ├── index.css
        ├── components/
        │   ├── AppShell.jsx          # Shared application shell & navigation layout
        │   ├── navbar.jsx
        │   ├── ProtectedRoute.jsx
        │   ├── TimetableGrid.jsx
        │   ├── common/UIComponents.jsx
        │   └── admin/                # CourseForm, FacultyForm, RoomForm, TimetablePage
        └── pages/
            ├── login.jsx
            ├── SpacesExplorer.jsx
            ├── CampusExplorer.jsx
            ├── MyBookings.jsx
            ├── AdminApprovals.jsx
            ├── AICopilot.jsx
            ├── SimulationLab.jsx
            ├── admin/                # Dashboard, timetable, ConflictCenter, AnalyticsDashboard, AuditTrail
            ├── faculty/              # FacultyDashboard, timetable
            └── student/              # StudentDashboard, timetable
```

---

## Local Setup

### Prerequisites

- **Node.js** ≥ 18 (v20+ recommended)
- **npm** ≥ 9
- **PostgreSQL** ≥ 14 *(optional — if `DATABASE_URL` is unset or `USE_MOCK_DB=true`, the backend runs automatically with the in-memory mock store)*

### Option 1: One-Click Launcher (Windows)

Double-click `START_CAMPUS_OS.bat` at the project root. It checks prerequisites, initializes `.env` files from `.env.example` if missing, starts the backend (`http://localhost:5000`) and frontend (`http://localhost:5173`), and opens the app in your browser.

To stop both servers cleanly, double-click `STOP_CAMPUS_OS.bat`.

### Option 2: Manual Setup

#### 1. Backend

```bash
cd backend
npm install
cp .env.example .env
# Edit backend/.env as needed:
# - Leave USE_MOCK_DB=true (or omit DATABASE_URL) for zero-DB demo mode
# - Or set DATABASE_URL for PostgreSQL and run migrations + seed:
npx prisma migrate deploy
npx prisma db seed

npm run dev       # http://localhost:5000
```

#### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env
# Ensure VITE_API_URL=http://localhost:5000

npm run dev       # http://localhost:5173
```

---

## Environment Variables

### `backend/.env`

```env
PORT=5000
NODE_ENV=development
DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/srm_campus_os?schema=public"
JWT_SECRET=replace_with_a_long_cryptographically_secure_random_string
CORS_ORIGIN=http://localhost:5173,http://localhost:3000

# Optional: set USE_MOCK_DB=true to force the in-memory mock store
USE_MOCK_DB=true

# AI Campus Copilot (deterministic requires no API key)
AI_PROVIDER=deterministic
AI_PROVIDER_KEY=replace_with_ai_provider_key
AI_MODEL=srm-grounded-engine-v1
AI_RATE_LIMIT_PER_MINUTE=60
```

### `frontend/.env`

```env
VITE_API_URL=http://localhost:5000
```

> **Security:** Never commit `.env` files or real API keys. `.gitignore` excludes all `.env` files while keeping `.env.example` templates.

---

## AI Campus Copilot Tools

The Copilot (`POST /api/intelligence/query`) uses a strictly validated tool pipeline — the model never queries the database directly:

1. `find_resources` — Search and rank available spaces by capacity, building, type, and facilities
2. `check_availability` — Check live slot availability for a space without collision
3. `recommend_resource` — Multi-criteria optimization scoring for venue selection
4. `explain_conflict` — Diagnose booking/timetable collisions and suggest substitutes
5. `get_utilization_insights` — Retrieve campus-wide utilization and balancing metrics
6. `get_booking_status` — Inspect booking and approval request status
7. `run_simulation` — Run zero-mutation what-if simulations *(Admin only)*

---

## API Reference

### System & Auth

| Method | Route | Access | Description |
|--------|-------|--------|-------------|
| GET | `/api/health` | Public | Basic server health check |
| GET | `/api/system/status` | Public | Live status of backend, DB driver, AI provider, intelligence & simulation engines |
| GET | `/api/demo/scenarios` | Public | Pre-configured demo presentation scenarios |
| POST | `/api/demo/reset` | Admin | Reset transient demo state |
| POST | `/api/login` | Public | Authenticate with email + password, returns JWT |
| GET | `/api/me` | Auth | Authenticated user profile (password excluded) |
| POST | `/api/users` | Admin | Create a user account |

### Spaces, Bookings & Approvals

| Method | Route | Access | Description |
|--------|-------|--------|-------------|
| GET | `/api/spaces` | Public | List campus spaces with metadata & filters |
| GET | `/api/spaces/:id` | Public | Get details for a specific space |
| POST | `/api/spaces/:id/check-availability` | Auth | Check slot availability for a space |
| POST | `/api/bookings/request` | Auth | Submit a new booking request |
| GET | `/api/bookings/request` | Auth | List booking requests |
| GET | `/api/bookings/request/:id` | Auth | View a specific booking request |
| GET | `/api/bookings` | Auth | List confirmed bookings |
| GET | `/api/bookings/:id` | Auth | View a specific booking |
| POST | `/api/bookings/:id/cancel` | Auth | Cancel a booking |
| GET | `/api/approvals` | Admin | List pending/processed approval requests |
| POST | `/api/approvals/:requestId/approve` | Admin | Approve a booking request |
| POST | `/api/approvals/:requestId/reject` | Admin | Reject a booking request |

### Intelligence, Copilot, Simulation & Analytics

| Method | Route | Access | Description |
|--------|-------|--------|-------------|
| POST | `/api/intelligence/recommend` | Auth | Multi-criteria venue recommendation & ranking |
| POST | `/api/intelligence/resolve-conflict` | Auth | Collision detection & ranked alternative venues |
| GET | `/api/intelligence/insights` | Auth | Campus utilization & redistribution insights |
| POST | `/api/intelligence/query` | Auth | AI Campus Copilot query (rate-limited) |
| GET | `/api/intelligence/recommendation/:spaceId` | Auth | Explainable scoring breakdown for a space |
| POST | `/api/simulation/run` | Admin | Run zero-mutation what-if simulation |
| GET | `/api/conflicts` | Auth | Active scheduling and booking conflicts |
| GET | `/api/resources/utilization` | Auth | Resource utilization breakdown |
| GET | `/api/audit` | Admin | Administrative audit logs |

### Academic Resources & Timetabling

| Method | Route | Access | Description |
|--------|-------|--------|-------------|
| GET / POST | `/api/admin/faculty`, `/api/admin/course`, `/api/admin/room` | Admin | Manage academic resources |
| GET / POST | `/api/departments`, `/api/courses`, `/api/batches`, `/api/rooms` | Auth / Admin | Reference data & CRUD |
| GET | `/api/timetable/timeslots` | Auth | List all time slots |
| POST | `/api/generate/batch/:batchId` | Admin | Generate conflict-free timetable for a batch |
| DELETE | `/api/timetable/batch/:batchId` | Admin | Reset all timetable entries for a batch |
| GET | `/api/timetable/batch/:batchId` | Auth | View batch timetable grouped by day |
| GET | `/api/timetable/faculty` | Auth | View faculty teaching schedule |

---

## Verification & Audit Scripts

The repository includes standalone backend verification scripts under `backend/`:

- `node backend/validateSRMData.js` — Validates seeded SRM campus dataset integrity
- `node backend/testWorkflows.js` — Tests core booking, approval & conflict workflows
- `node backend/testIntelligence.js` — Verifies recommendation, conflict resolution, AI Copilot & simulation services
- `node backend/testProductionHardening.js` — Verifies security, rate limiting, error handling & injection guards
- `node backend/testEndToEndDemo.js` — Runs end-to-end demo scenario checks

Frontend production build check:

```bash
cd frontend
npm run build
```

---

## Deployment

### Backend (Render / Railway)

- **Root directory:** `backend`
- **Build command:** `npm install && npx prisma migrate deploy`
- **Start command:** `npm start`

> `prisma generate` runs automatically via the `postinstall` script.

### Frontend (Vercel / Netlify)

- **Root directory:** `frontend`
- **Build command:** `npm run build`
- **Output directory:** `dist`
- **Environment variable:** `VITE_API_URL=https://your-backend-url`

---

## Documentation Index

Additional engineering and audit reports (kept for reference in [`reports/`](reports/)) include:

- [`RUN_CAMPUS_OS.md`](RUN_CAMPUS_OS.md) — Windows launcher guide
- [`reports/SRM_KTR_DATA_RESEARCH.md`](reports/SRM_KTR_DATA_RESEARCH.md) — Campus dataset research & provenance
- [`reports/PHASE_2_CORE_WORKFLOW_REPORT.md`](reports/PHASE_2_CORE_WORKFLOW_REPORT.md) — Booking, approval & conflict workflows
- [`reports/PHASE_3_FRONTEND_TRANSFORMATION_REPORT.md`](reports/PHASE_3_FRONTEND_TRANSFORMATION_REPORT.md) — UI/UX transformation
- [`reports/PHASE_4_INTELLIGENCE_ENGINE_REPORT.md`](reports/PHASE_4_INTELLIGENCE_ENGINE_REPORT.md) — Optimization, Copilot & simulation engine
- [`reports/PHASE_5_PRODUCTION_HARDENING_REPORT.md`](reports/PHASE_5_PRODUCTION_HARDENING_REPORT.md) — Security, observability & hardening

---

## License

MIT — see [`LICENSE`](LICENSE). Portions of the initial timetabling foundation are derived from [`Rishikach11/Smart-Campus-Timetabling-Resource-Allocation`](https://github.com/Rishikach11/Smart-Campus-Timetabling-Resource-Allocation) under the MIT License; subsequent Campus OS extensions are copyright © 2026 Isha Chakravorty.
