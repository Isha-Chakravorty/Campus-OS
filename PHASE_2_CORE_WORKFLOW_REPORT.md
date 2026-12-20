# PHASE 2 — SRM CAMPUS OS CORE WORKFLOWS REPORT

**Project:** SRM Campus OS  
**Target:** SRM Institute of Science and Technology, Kattankulathur (SRMIST KTR)  
**Status:** Core RESTful APIs, Conflict Engine, Equipment Allocation, Approval Workflows, Utilization Analytics, and Minimal Functional Frontend Integration Complete  

---

## A. Implemented Workflows

We implemented the complete institutional resource lifecycle:
```text
USER / FACULTY / ADMIN
       ↓
DISCOVER RESOURCE (Filtered by Building, Floor, Type, Capacity, Facilities)
       ↓
CHECK AVAILABILITY (Unified validation of time, capacity, timetable & ad-hoc conflicts)
       ↓
CREATE REQUEST (`POST /api/bookings/request` — PENDING state + equipment requests)
       ↓
CONFLICT VALIDATION (Automated detection + ranked alternative recommendations)
       ↓
APPROVAL / REJECTION (`POST /api/approvals/:id/approve` or `reject` — Admin transaction)
       ↓
ALLOCATION (Atomic creation of confirmed `Booking` + `EquipmentAllocation` locks)
       ↓
STATUS TRACKING (`GET /api/bookings` & `GET /api/bookings/request`)
       ↓
CANCELLATION / RELEASE (`POST /api/bookings/:id/cancel` — Releases slot & equipment)
```

---

## B. New API Endpoints

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/spaces` | Public / Auth | Browse verified SRM spaces with filters (`building`, `type`, `capacity`, `facility`, `isLab`). |
| `GET` | `/api/spaces/:id` | Public / Auth | Fetch space metadata, equipment inventory, building, and confirmed booking counts. |
| `POST`| `/api/spaces/:id/check-availability` | Authenticated | Test speculative time window; returns conflict reason or ranked alternatives. |
| `POST`| `/api/bookings/request` | Authenticated | Create a booking request with optional required equipment list. |
| `GET` | `/api/bookings/request` | Authenticated | List booking requests (Admins see all; students/faculty see own requests). |
| `GET` | `/api/bookings/request/:id` | Authenticated | Inspect specific request details with reviewer remarks. |
| `GET` | `/api/approvals` | Admin Only | Administrative review queue for pending resource requests. |
| `POST`| `/api/approvals/:requestId/approve` | Admin Only | Atomically approves request, records audit, and creates confirmed `Booking`. |
| `POST`| `/api/approvals/:requestId/reject` | Admin Only | Rejects request with administrative remarks and records audit trail. |
| `GET` | `/api/bookings` | Authenticated | List confirmed reservations (filtered by date, space, or user). |
| `GET` | `/api/bookings/:id` | Authenticated | Fetch confirmed booking details and equipment allocations. |
| `POST`| `/api/bookings/:id/cancel` | Owner / Admin | Cancels booking and releases resource/equipment slots for other bookings. |
| `GET` | `/api/conflicts` | Authenticated | Conflict center explaining overlapping booking pairs and severity. |
| `GET` | `/api/resources/utilization` | Authenticated | Real utilization metrics across buildings, spaces, and operational windows. |

---

## C. Booking State Machine

```text
       [ User Submits Request ]
                 ↓
             [ PENDING ]
            /           \
  (Admin Approves)   (Admin Rejects)
          ↓                   ↓
     [ APPROVED ]        [ REJECTED ]
          ↓
  [ CONFIRMED BOOKING ]
          ↓
  (User / Admin Cancels)
          ↓
     [ CANCELLED ]
```

* **Transaction Isolation:** Approvals execute inside a transactional boundary (`prisma.$transaction`). Re-checking availability immediately prior to committing prevents race conditions.
* **Duplicate Protection:** Requests not in `PENDING` status cannot be re-approved or double-booked.

---

## D. Conflict Engine

The conflict service ([backend/services/spaceAvailabilityService.js](file:///c:/Users/sanya/OneDrive/Desktop/Campus%20OS/backend/services/spaceAvailabilityService.js)) enforces hard constraints:
1. **Time Range Normalization:** Validates `startTime < endTime` with minute-precision normalization from midnight (`0` to `1439`).
2. **Ad-hoc Overlap Formula:**
   $$\text{Existing.start} < \text{Requested.end} \quad \text{AND} \quad \text{Existing.end} > \text{Requested.start}$$
3. **Cross-System Timetable Integration:** Maps the target space to the academic `Room` model. If a batch lecture or lab exists on that day of the week (`MON`–`FRI`) during that time window, the ad-hoc request is blocked with `TIMETABLE_CONFLICT`.
4. **Capacity & Facility Match:** Verifies `space.capacity >= expectedAttendees` and checks for requested verified facilities (e.g. `PROJECTOR`, `STAGE`, `CENTRAL AC`).

---

## E. Equipment Allocation

* Fixed and mobile equipment (microphones, audio systems, smart podiums, RFID stations) are tracked concurrently.
* **Demand Check:**
  $$\text{Allocated Quantity} = \sum_{\text{Overlapping Bookings}} \text{Quantity}$$
  $$\text{Available Quantity} = \text{Total Inventory} - \text{Allocated Quantity}$$
* If requested quantity exceeds available quantity during that time window, the system returns `EQUIPMENT_SHORTAGE` without permanently decrementing global inventory.

---

## F. Alternative Resource Logic

When an availability check fails, the engine queries all active verified campus spaces and ranks available candidates:
1. **Feasibility Filter:** Must be available in that time window, satisfy minimum capacity, and contain required facilities.
2. **Penalty Score:**
   * Excess capacity penalty ($0.1 \times \text{excess capacity}$) to avoid allocating a 3,000-seat auditorium for 20 people.
   * Same-building bonus ($-20$ penalty points) to prioritize venues in the same block (e.g. within Tech Park).
   * Same-type bonus ($-10$ penalty points).
3. Returns top 5 ranked alternatives with venue name, building, and capacity.

---

## G. Utilization Analytics

`GET /api/resources/utilization` calculates real usage across the 40-hour institutional weekly window:
* **Metric Outputs:** Booked hours, available hours, utilization rate percentage, peak usage windows (`10:00 - 12:00`, `14:00 - 16:00`).
* **Building Breakdown:** Aggregated utilization across Tech Park, UB Block, Dr. T. P. Ganesan Auditorium Complex, ES Block, Mech B-Block, Bioengineering, CRC, Medical, and Sports Complex.
* **Status Classification:** `HEAVILY_UTILIZED` (>75%), `MODERATE` (25–75%), `AVAILABLE` (<25%).

---

## H. Authorization & Permissions

Reuses the established JWT authentication middleware:
* **`STUDENT`:** Browse spaces, run availability checks, submit booking requests, view own requests and confirmed bookings, cancel own bookings.
* **`FACULTY`:** Full student capabilities plus faculty-level event requests.
* **`ADMIN`:** All operations, including access to `/api/approvals`, request approval/rejection, global booking management, and conflict/utilization inspection.

---

## I. Audit Trail Foundation

Added lightweight `AuditLog` model in Prisma and helper in [backend/services/auditService.js](file:///c:/Users/sanya/OneDrive/Desktop/Campus%20OS/backend/services/auditService.js). Captures:
* `action` (`REQUEST_CREATED`, `REQUEST_APPROVED`, `REQUEST_REJECTED`, `BOOKING_CANCELLED`)
* `actorId`, `actorName`, `actorRole`
* `entity`, `entityId`, `metadata` (JSON), `timestamp`

---

## J. Automated Verification & Test Results

Executed via automated test runner [backend/testWorkflows.js](file:///c:/Users/sanya/OneDrive/Desktop/Campus%20OS/backend/testWorkflows.js):

```text
=================================================
🧪 SRM CAMPUS OS CORE WORKFLOW TEST SUMMARY
=================================================
Section 1: Space Discovery & Details
  ✅ PASS: Fetch all verified spaces
  ✅ PASS: Filter spaces by building (Tech Park)
  ✅ PASS: Filter spaces by capacity >= 300

Section 2: Availability Engine
  ✅ PASS: Free slot availability check
  ✅ PASS: Invalid time window (startTime >= endTime)
  ✅ PASS: Insufficient capacity rejection
  ✅ PASS: Missing facility rejection

Section 3: Booking Request & Conflict Engine
  ✅ PASS: Create verified booking and detect exact overlap conflict

Section 4: Equipment Concurrent Allocation
  ✅ PASS: Equipment concurrent availability and shortage detection

Section 5: Approval Workflow & Atomicity
  ✅ PASS: Create pending request and approve atomically

Section 6: Cancellation & Resource Release
  ✅ PASS: Cancel booking and verify resource release

Section 7: Cross-System Timetable Integration
  ✅ PASS: Academic Timetable lecture blocks ad-hoc booking

Section 8: Alternative Space Recommendations
  ✅ PASS: Recommend suitable alternatives when preferred space is unavailable

=================================================
📊 TEST RESULTS: 13 PASSED | 0 FAILED
Build: PASS (Vite 7 + React 19 production bundle ✓ built in 1.94s)
SRM integrity audit: PASS (58 verified official records, 3 demo records, 0 unknown)
Timetable compatibility: PASS (all legacy relations preserved)
=================================================
```

---

## K. Files Modified
* [backend/prisma/schema.prisma](file:///c:/Users/sanya/OneDrive/Desktop/Campus%20OS/backend/prisma/schema.prisma) — Added `EquipmentAllocation` and `AuditLog` models and linked relations.
* [backend/prismaClient.js](file:///c:/Users/sanya/OneDrive/Desktop/Campus%20OS/backend/prismaClient.js) — Added mock/native database bridge with relational query support and `OR` filter resolution.
* [backend/index.js](file:///c:/Users/sanya/OneDrive/Desktop/Campus%20OS/backend/index.js) — Mounted `/api/spaces`, `/api/bookings`, `/api/approvals`, and `/api/resources` routers.
* [frontend/src/App.jsx](file:///c:/Users/sanya/OneDrive/Desktop/Campus%20OS/frontend/src/App.jsx) — Added routes for `/spaces`, `/admin/approvals`, and `/my-bookings`.
* [frontend/src/components/navbar.jsx](file:///c:/Users/sanya/OneDrive/Desktop/Campus%20OS/frontend/src/components/navbar.jsx) — Added navigation items for Resource Explorer, My Bookings, and Approval Queue.

---

## L. Files Created
* [backend/mockDatabase.js](file:///c:/Users/sanya/OneDrive/Desktop/Campus%20OS/backend/mockDatabase.js) — High-performance synchronized mock data store for zero-setup execution and tests.
* [backend/services/auditService.js](file:///c:/Users/sanya/OneDrive/Desktop/Campus%20OS/backend/services/auditService.js) — Standardized audit trail logger.
* [backend/services/spaceAvailabilityService.js](file:///c:/Users/sanya/OneDrive/Desktop/Campus%20OS/backend/services/spaceAvailabilityService.js) — Centralized space availability, timetable overlap, equipment demand, and alternative space ranking engine.
* [backend/routes/space.routes.js](file:///c:/Users/sanya/OneDrive/Desktop/Campus%20OS/backend/routes/space.routes.js) — Space catalog and availability check endpoints.
* [backend/routes/booking.routes.js](file:///c:/Users/sanya/OneDrive/Desktop/Campus%20OS/backend/routes/booking.routes.js) — Booking request creation, listing, and cancellation endpoints.
* [backend/routes/approval.routes.js](file:///c:/Users/sanya/OneDrive/Desktop/Campus%20OS/backend/routes/approval.routes.js) — Administrative approval and rejection workflow endpoints.
* [backend/routes/analytics.routes.js](file:///c:/Users/sanya/OneDrive/Desktop/Campus%20OS/backend/routes/analytics.routes.js) — Conflict center and campus utilization analytics endpoints.
* [backend/testWorkflows.js](file:///c:/Users/sanya/OneDrive/Desktop/Campus%20OS/backend/testWorkflows.js) — End-to-end automated workflow test suite.
* [frontend/src/pages/SpacesExplorer.jsx](file:///c:/Users/sanya/OneDrive/Desktop/Campus%20OS/frontend/src/pages/SpacesExplorer.jsx) — Minimal resource browser and reservation form UI.
* [frontend/src/pages/AdminApprovals.jsx](file:///c:/Users/sanya/OneDrive/Desktop/Campus%20OS/frontend/src/pages/AdminApprovals.jsx) — Administrative approval queue UI.
* [frontend/src/pages/MyBookings.jsx](file:///c:/Users/sanya/OneDrive/Desktop/Campus%20OS/frontend/src/pages/MyBookings.jsx) — User reservations and booking cancellation UI.

---

## M. Known Limitations
1. **Multi-Day Recurring Bookings:** Currently requests and bookings are processed as single-day event windows (`YYYY-MM-DD`); recurring semester-long event reservations will require an expansion of the recurrence rule engine.
2. **GIS Distance Calculation:** Distance between buildings is not calculated because exact GPS coordinates for all blocks are kept `null` in accordance with the provenance rule; proximity ranking relies on identical `buildingId`.

---

## N. Recommended Phase 3 (Frontend Transformation & Campus OS Design System)
* **UI/UX Elevation:** Redesign the frontend from plain white inline styling into a state-of-the-art SRM Campus OS command dashboard (glassmorphism, vibrant dark/light theme, modern typography, responsive side navigation).
* **Interactive Timetable Matrix:** Replace raw HTML tables with a modern weekly visual calendar grid displaying classes, booked events, and conflict alerts.
* **Campus Analytics Dashboard:** Render utilization charts, capacity heatmaps, and building density meters.
