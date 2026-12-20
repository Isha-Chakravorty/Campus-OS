# ORIGINAL FRONTEND REFERENCE SPECIFICATION
**Source Repository:** https://github.com/Rishikach11/Smart-Campus-Timetabling-Resource-Allocation.git  
**License:** MIT License (Copyright 2025 Rishikach11)

---

## 1. Architecture Overview
- **Build Tool:** Vite v7.2.4
- **Framework:** React 19.2.0 + React DOM 19.2.0
- **Routing:** React Router DOM v7.11.0
- **JWT Handling:** `jwt-decode` v4.0.0
- **CSS Strategy:** Pure Vanilla CSS, zero Tailwind, zero CSS modules, zero styled-components. Clean inline style objects matching standard utility tokens.
- **Root Styles:** `frontend/src/index.css` (43 lines total)

---

## 2. Design Tokens & Visual Hierarchy

### Typography
- **Font Family:** `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`
- **Headings:**
  - `h1`: `margin: 0 0 4px` / `margin: 0 0 6px`, color `#0f172a`, font-weight 700
  - `h2`: `margin: 0`, color `#0f172a`, font-size `22px`
  - `h3`: `margin: 0 0 8px`, color `#0f172a` or `#1e293b`, font-size `16px`
  - `h4`: `margin-top: 24px, margin-bottom: 8px`, color `#374151`, font-size `14px`
- **Body & Subtitles:**
  - Color: `#64748b` (slate-500) or `#475569` (slate-600)
  - Subtitle size: `14px` or `15px`
  - Small text / helper: `12px` - `13px`, color `#94a3b8` (slate-400)

### Color Palette
- **Canvas / Background:** `#f8fafc` (slate-50)
- **Surfaces / Cards:** `#ffffff` (pure white)
- **Primary Accent:** `#3b82f6` (blue-500)
  - Hover / Dark: `#1d4ed8` or `#2563eb`
  - Light Accent / Pill BG: `#eff6ff` (blue-50), `#dbeafe` (blue-100)
  - Primary text on light BG: `#1e40af` (blue-800)
- **Success / Green:**
  - Button/Status: `#10b981` (emerald-500)
  - Pill BG: `#d1fae5` (emerald-100), Text: `#065f46` (emerald-800)
- **Warning / Amber:**
  - Pill BG: `#fef3c7` (amber-100), Text: `#92400e` (amber-800)
- **Danger / Red:**
  - Button/Action: `#ef4444` (red-500)
  - Error Box BG: `#fef2f2`, Border: `#fecaca`, Text: `#dc2626`
- **Purple / Lab Accent:**
  - Pill BG: `#ede9fe` (violet-100), Text: `#5b21b6` (violet-800)
- **Neutral Borders:**
  - Primary Border: `#e2e8f0` (slate-200)
  - Input Border: `#d1d5db` (gray-300)
  - Subtle Row Divider: `#f1f5f9` (slate-100)

### Spacing & Layout
- **Container Widths:**
  - Auth: `maxWidth: 400px`
  - Student / Faculty Dashboard: `maxWidth: 800px`
  - Admin Dashboard: `maxWidth: 900px`
  - Timetable / Wide Tables: `maxWidth: 960px`
- **Padding:**
  - Page container: `padding: 24px`
  - Cards: `padding: 24px`
  - Form containers: `padding: 24px`
  - Modals: `padding: 28px`
- **Border Radius:**
  - Standard buttons & inputs: `borderRadius: 6px`
  - Cards: `borderRadius: 12px`
  - Rounded pills: `borderRadius: 999px`
- **Shadows:**
  - Minimal Card: `boxShadow: 0 1px 3px rgba(0,0,0,0.06)` or `0 1px 4px rgba(0,0,0,0.05)`
  - Elevated / Dialog: `boxShadow: 0 20px 60px rgba(0,0,0,0.2)`
  - Auth Card: `boxShadow: 0 4px 24px rgba(0,0,0,0.08)`

---

## 3. Component Hierarchy & Patterns

### A. Navigation Bar (`Navbar.jsx`)
- Full width top bar, `#fff` background, `#e2e8f0` bottom border, shadow `0 1px 3px rgba(0,0,0,0.06)`.
- **Left:** Brand `🎓 Smart Campus` linking to role dashboard.
- **Center:** Route links with active pill highlighting (`#eff6ff` background, `#3b82f6` text, `fontWeight: 600`).
- **Right:** User display name + Role badge pill (`ADMIN`, `FACULTY`, `STUDENT`) + subtle outline `Logout` button.

### B. Dashboard Cards (`DashboardCard`)
- Clean white card with `1px solid #e2e8f0`, `borderRadius: 12px`, subtle hover.
- Big emoji icon (`28px`), title, description (`#64748b`), solid action button in role accent color.

### C. Forms (`FacultyForm`, `CourseForm`, `RoomForm`)
- Flex column form with 14px gap.
- Multi-column field row (`display: flex; gap: 14px; flexWrap: wrap`).
- Label: `display: block; fontSize: 13px; fontWeight: 600; color: #374151; marginBottom: 4px`.
- Input / Select: `padding: 8px 10px; border: 1px solid #d1d5db; borderRadius: 6px; fontSize: 14px; width: 100%`.
- Primary Submit Button: `padding: 9px 20px; background: #3b82f6; color: #fff; borderRadius: 6px; fontWeight: 600`.
- Inline status feedback (`✅ Success` or `❌ Error message`).

### D. Tables
- Clean border-collapse table with `#f8fafc` header row.
- Table headers (`Th`): `padding: 8px 12px; textAlign: left; fontSize: 12px; fontWeight: 600; color: #64748b; borderBottom: 1px solid #e2e8f0`.
- Table cells (`Td`): `padding: 8px 12px; fontSize: 13px; borderBottom: 1px solid #f1f5f9; color: #334155`.
- Alternating row styling or clean hover.

### E. Status Badges & Pills
- Pill badges using `padding: 2px 8px`, `borderRadius: 999px`, `fontSize: 11px-13px`, `fontWeight: 600`.

---

## 4. Route Map & Mapping to Campus OS Backend

| Original Route | Target Role | Original Feature | Campus OS Backend Integration |
|---|---|---|---|
| `/login` | Public | Auth with JWT | `/api/auth/login` |
| `/admin/dashboard` | Admin | Faculty, Course, Room CRUD | `/api/departments`, `/api/admin/faculty`, `/api/admin/course`, `/api/admin/room`, `/api/spaces` |
| `/admin/timetable` | Admin | Batch select, Timetable generate, Reset | `/api/batch`, `/api/generate/batch/:id`, `/api/timetable/batch/:id` |
| `/faculty/dashboard` | Faculty | Schedule launcher | Quick stats + direct links to schedule, bookings, spaces |
| `/faculty/timetable` | Faculty | Faculty assigned classes | `/api/timetable/faculty` |
| `/student/dashboard` | Student | Timetable launcher | Quick links to timetable, space booking, AI copilot |
| `/student/timetable` | Student | Student batch schedule | `/api/me`, `/api/timetable/batch/:id` |
| *Campus OS Extension* `/spaces` | All | Room/Space Explorer | `/api/spaces`, `/api/spaces/:id` |
| *Campus OS Extension* `/bookings` | Student/Faculty | My Bookings & Requests | `/api/bookings/my`, `/api/bookings` |
| *Campus OS Extension* `/admin/approvals` | Admin | Review center | `/api/approvals`, `/api/approvals/:id/decide` |
| *Campus OS Extension* `/admin/conflicts` | Admin | Conflict resolution | `/api/conflicts`, `/api/conflicts/:id/resolve` |
| *Campus OS Extension* `/admin/analytics` | Admin | Space utilization telemetry | `/api/analytics/dashboard`, `/api/resources/utilization` |
| *Campus OS Extension* `/simulation` | Admin | Simulation Studio (zero mutation) | `/api/simulation/run` |
| *Campus OS Extension* `/copilot` | All | Grounded AI Copilot | `/api/intelligence/query` |
