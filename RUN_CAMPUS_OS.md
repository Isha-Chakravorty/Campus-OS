# SRM CAMPUS OS — RUN GUIDE & LAUNCHER DOCUMENTATION

SRM Campus OS includes a one-click Windows launcher that starts both the backend API server and the frontend Vite application in dedicated console windows and opens the app in your default browser.

---

## 1. Quick Start (One-Click)

### To Start the Application:
Simply **double-click** the file in Windows Explorer:
```
START_CAMPUS_OS.bat
```
*(Located directly at the project root)*

The launcher will automatically:
1. Validate that Node.js (v18+) and npm are available in your system `PATH`.
2. Verify project folders, package dependencies (`node_modules`), and `.env` configuration files.
3. Launch the **Backend API Server** in a dedicated window titled `SRM Campus OS - Backend`.
4. Launch the **Frontend Vite Server** in a dedicated window titled `SRM Campus OS - Frontend`.
5. Wait for both servers to report operational readiness.
6. Open the application in your default browser at `http://localhost:5173`.

---

## 2. To Stop the Application

### Method A (One-Click Shutdown):
Double-click:
```
STOP_CAMPUS_OS.bat
```
This safely shuts down only the processes running on ports `5000` and `5173` and closes the dedicated SRM Campus OS console windows without affecting any other running applications.

### Method B (Manual):
Close the two opened command prompt windows:
- `SRM Campus OS - Backend`
- `SRM Campus OS - Frontend`
*(Or press `Ctrl + C` inside each window).*

---

## 3. URLs & Service Endpoints

| Service | Local URL | Description | Health Endpoint |
|---|---|---|---|
| **Frontend** | `http://localhost:5173` | React 19 + Vite Single Page Application | `http://localhost:5173` |
| **Backend API** | `http://localhost:5000` | Express REST API & AI Copilot Grounding Engine | `http://localhost:5000/api/health` |

---

## 4. Default Demo Credentials

You can sign in immediately using any of the pre-configured accounts:

| Role | Email | Password | Access Scope |
|---|---|---|---|
| **Admin** | `admin@uni.com` | `password123` | Full Governance, Approvals, Conflicts, Timetable, Simulation, Audit |
| **Faculty** | `sharma@uni.com` | `password123` | Faculty Dashboard, Timetable, Space Reservation |
| **Student** | `cse3a1@uni.com` | `password123` | Student Dashboard, Schedule, Space Booking, AI Copilot |

---

## 5. Prerequisites

- **Operating System**: Windows 10 or Windows 11 (64-bit)
- **Node.js**: Version 18.0.0 or higher (v20+ recommended)
  - Verify with: `node -v`
  - Download from: [https://nodejs.org/](https://nodejs.org/)
- **NPM**: Version 9.0.0 or higher
  - Verify with: `npm -v`
- **Web Browser**: Google Chrome, Microsoft Edge, or Mozilla Firefox

---

## 6. Environment Configuration

The application comes pre-configured with default development settings:

### Backend (`backend/.env`):
```env
PORT=5000
NODE_ENV=development
JWT_SECRET=srm_campus_os_production_hardened_secret_key_2026
CORS_ORIGIN=http://localhost:5173,http://localhost:3000
USE_MOCK_DB=true
AI_PROVIDER=deterministic
AI_MODEL=srm-grounded-engine-v1
AI_RATE_LIMIT_PER_MINUTE=60
```

### Frontend (`frontend/.env`):
```env
VITE_API_URL=http://localhost:5000
```

*(If `.env` files are missing, `START_CAMPUS_OS.bat` automatically creates them from `.env.example`).*

---

## 7. Troubleshooting Common Startup Issues

- **Port 5000 or 5173 already occupied**:
  Run `STOP_CAMPUS_OS.bat` to clear previous orphaned sessions before re-launching.
- **Dependencies Missing (`node_modules`)**:
  If prompted that dependencies are missing, run:
  ```powershell
  cd backend && npm install
  cd ../frontend && npm install
  ```
- **Execution Policy / Admin Rights**:
  Standard user permissions are sufficient; administrator elevation is not required to run `.bat` launchers.
