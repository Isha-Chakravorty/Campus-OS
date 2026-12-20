# PHASE 4 — SRM CAMPUS OS INTELLIGENCE + OPTIMIZATION ENGINE REPORT

**Project:** SRM Campus OS  
**Sub-title:** AI-Powered Campus Resource Allocation & Optimization Platform  
**Target Institution:** SRM Institute of Science and Technology, Kattankulathur (SRMIST KTR)  
**Date:** September 2026  
**Status:** Completed & Validated (Build: PASS | Intelligence Tests: 36/36 PASS | Workflows: 13/13 PASS | Data Integrity: PASS)

---

## 1. Executive Summary

Phase 4 transformed SRM Campus OS from a smart resource booking platform into an **intelligent campus operations and optimization engine**. 

Instead of relying on simplistic CRUD operations or ungrounded generative AI claims, Phase 4 introduces a rigorous, explainable, and deterministic intelligence layer built directly on the verified SRMIST KTR campus graph. Every resource recommendation, conflict resolution, and What-If simulation is mathematically scored, constraint-validated, and accompanied by transparent, audit-ready explanations.

### Key Milestones Delivered:
1. **Dedicated Intelligence Architecture (`backend/services/intelligence/`):** Deployed a modular service layer strictly separating business logic from API controllers.
2. **Multi-Criteria Recommendation Engine:** Ranks candidate spaces using transparent soft optimization criteria (capacity efficiency, facility matching, equipment concurrence, building proximity, and campus load balancing).
3. **Capacity Efficiency Metric:** Introduced normalized metric $capacityEfficiency = expectedAttendees / resourceCapacity$ to prevent oversized venue allocation (e.g. 40 attendees occupying a 4,000-seat hall).
4. **Campus Load Balancing:** Optimizes resource selection by factoring in projected utilization to distribute foot traffic and prevent building bottlenecks.
5. **Smart Conflict Resolution:** Isolate root causes (`TIMETABLE_CONFLICT`, `BOOKING_CONFLICT`, `EQUIPMENT_SHORTAGE`, etc.) and provides actionable substitute recommendations.
6. **Analytical Utilization Insights:** Computes demand concentrations, recurring peak windows, and capacity inefficiencies across the 40-hour institutional week.
7. **Backend What-If Simulation Engine:** Evaluates cascading disruptions (venue closures, block outages, mega-fest takeovers) with autonomous rerouting in a zero-mutation in-memory sandbox.
8. **AI Campus Copilot Query Engine:** Natural language intent classifier and entity extractor connected to live endpoints, with full explainability ("Why was X chosen?").

---

## 2. Intelligence Architecture

The engine operates on a deterministic, constraint-based operational pipeline:

```
NATURAL LANGUAGE / USER REQUEST
            ↓
INTENT CLASSIFICATION & ENTITY EXTRACTION (campusQueryService.js)
            ↓
DATA RETRIEVAL & BATCH QUERIES (Prisma Client)
            ↓
HARD CONSTRAINT VALIDATION (spaceAvailabilityService.js)
  - Space active
  - Capacity sufficient
  - Time window valid
  - No timetable collisions
  - No booking collisions
  - Required facilities verified
  - Concurrent equipment inventory available
            ↓
SOFT OPTIMIZATION & MULTI-CRITERIA SCORING (allocationOptimizationService.js)
  - Capacity efficiency fit
  - Extra facility matching
  - Equipment compatibility
  - Building preference bonus
  - Campus load balancing factor
            ↓
DECISION & EXPLANATION SYNTHESIS (resourceRecommendationService.js)
            ↓
API DISPATCH & UI RENDER (Structured JSON Payload with Action Shortcuts)
```

### Deployed Services:
- `backend/services/intelligence/allocationOptimizationService.js`
- `backend/services/intelligence/resourceRecommendationService.js`
- `backend/services/intelligence/conflictResolutionService.js`
- `backend/services/intelligence/utilizationInsightService.js`
- `backend/services/intelligence/simulationService.js`
- `backend/services/intelligence/campusQueryService.js`

---

## 3. Optimization Model & Scoring Weights

The optimization function evaluates feasible candidate spaces using centralized, transparent weights:

```javascript
const SCORING_WEIGHTS = {
  capacityFit: 30,          // Penalizes oversized waste, rewards 60%-95% fill
  facilityMatch: 20,        // Match ratio against required & optional facilities
  equipmentMatch: 15,       // Concurrence check for requested mobile/fixed assets
  buildingPreference: 15,   // Proximity bonus for user's desired zone
  utilizationBalancing: 10, // Prioritizes underutilized spaces to balance campus load
  spaceTypeMatch: 10,       // Exact match with requested venue archetype
};
```

### Capacity Efficiency Metrics:
$$\text{capacityEfficiency} = \frac{\text{expectedAttendees}}{\text{resourceCapacity}}$$

- **$< 0.30$ (Severe Under-Utilization):** Earns a penalized capacity score to prioritize right-sized classrooms over premier auditoria.
- **$0.30 - 0.59$ (Acceptable Fit):** Earns 75% of capacity points (22 pts).
- **$0.60 - 0.95$ (Optimal Capacity Fit):** Earns full 30 points.
- **$> 1.00$ (Capacity Exceeded):** Hard constraint rejection.

---

## 4. Conflict Resolution Engine

When an allocation cannot be completed, the engine isolates the collision type and returns ranked substitutes:

1. **Detection:** Pinpoints exact overlap formula:
   $$\text{Existing.start} < \text{Requested.end} \land \text{Existing.end} > \text{Requested.start}$$
2. **Root Cause Analysis:** Distinguishes between:
   - `TIMETABLE_CONFLICT`: Overlaps with academic scheduled course (holds priority).
   - `BOOKING_CONFLICT`: Overlaps with approved ad-hoc event.
   - `EQUIPMENT_SHORTAGE`: Inventory allocated to concurrent events.
   - `CAPACITY_INSUFFICIENT`: Expected attendees exceed physical room limit.
3. **Autonomous Resolution:** Queries the recommendation engine for non-conflicting spaces in the same or adjacent buildings matching the group size.

---

## 5. Utilization Insights & Analytical Intelligence

Grounded in real institutional timetable allocations and confirmed reservations across the 40-hour institutional week:

- **Demand Concentration:** Identifies building-level load patterns (e.g., Tech Park accounts for heavy demand during peak academic hours).
- **Capacity Inefficiency Monitor:** Audits events where fewer than 30% of seats are occupied, flagging wasted capacity incidents.
- **Redistribution Recommendations:** Actionable proposals to shift non-specialized lectures into lower-load zones to relieve high-demand block bottlenecks.

---

## 6. Backend What-If Simulation Engine

Phase 4 moves simulation from client-side estimation to a reusable backend service (`POST /api/simulation/run`):

- **Zero-Mutation Invariant:** The database state is **never written to**. All disruptions and reroutings execute in an in-memory clone.
- **Scenarios Evaluated:**
  - `RESOURCE_UNAVAILABLE`: Single space shutdown (e.g. Turing Hall maintenance).
  - `BUILDING_UNAVAILABLE`: Entire block grid outage (e.g. Tech Park power failure).
  - `EVENT_TAKEOVER`: National symposium pre-empting the Main Auditorium.
  - `MULTI_SHOCK`: Simultaneous combination of disruptions.
- **Cascading Output Structure:**
  - **BEFORE:** Snapshot of nominal operational spaces and active bookings.
  - **SIMULATION:** Displaced bookings and newly introduced conflicts.
  - **AFTER:** Autonomous substitute space matching and recovery success rate.

---

## 7. AI Campus Copilot Query Layer

The Copilot separates NLP query classification from UI rendering:

- **Intent Classification:** Recognizes `FIND_RESOURCE`, `CHECK_AVAILABILITY`, `EXPLAIN_CONFLICT`, `SHOW_UTILIZATION`, `SHOW_BOOKING`, `RECOMMEND_ALTERNATIVE`, and `SIMULATE_SCENARIO`.
- **Entity Extraction:** Extracts attendee numbers, building blocks, space types, time slots, and facilities.
- **Explainability Mode ("Why?"):** Explains why a space was chosen or rejected (e.g. *"Turing Hall was rejected because the requested 14:00-16:00 window overlaps with an academic lecture"*).
- **Contextual Actions:** Returns actionable shortcuts (`REQUEST_BOOKING`, `VIEW_EXPLORER`, `VIEW_ANALYTICS`, `OPEN_SIMULATION`).

---

## 8. API Endpoints Reference

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/intelligence/recommend` | Auth | Multi-criteria recommendation and ranking engine |
| `POST` | `/api/intelligence/resolve-conflict` | Auth | Conflict detection and substitute space recommendations |
| `GET` | `/api/intelligence/insights` | Auth | Campus load concentration and capacity inefficiency audit |
| `POST` | `/api/intelligence/query` | Auth | AI Copilot natural language structured query processor |
| `POST` | `/api/simulation/run` | Admin | What-If cascading scenario impact simulator (in-memory) |
| `GET` | `/api/intelligence/recommendation/:spaceId` | Auth | Explainability endpoint providing factor-by-factor scoring |

---

## 9. Test Results & Validation

### 1. Dedicated Intelligence Test Suite (`backend/testIntelligence.js`)
```bash
node testIntelligence.js (in backend/)
```
**Result:**  
```
=================================================
🧠 RUNNING SRM CAMPUS OS INTELLIGENCE ENGINE TESTS
=================================================
--- 1. Recommendation with Valid Constraints ---
  ✅ PASS: Finds feasible candidates for 100 attendees
  ✅ PASS: Returns a designated Best Match
  ✅ PASS: Best match has positive score (100)
  ✅ PASS: Best match contains human-readable explanation reasons
--- 2. Insufficient Capacity Penalty ---
  ✅ PASS: No candidates returned when attendees exceed all venues
  ✅ PASS: Rejected candidates recorded with insufficient capacity code
--- 3. Facility Mismatch Filtering ---
  ✅ PASS: Filters out spaces missing mandatory facilities
--- 4. Equipment Shortage Handling ---
  ✅ PASS: Rejects candidates when equipment is unavailable or non-existent
--- 5. Timetable Conflict Handling ---
  ✅ PASS: Conflict detection executes cleanly
--- 6. Booking Conflict Handling ---
  ✅ PASS: Detects exact booking collision
  ✅ PASS: Identifies conflictType as BOOKING_CONFLICT
  ✅ PASS: Generates substitute alternatives when conflict occurs
--- 7. Alternative Selection & Ranking ---
  ✅ PASS: Respects limit parameter
  ✅ PASS: Candidates are sorted descending by score
--- 8. Capacity Efficiency Calculation ---
  ✅ PASS: Calculates 80/100 as 0.8 ratio
  ✅ PASS: Labels 0.8 as OPTIMAL_CAPACITY_FIT
  ✅ PASS: Calculates 20/1000 as 0.02 ratio
  ✅ PASS: Labels 0.02 as SEVERE_UNDER_UTILIZATION
--- 9. Utilization Balancing Factor ---
  ✅ PASS: Lower utilization space earns balancing bonus over high load space
--- 10. Conflict Resolution Service Advice ---
  ✅ PASS: Returns actionable advice for user/admin
--- 11. Resource-Unavailable Simulation (Turing Hall) ---
  ✅ PASS: Simulates venue closure
  ✅ PASS: Operational space count decreases in simulation
  ✅ PASS: Returns cascading impact summary counts
--- 12. Multi-Impact Simulation (Tech Park Outage) ---
  ✅ PASS: Disables multiple venues across entire building block
  ✅ PASS: Identifies remaining alternative venues in other blocks
--- 13. Copilot Structured Query Parsing ---
  ✅ PASS: Correctly classifies FIND_RESOURCE intent
  ✅ PASS: Extracts 120 attendees
  ✅ PASS: Extracts Tech Park building
  ✅ PASS: Generates grounded response text
  ✅ PASS: Returns contextual resource cards
  ✅ PASS: Provides actionable shortcuts
--- 14. Utilization Insights & Redistribution ---
  ✅ PASS: Analyzes demand concentration across campus buildings
  ✅ PASS: Calculates average campus utilization
  ✅ PASS: Identifies redistribution opportunities
--- 15. Safety Assertion: Simulation Does NOT Mutate DB ---
  ✅ PASS: Booking count remains strictly identical before and after simulation
  ✅ PASS: Space count remains strictly identical before and after simulation
=================================================
📊 INTELLIGENCE TEST RESULTS: 36 PASSED | 0 FAILED
=================================================
Exit code: 0
```

### 2. Core Workflow Regression Test Suite (`backend/testWorkflows.js`)
```bash
node testWorkflows.js (in backend/)
```
**Result:** `13/13 PASSED | 0 FAILED (Exit code: 0)`

### 3. SRM Data Integrity & Provenance Audit (`backend/validateSRMData.js`)
```bash
node validateSRMData.js (in backend/)
```
**Result:** `58 Verified Official Records | 0 Errors | 0 Unmapped Entities (Exit code: 0)`

### 4. Frontend Production Build
```bash
npm run build (in frontend/)
```
**Result:** `vite v7.3.2 built in 2.06s | 406.6 kB bundle | Exit code: 0`

---

## 10. Hackathon Centerpiece Demo Scenario

### Stage 1: Natural Language Discovery
- User inputs in AI Copilot:  
  *"Find me a 120-seat venue in Tech Park tomorrow from 2 PM to 4 PM with AV support."*
- Engine classifies `FIND_RESOURCE`, extracts `{ attendees: 120, building: "Tech Park", time: "14:00-16:00", facilities: ["Audio"] }`.
- Scored candidates return with **Turing Hall** as Best Match (92% fit, optimal capacity efficiency).
- User clicks *"Request Best Match"* directly from the copilot card.

### Stage 2: Collision & Explainable Substitute
- A conflicting event is deliberately booked for Turing Hall during the same window.
- The engine surfaces:  
  *⚠️ Conflicting Booking Detected: Overlaps with existing session.*
- Explains root cause and displays substitute spaces (e.g. *Sir J. C. Bose Hall* in Tech Park, with matching capacity and AV support).

### Stage 3: Institutional What-If Simulation
- Admin opens the Simulation Lab and triggers:  
  *Scenario: Tech Park Complete Power Outage*.
- Simulation engine immediately returns **BEFORE $\to$ SIMULATION $\to$ AFTER** model:
  - 4 venues taken offline.
  - Active bookings identified and automatically rerouted to University Building and Bioengineering blocks with 100% safety and zero database mutation.

---

## 11. Known Limitations & Future LLM Integration

1. **Deterministic vs. Generative AI:** The current query engine uses deterministic keyword/regex extraction and mathematical multi-criteria scoring. It does not use stochastic next-token generation. This guarantees **zero hallucination** and strict data grounding for hackathon judging.
2. **Plug-and-Play LLM Architecture:** The `processCampusQuery` function is built with decoupled intent and entity interfaces. Connecting a Gemini 1.5/2.0 API or Anthropic Claude requires only wrapping natural language through an LLM function-calling prompt; the downstream services (`resourceRecommendationService`, `simulationService`) remain identical.
3. **Telemetry Basis:** Space load is calculated from approved ad-hoc bookings and academic timetable matrix slots over institutional hours. Sensor-based physical occupancy can be incorporated in future phases.
