# OPG Mobility & Power — Digital Management System (DMS)

The proprietary Digital Management System (DMS) for **OPG Mobility & Power** (brands: **Mtekpower** — batteries, inverters, UPS, EV chargers; **Ferrato** — electric two-wheelers). Built around one foundational principle: **every accountability attaches to a permanent Post Number (e.g., `OPG-MTK-SLS-014`), never to an individual**.

---

## Core Principle — Post-Based Accountability

- Every task, FMS step, delegation, cyclic activity, project activity, compliance obligation, report obligation, helpslip decision, meeting action, target, and scorecard attaches to a **Post** (`post_id`), never directly to a person.
- People occupy posts via effective-dated `post_occupancies` (`from_date`, `to_date`). One person can hold multiple posts concurrently (additional/officiating charge); a post can be vacant.
- When a post's occupant changes, every open item of that post automatically moves to the new occupant with full history preserved and an auto-generated Handover Snapshot.
- Pendencies of a vacant post auto-flag to the reporting post (`reporting_post_id`) and surface in HOD/Management cockpits.

---

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the Express API server (`/api`, `/api/v1`, `/api/docs`) + background worker & hourly IST cron scheduler
- `pnpm --filter @workspace/dms run dev` — run the React + Vite DMS web application (`/`)
- `pnpm run typecheck` — full TypeScript check across all libraries and artifacts
- `pnpm test` — run Vitest unit & DB integration tests for core engines
- `pnpm --filter @workspace/scripts run seed:opg` — idempotent seed for OPG Mobility & Power demo data (60 posts, 45 employees, 120 work items, Indian holidays 2026–27)
- `pnpm --filter @workspace/api-spec run codegen` — regenerate React Query hooks (`@workspace/api-client-react`) and Zod schemas (`@workspace/api-zod`) from `lib/api-spec/openapi.yaml`
- `pnpm --filter @workspace/db run push` — push Drizzle schema changes to Replit PostgreSQL (dev only; Publish handles production migrations)
- Required env: `DATABASE_URL`, `CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `VITE_CLERK_PUBLISHABLE_KEY` (all managed via Replit Secrets / Auth)

---

## Architecture & Tech Stack

- **Frontend (`artifacts/dms`)**: React 19 + TypeScript + Vite 7, Tailwind CSS v4, shadcn/ui (Radix), TanStack Query, TanStack Table (server-side pagination, filters, Excel/PDF export), Recharts, Wouter routing. Responsive & mobile-first (375px phone width to desktop), installable as a PWA (`public/manifest.json`).
- **Backend (`artifacts/api-server`)**: Node.js 24 + Express 5 + TypeScript, versioned REST API under `/api/v1`, auto-generated OpenAPI (Swagger UI) docs at `/api/docs` served directly from `lib/api-spec/openapi.yaml`. Structured logging via `pino` / `req.log`.
- **Database (`lib/db`)**: Replit PostgreSQL with Drizzle ORM (`drizzle-orm`, `drizzle-zod`). Schema managed strictly via Drizzle — never edit the database by hand.
- **Background Worker & Scheduler**: PostgreSQL-backed `background_jobs` table + worker runner (node-cron / polling worker) for recurrence generation, due-date reminders (`T-3`, `T-1`, on-date, overdue), auto-escalations, and external system sync.
- **File Storage**: Replit Object Storage (App Storage) for attachments, closure proofs, compliance challans, SOPs, and formats; PostgreSQL stores object paths and metadata only.
- **Authentication & RBAC**: Replit-managed Clerk Auth supporting email + password and Google sign-in out of the box, with `users.phone` and modular auth bridge ready for mobile OTP in a later phase. Roles: `employee`, `hod`, `management`, `department_admin`, `super_admin`, `auditor` (read-only). Server enforces RBAC via `users` table + post hierarchy.
- **Locale & Formatting Standards**:
  - Timezone: `Asia/Kolkata` (IST)
  - Dates: `DD-MMM-YYYY` (e.g., `11-Dec-2026`)
  - Number format: Indian grouping (`1,23,45,678`)
  - Currency: `₹` and `₹ Lakh` where specified by SOW

---

## Folder Structure

```text
/
├── replit.md                           # Permanent project brief, architecture, schema & standing rules
├── artifacts/
│   ├── dms/                            # React + Vite + Tailwind + shadcn/ui PWA frontend (/)
│   │   ├── public/
│   │   │   ├── logo.svg                # Branded OPG DMS logo
│   │   │   └── manifest.json           # PWA manifest
│   │   └── src/
│   │       ├── App.tsx                 # ClerkProvider + WouterRouter + routes
│   │       ├── components/             # AppShell, Sidebar, TopBar, shared UI components
│   │       ├── pages/                  # Landing, SignIn, SignUp, AppOverview, ModulePlaceholder, module pages
│   │       └── lib/                    # Formatting utilities (IST dates, Indian numbers, ₹/₹ Lakh)
│   └── api-server/                     # Express 5 REST API (/api, /api/v1, /api/docs)
│       └── src/
│           ├── app.ts                  # Proxy, CORS, Clerk middleware, Swagger UI, routers
│           ├── middlewares/            # clerkProxyMiddleware, requireAuth, requireRole, auditMiddleware
│           ├── engines/                # Shared engines (org, workItems, verification, workflow, recurrence, notifications, audit, integrations, webhooks)
│           ├── routes/                 # /healthz, /v1/system, /v1/auth, /v1/modules, and phase module routes
│           └── workers/                # Background job runner & cron scheduler
├── lib/
│   ├── db/                             # Drizzle ORM PostgreSQL schema & connection (@workspace/db)
│   │   └── src/schema/
│   │       ├── enums.ts                # Core PostgreSQL enums
│   │       ├── org.ts                  # Companies, divisions, functions, departments, sections, posts, employees, occupancies
│   │       ├── users.ts                # Users & RBAC roles linked to Clerk & employees
│   │       ├── workItems.ts            # Unified work_items table (all modules write here)
│   │       ├── audit.ts                # Append-only audit_logs table
│   │       └── platform.ts             # background_jobs, notifications, integration_sync_logs, integration_error_queue, service_api_keys, webhooks
│   ├── api-spec/                       # OpenAPI 3.1 contract (openapi.yaml) + Orval config
│   ├── api-zod/                        # Auto-generated Zod validation schemas
│   └── api-client-react/               # Auto-generated TanStack Query React hooks
└── scripts/                            # Seed scripts & utility CLI tasks (@workspace/scripts)
```

---

## Core Database Schema (Core Tables Only — Phase 0)

All primary keys use UUID (`gen_random_uuid()`), timestamps use `timestamptz` (displayed in `Asia/Kolkata`), and masters use `is_active` + `effective_from` / `effective_to` (never hard deleted).

### 1. Org & Post Engine (`lib/db/src/schema/org.ts`)
- `companies` — Legal entities (`id`, `code`, `name`, `cin`, `gstin`, `is_active`, `effective_from`, `effective_to`)
- `divisions` — Business divisions (`Mtekpower`, `Ferrato`, corporate) linked to `company_id`
- `functions` — Functional pillars (~12 functions: Sales Power, Sales Mobility, Enterprise, Service, Supply Chain, Manufacturing, Quality, R&D, Finance, HR, IT, Legal)
- `departments` — Departments under `function_id`
- `sections` — Sections under `department_id`
- `profit_centres` (PFC) — Profit centres for revenue/cost/pendency roll-ups
- `process_coordinators` (PC) — Process Coordinators expediting execution across processes/functions
- `locations` — HO, plants, CFAs, regional offices, service branches
- `posts` — Permanent position master (`id`, `post_no` unique e.g. `OPG-MTK-SLS-014`, `title`, `company_id`, `division_id`, `function_id`, `department_id`, `section_id`, `location_id`, `reporting_post_id`, `dotted_reporting_post_ids`, `pfc_id`, `pc_id`, `grade`, `is_sanctioned`, `is_active`, `version`, `effective_from`, `effective_to`)
- `employees` — Employee master (`id`, `employee_code` unique, `full_name`, `email`, `phone`, `whatsapp_number`, `joining_date`, `exit_date`, `is_active`)
- `post_occupancies` — Effective-dated post-to-employee assignments (`id`, `post_id`, `employee_id`, `is_primary`, `charge_type` regular/officiating/additional, `from_date`, `to_date`, `handover_notes`, `is_active`)

### 2. Auth & RBAC (`lib/db/src/schema/users.ts`)
- `users` — Application user accounts (`id`, `clerk_user_id` unique, `employee_id` nullable FK to `employees`, `email`, `phone` for future mobile OTP, `full_name`, `role` enum `employee | hod | management | department_admin | super_admin | auditor`, `is_active`, `last_login_at`)

### 3. Unified Work Item Engine (`lib/db/src/schema/workItems.ts`)
- `work_items` — **Single source of truth** that every module writes into (FMS step, delegated task, cyclic activity, project activity, compliance task, report obligation, helpslip decision, meeting action, verification).
  - Core columns: `id`, `source_module`, `source_ref_id`, `title`, `description`, `post_id` (owner post FK), `verifier_post_id` (nullable FK), `assigned_by_post_id` (nullable FK), `due_at`, `promise_at`, `original_promise_at`, `promise_revision_count`, `status` (`open | in_progress | on_hold | submitted_for_verification | closed | rejected | na`), `priority` (`low | medium | high | critical`), `requires_verification`, `pfc_id`, `pc_id`, `department_id`, `division_id`, `closed_at`, `verified_at`, `verification_remarks`, `metadata` (JSONB), `created_at`, `updated_at`.
  - Indexed on `(post_id, status)`, `(verifier_post_id, status)`, `(due_at)`, `(division_id, department_id)`, `(pfc_id)`, `(pc_id)`, and `(source_module, source_ref_id)`.

### 4. Audit Engine (`lib/db/src/schema/audit.ts`)
- `audit_logs` — Append-only tamper-evident log (`id`, `actor_user_id`, `actor_post_id`, `entity_type`, `entity_id`, `action`, `before_value` JSONB, `after_value` JSONB, `ip_address`, `created_at`).

### 5. Platform & Phase 1 Governance Tables (`lib/db/src/schema/platform.ts`, `phase1.ts`)
- `background_jobs` — Scheduled & queued jobs for recurrence, reminders, escalations, and external sync (`id`, `job_type`, `payload`, `status`, `run_at`, `attempts`, `max_attempts`, `last_error`, `completed_at`).
- `notifications` — Unified in-app, email, and WhatsApp notification log with provider adapter fallback (`id`, `recipient_user_id`, `recipient_post_id`, `channel`, `template_key`, `title`, `body`, `status`, `provider_response`, `read_at`, `sent_at`).
- `handover_snapshots` — Auto-generated on every post occupancy change (`post_id`, `outgoing_employee_id`, `incoming_employee_id`, `hod_post_id`, `snapshot_json` of open/overdue/cyclic/project/verification items, sign-off timestamps/users/remarks for outgoing, incoming, and HOD).
- `work_item_attachments`, `work_item_events`, `work_item_approvals` — Proof attachments (Replit Object Storage + local fallback), activity timeline, and HOD hold / assigner promise-date revision approvals.
- `holiday_calendars`, `holidays`, `system_settings` — Multi-year Indian holiday calendars (2026–27) and configurable weekly-off & roll-forward rules.
- `escalation_matrices`, `escalations` — Configurable escalation thresholds by module/trigger/hours/levels and escalation log up the reporting line.
- `role_permissions` — Server-enforced `role × module × action` RBAC matrix editable by `super_admin`.
- `integration_sync_logs`, `integration_error_queue`, `service_api_keys`, `webhooks` — Connect-first sync tracking and outbound automation scaffolding.

### Phase 4 Delivery Status (Active Now)
- **Active**: All Phase 1, Phase 2 & Phase 3 modules (`M1`, `M2`, `M3`, `M4`, `M6`, `M8`, `M10`, `M19`, `M20`, `M24`, `M26`, `M27`, `M28`, `UV1–UV3`, Business Plan, Team Feedback) PLUS the full Phase 4 suite:
  - **M5 Project Management (TOC / Critical Chain & Stage-Gate)**: critical chain WBS, configurable 50% project & feeding buffers, daily Fever Chart (Green/Yellow/Red) with sponsor/PM alerts, Full-Kit & Charter activation gate, 6-gate NPD Stage-Gate governance (Go/Hold/Recycle/Kill), Capex/Opex budget tracking, Risks/Issues/CRs, deliverable proof uploads, NPD pipeline & cross-project resource heat map.
  - **M7 Scorecards & Performance Management**: HIB/LIB weighted KPIs combining auto-computed DMS execution metrics and maker-checker business actuals, 3-month company trends, role-family league tables, HOD/Management sign-offs, and PMS `Monthly_Input` Excel import.
  - **M9 Statutory Compliances (Multi-Entity)**: 5 legal entities (OPG, ESMT, MIPL, OTTOPG, Okaya Power), statutory master library, due-date calendar with T-15/T-7/T-1 reminders, proof-gated filing submission & verifier approval, Management Red-Flag escalation list, and licence/registration expiry tracker.
  - **M18 Finance Operations**: Collection Engine (overdue AR, EMDs, BGs, customs refunds, legal advances, insurance claims, PTP, broken-promise alerts, SAP credit-hold queue, Collection FMS Excel import) + Payables Order-to-Payment (3-way match, GSTR-2B hold gate, MSME Section 43B(h) statutory due dates, slab-based approvals, 8-week rolling cash forecast & daily payment plan).
  - **Owner Business Dashboard (`UV4` — Management / Super Admin only)**: Business Health Score (0–100) with transparent breakdown, P&L MIS vs Plan by division/product line, 8-week cash runway, AR/AP ageing, statutory red flags, horizontal pendency across departments, TOC project portfolio, scorecards & leaderboards, single-page PDF & Excel export.
  - **M29 Leaderboards & Gamification**: configurable points rules, employee & inter-department standings, manual recognition awards, period close/reset history, points ledger, and DMS adoption tracker.
  - **Upgraded HOD & Management Cockpits (`UV2`, `UV3`)**: cross-module open-pendency roll-ups across M2/M3/M4/M5/M9/M10/M18/M20/M24, scorecard averages, overdue compliance counts, TOC fever-zone counts, drill-down links, and single-page PDF + multi-sheet Excel exports.
- **Phase 5 Delivery Status (Active Now)**:
  - **M11 Network Masters & Target Management (SOW §13)**: Geography (Country→Zone→State→District→City→Pincode), sales/service territories & beat routes, 150+ channel partners with SAP BP codes, District × Distributor Group vacancy grid, service network & call-centre (ICS) masters, AOP cascade with reconciliation & immutable Month Plan Freeze, SAP sales Excel upload with CRR/NBD classification, partner A/B/C/D grading with red-flag override, and schemes.
  - **M16 Reports, Analytics & Intelligence (SOW §18)**: MD Control Centre, governed Report Register (reviewer mandatory before activation), report obligations & month-close freeze, 18 Function-Wise MoM Review Dashboards, Metric Dictionary, read-only SQL BI views, and Prediction Framework.
  - **M17 Business Rhythms, Calendars, Scheduling & Huddles (SOW §19 + §30.3)**: SOW §19.2 Rhythm Library with Protected Field Days roll-forward, Slot Finder, iCal export, Resource Bookings with external guest OTP, geo-tagged Field Visits, Events ROI (→ M2 L2C), Daily Morning & Sales Huddles with 0–100 auto-score rubric & department nudges, and Monday Weekly Review with Top 5 Big Rocks & Saturday lock.
  - **M25 Virtual Meeting Rooms & AI Recorder (SOW §24)**: Standing/ad-hoc Jitsi rooms with guest OTP, Hindi/English AI transcript-to-MoM drafting, Chair approval spawning M3/M5 actions, and permission-aware in-room AI agent strictly blocking Confidential payroll/HR queries.
- **Phase 6 Delivery Status (Active Now)**:
  - **Integration Layer (SOW §2.1, §10.3, Annexure J)**: 12 system-of-record adapters (SAP B1 HANA Service Layer w/ approval-gated writes & DTW dry-run pack, CBX-FMS, HR One Confidential, Google Workspace, WhatsApp/Email notifications, and 6 Phase 7 stubs) with field mapping UI, CSV/Excel fallback running the exact same mapper, sync logs, retryable error queue, source-vs-DMS reconciliation reports, and Integration Health dashboard (`/app/modules/integrations`).
  - **M15 Vendor Portal & Vendor Development (SOW §17 incl. §17.5 Pre-SAP staging & §17.6 active ops)**: 5-stage pre-SAP vendor pipeline (strictly no SAP vendor code until Commercial + SQA + Management gate approves), sourcing requirements, versioned SOR & technical queries, RFQ→CSQ FOB/CIF landed-cost engine with L1/L2/L3 ranking & savings, PPAP/SQA factory audits & open points spawning work items, active vendor PO/ASN/invoice/GRN/3-way match, rejections/RTV/debit-credit notes, ledger reconciliation with GSTR-2B, A/B/C/D scorecards (Quality D forces Overall D), alternate vendor single-source risk tracker, VMS Excel import, and separate external OTP Vendor Portal (`/vendor-portal`) with strict vendor data isolation.
- **Phase 7 Delivery Status (Active Now)**:
  - **M12 Distributor / CFA / DBP (`SOW §14`)**: KYC onboarding with Sales→Finance→Management SAP BP gate, catalogue/prices/schemes, credit-limit-enforced ordering + SAP SO DTW pack, secondary sales, serial inventory, ledger/payments, photo-proof claims, dealer mapping, and communications.
  - **M13 Dealer & Retailer incl. Ferrato 3S (`SOW §15`)**: Geo-tagged dealer onboarding, serial-scan consumer sale registration → instant warranty activation + consumer invite, Ferrato 3S EV bookings/test rides/PDI/VAHAN/workshop job cards, loyalty points, and pincode-routed campaign leads.
  - **M14 Consumer (`SOW §16`)**: Mtekpower & Ferrato branded Consumer Web PWA (`/consumer`) & Expo mobile experience with mobile OTP login, serial product registration, digital warranty cards, live service requests auto-routed to M21 ASPs, AMC/online SKU shop, referrals, and DPDP Act consent gating & data deletion requests.
  - **M21 Service ASP & Freelancers (`SOW §30.4`)**: Certified ASP/engineer/freelancer network, pincode/skill/load/rating auto-allocation & rejection reassignment, freelancer open marketplace, customer OTP job closure, rate-card payouts with TAT/FTF incentives, repeat deductions & TDS, and A/B/C/D grades feeding M15.
  - **M22 Influencer, Leads & Referrals (`SOW §30.5`)**: 6 influencer types with KYC/DPDP consent, lead submission routed to M2 L2C, serial-scan loyalty, fraud controls (self-referral, duplicate lead, monthly reward cap), and maker-checker UPI/gift redemptions.
  - **Unified External Portals & Mobile**: Isolated OTP-authenticated **Web Partner Portal (`/partner-portal`)**, **Consumer Web PWA (`/consumer`)**, and native Expo Router Partner/Consumer flows inside `artifacts/dms-mobile` (Replit enforces a 1-Expo-artifact-per-project limit).
- **Phase 8 Delivery Status (Active Now)**:
  - **Unified Design System (`SOW §30.7`)**: Monochrome black/white/grey base (`#111827` near-black headers, `#FFFFFF` cards on `#F5F6F8` canvas, `#E5E7EB` dividers), Inter fixed type scale (28 / 20 / 14–15 / 32 bold), single brand accent (`#1D4ED8`), semantic RAG only (`Red / Amber / Green`), shared `PageHeaderStrip`, `RagPill`, `KpiTile`, `BrandLogo` (OPG / Mtekpower / Ferrato, including PDF report headers), synchronized across web (`artifacts/dms/src/lib/designTokens.ts`) and Expo mobile (`artifacts/dms-mobile/constants/colors.ts`).
  - **M5 Split into Two Tracks (`SOW §7.6 & §7.7`)**:
    - **NPD Track**: 15 product categories, 5 sales channels, 24 stage masters (`S02–S25`) with multi-predecessor date chaining & WD/DWD/WND/Pending/Waiting/No date/N/A engine, Material FMS (`M02–M13`) rolling up into `S09`, 78 seeded NPD projects, CSS Gantt, Thursday NPD Gate M17 rhythm (`RHY-NPD-THU`), and stage tasks synced to `work_items`.
    - **HOD-Led CFT Projects Track**: HOD charters requiring Management approval before activation, cross-department member load & over-allocation flags (`>100%`), activities synced to `work_items`, risk/issue/change logs with sponsor approval, and two separate NPD & CFT portfolio blocks on the **Owner Business Dashboard (`UV4`)**.
  - **M31 Collaboration Spaces & Team Chat (`SOW §30.8`)**: Real-time WebSocket hub (`/api/ws/chat`), auto-created department/function/NPD/CFT/FMS spaces + approval-gated ad-hoc spaces + Confidential spaces, post-based membership resolution, reactions/pins/threads, message conversion to M3 task / M10 helpslip / M28 suggestion, reusable `RecordCommentsThread` (`/api/v1/m31/records/:entityType/:entityId/comments`), and Expo mobile chat (`collab-chat.tsx`).
  - **M32 Marketing (`SOW §30.9`)**: Mtekpower & Ferrato monthly/annual plans & budgets, campaigns with attribution funnel (`campaign → lead → order → billing → collection`), CPL/CPQL/ROAS metrics, creative approval workflow (`brief → publish`) linked to M26, and M13 dealer POP/branding requests.
  - **M23 Plant Operations (`SOW §30.6`)**: 4 seeded plants (`EV-4`, `EV-3`, `KENZO`, `OPPL`), SAP-linked production orders with material availability gate, end-of-line serial generation (ready for M33), IQC/in-process/EOL quality, FIFO stores & SAP reconciliation, maintenance (MTBF/MTTR), authorised outward gate pass enforcement, dispatch, manpower/safety, OEE logs, Daily Plant M17 rhythm (`RHY-PLT-DAILY`), and Expo shop-floor scanner (`plant-scanner.tsx`).
  - **M45 Technical Repair Centre (`SOW §30.22`)**: Field-return inward (C2R/RGP), product test checklists & NFF tracking, value-based disposition approval gate, TRC work orders, refurbished & harvested-spares inventory, root-cause CAPA & M15 vendor chargebacks, and CPCB EPR recycling shipments linked to M9.
- **Phase 9 Delivery Status (Active Now)**:
  - **M33 Serial & Warranty Genealogy (`SOW §30.10`)**: End-to-end serial trace building on M23 EOL serials (production lot/date, vendor component lots, BOM, plant, QC/EOL, CFA→Distributor→Dealer→Consumer, M45 TRC repairs, refurb history), warranty engine (registration/invoice/default rules, extended warranty, AMC, replacement approval, duplicate/tamper flags), FFR/AFR cohort alerts feeding M15/CAPA, and Serial Lookup on both web (`/app/modules/serial-warranty`) and Expo (`serial-lookup.tsx`).
  - **M34 TOC Buffer Management & Replenishment (`SOW §30.11`)**: SKU × location buffers (plant/CFA/distributor) with Green/Yellow/Red/Black penetration, daily priority replenishment signal generator feeding M23/PR, Dynamic Buffer Management (DBM) increase/decrease proposals with Supply Chain Head approval, and slow/non-moving stock reports.
  - **M35 S&OP (`SOW §30.12`)**: Monthly S&OP cycles with consensus demand plan (M11 targets + history + sales inputs), M23 line capacity supply plan, long-lead material shortfall plan, financial margin view, forecast accuracy, immutable frozen plan versions, and Monthly S&OP M17 rhythm (`RHY-SOP-MTH`).
  - **M36 Daily Briefs for Every Post (`SOW §30.13`)**: Live one-page morning brief strictly scoped by post visibility and role (MD/Management executive pulse vs HOD/Employee My Work, overdue, verification, meetings & team pendency), configurable schedules/channels (`in_app`, `email`, `whatsapp` stub), classification enforcement, preview screen, and delivery logs.
  - **M38 Legal, Contracts & Regulatory Intelligence (`SOW §30.15`)**: Confidential litigation register (linked to M17 hearings & M18 recovery) and Confidential contract register with searchable clauses & expiry alerts across all OPG entities (strictly restricted to Management, Legal posts & Auditors), plus pluggable regulatory intelligence alerts (GST, TDS, labour, BIS/QCO, EPR, EV subsidies, MCA, DGFT, DPDP) with one-click conversion to M9/M3.
  - **M39 Pricing & Discount Approval (`SOW §30.16`)**: Effective-dated SKU × channel × region price lists with NLC & target margin, special discount requests calculating live margin vs NLC, slab-based approval matrix (Management required for below-NLC or >12%), and SAP SO adapter sync status.
  - **M30 Permission-Aware AI Assistant (`SOW §29`)**: Global in-app drawer on every page + M30 console + Expo screen (`ai-assistant.tsx`), retrieval-only answers over non-confidential manuals/SOPs/M27 training/formats/posts/user's own tasks with deep links, review-before-submit M3/M10/M28 drafts (never auto-submits), strict SOW §29 confidentiality guard blocking salaries/payroll, P&L, legal, board/shareholding, Confidential M31 Spaces, and Management-maintained blocked topics for **every role**, with full audit logging.
- **Phase 10 Delivery Status (COMPLETE — Final Go-Live Release)**:
  - **Part A (Done)**: M37 WhatsApp Assistant (stub + 8-command web simulator), M40 Asset Management & Expo QR Audits (`asset-audit.tsx`), M41 IT/HR Helpdesk + Knowledge Base (integrated into M30 AI Assistant), M42 Email to Task (rules + M3/M2/M38 conversion + daily unactioned report), M43 Customer & Partner Voice / NPS (auto-detractor tasks + monthly themes), M44 Data Quality & Governance (live scan + module DQ scores feeding M7 + `RHY-DQ-MTH` rhythm) — seeded on main (`seed:phase10`).
  - **Part B (Done)**: M16 Explainable Statistical Prediction Models (`predictionModels.ts`, `/api/v1/m16/predictions/live`, `/api/v1/m16/predictions/attrition` Confidential) — Sales Forecast (exponential smoothing → M35), Collection Delay Risk, Field Failure Lot Warning (M33), NPD Launch-Slip Risk (M5), Stock-Out Risk (M34), and Confidential HR Attrition Risk by Post, all with confidence bands & why-factors rendered in M16 Prediction Framework tab.
  - **Part C (Done — Deferred Tasks 11–16 Superseded on Main)**: Mobile & Phase 10 write endpoints aligned in `openapi.yaml` + Orval codegen (`@workspace/api-client-react` & `@workspace/api-zod`); M18 standalone case notes (`POST /api/v1/finance/collections/:id/notes`) & CSV timeline export (`GET /api/v1/finance/collections/:id/timeline?format=csv`) wired into `m18-finance.tsx` using generated `useAddM18CollectionNote` hook; M18 timeline backfill executed on main (`backfill:m18`, 7/7 cases); M18 Zod contract tests added (`m18ZodContract.test.ts`). **Tasks 11, 12, 13, 14, 15, and 16 in the Tasks panel are superseded and may be cancelled by the owner.**
  - **Part D (Done)**: Role-by-Module Access Matrix (`GET/PUT /api/v1/admin/access-matrix` + M8 Admin tab `Role Access Matrix (M1–M45)` with CSV & PDF export) covering 7 roles × 53 modules (M1–M45, M24_PAYROLL, UV1–UV4, Partner/Vendor/Consumer apps), pre-filled from live RBAC and syncing edits directly back into `role_permissions`.
  - **Part E (Done — Hardening & Go-Live Pack in `/docs`)**: OWASP Top-10 review & fixes (`securityHardening.ts` secure headers + OTP/login sliding-window rate limiter + `owaspHardening.test.ts`), Backup & Restore runbook + verified restore drill (261ms, 100% row parity), isolated 1,000-user / 50,000-work-item performance benchmark (My Work p95 1.97ms, Dashboard Rollup p95 8.24ms, FMS List p95 1.32ms) + composite indexes applied on main, Publish checklist (including Object Storage status), GitHub export plan, SOW §2.1 module-by-module Cut-Over runbook, and 49 module user manual stubs loaded into M41 KB & M30 AI (`seedUserManuals.ts`).
- **Post-Publish BI Runbook**: Run `pnpm --filter @workspace/scripts run reapply:bi-grants` (or click **Re-apply BI Role & Grants** in M16) after publishing to re-create the 4 PostgreSQL BI views and `opg_bi_readonly` grants in production.
- **Shared Data Classification Standard**: All documents, formats, master records, M24 payroll/salary, and M38 litigation/contract records carry `data_classification`: `Public | Internal | Restricted | Confidential`. Downloads of `Restricted` or `Confidential` documents are watermarked server-side (`pdf-lib`); **M30 AI Assistant & M25 Room Agent are strictly prohibited from ever accessing `Confidential` data**.
- **Coming Soon (Pending Phase Approval)**: None — all SOW modules through Phase 9 (including M30 AI Assistant) are active.
- **Deferred (Final Hardening Phase — Do Not Run Until Hardening)**:
  - Tasks 11–16 from Tasks panel (mobile write OpenAPI alignment, M18 standalone case notes/timeline export, M18 seeded collection timeline backfill, M18 generated hook migration, M18 Zod contract tests; Task 14 already resolved on main).
  - Live Excel workbook import for owner's `OPG_NPD_Project Management Tracker` (`NPD_FMS` / `Material_FMS` tabs) and `Marketing Monthly Expense` sheet once the `.xlsx` templates are uploaded.
  - Live external adapters (Meta Ads, Google Ads, WhatsApp Business API, SAP B1 HANA Service Layer live writes, SMS OTP, UPI gateway, VAHAN RTO, paid/official M38 Regulatory RSS/Legal feeds, and live LLM provider key for M30 AI Assistant) pending production credentials in Replit Secrets.
  - Separate Expo binary builds for Partner & Consumer apps (currently hosted inside `artifacts/dms-mobile` due to Replit's 1-Expo-artifact-per-project limit).
  - WebSocket proxy path (`/api/ws/chat`) verification in production deployment (`artifact.toml` paths list).

---

## Shared Engines (Build Once, Reuse Everywhere)

1. **Org & Post Engine**: Hierarchy (Company → Division → Function → Department → Section → Post), effective-dated occupancy, multi-post holders, vacant post escalation, handover snapshot.
2. **Work Item Engine**: Unified `work_items` table powering "My Work" inbox and every pendency report.
3. **Verification Engine**: Blocks self-closure when `requires_verification = true`; verifier accepts (closes) or rejects with remarks (reopens with new date); verification pendency is reportable.
4. **Workflow Engine (FMS)**: Process → Stage → Step with WWWH (Who=post, What=action/output, When=trigger+TAT, How=method/format/checklist), conditional branching, parallel steps, stage checklists, versioning.
5. **Recurrence Engine**: Daily, specific weekdays, weekly, fortnightly, monthly date, nth weekday, quarterly, half-yearly, yearly, event-based — holiday/weekly-off roll-forward aware.
6. **Notification & Escalation Engine**: In-app + pluggable email/WhatsApp adapters (secrets in Replit Secrets; logs cleanly when key missing); T-3, T-1, on-date, overdue reminders; auto-escalation up reporting line.
7. **Audit Engine**: Append-only log of all create/edit/close/verify/config changes with user, post, timestamp, and before/after JSON snapshots.
8. **Integration Layer**: Adapter interface per external system (SAP B1, CBX-FMS, Google Sheets, HR One, Call Centre) with sync logs, error queue, reconciliation, and CSV/Excel upload fallback.
9. **Outbound API & Webhooks**: Scoped service account API keys and signed webhooks for n8n workflows and AI agents.

---

## Module Map (SOW v1.1 + Approved Owner Extensions)

- **Universal Views**: My Work Inbox (Phase 1), HOD Cockpit (Phase 1), Management Cockpit (Phase 1), **Owner Business Dashboard** (Phase 4)
- **Core Operating Modules (M1–M10)**:
  - **M1**: Organisation & Post Master (Phase 1 — active)
  - **M2**: FMS — Flow Management System incl. Lead to Cash, Tender Bid Management & Live FMS Migration (Phase 2 — active)
  - **M3**: Multi-Tier Delegation, Promise & Action Register (Phase 3)
  - **M4**: Cyclic List of Activities (CL) (Phase 3)
  - **M5**: Project Management — TOC / Critical Chain & Stage-Gate (Phase 4)
  - **M6**: Formats Library & Masters (Phase 2 — active)
  - **M7**: Scorecards & Performance Management (Phase 4)
  - **M8**: Administration, Security, Notifications & Integrations (Phase 1 core — active)
  - **M9**: Compliances — Multi-Entity Statutory Register (Phase 4)
  - **M10**: Helpslip System — 1-3-1 Decision Making (Phase 3)
- **Extension Modules (M11–M20)**:
  - **M11**: Customer / Network Masters & Target Management System (Phase 6)
  - **M12**: Distributor Application — CFA / Distributor / DBP (Phase 7)
  - **M13**: Dealer & Retailer Application — incl. Ferrato 3S (Phase 8)
  - **M14**: Consumer Application (Phase 8)
  - **M15**: Vendor Portal & Development (Phase 7) — **Pre-SAP Vendor Staging Rule**: prospective vendors, SOR sharing/feedback, RFQ, CSQ cost-down, and PPAP/SQA live only in DMS; SAP B1 vendor master is created only after commercial + SQA + Management approval gate. Active vendor portal covers POs, readiness/ASN, rejections, debit/credit notes, reconciliations, and A/B/C/D scorecards.
  - **M16**: Reports, Analytics & Intelligence (Phase 6)
  - **M17**: Business Rhythms, Calendars & Scheduling (Phase 6)
  - **M18**: Finance Operations — Collection Engine & Order to Payment (Phase 4)
  - **M19**: Way of Working & SOP Library (Phase 3)
  - **M20**: HR Lifecycle — Requisition to Exit & F&F (Phase 3)
- **Planned & Approved Extensions (M21–M30)**:
  - **M21**: Service ASP & Freelancers (FL) Application (Phase 8+)
  - **M22**: Influencer Application, Leads & Referrals (Phase 8+)
  - **M23**: Plant Operations — Stores, Quality, Production, Maintenance, Gate, Dispatch (Phase 8+)
  - **M24**: HRMS — Attendance, Leave, Payroll & TA/DA Claims (Phase 3)
  - **M25**: Virtual Meeting Rooms with AI Recorder (Phase 6)
  - **M26**: Master Data & Digital Repository (Phase 2 — active)
  - **M27**: Learning & Development (Phase 3)
  - **M28**: Suggestion Box (Phase 3)
  - **M29**: Leaderboards & Gamification (Phase 4)
  - **M30**: AI Assistant — permission-aware, strictly never sees `Confidential` data (Last Phase)

---

## STANDING RULES (Follow in Every Phase)

- Build one phase at a time. Do not start the next phase until the user asks.
- Every screen works on a phone width (375 px) and a desktop.
- Every list has search, filters, pagination and Excel export. Every number on a dashboard drills down to the underlying records.
- Operational summaries show ITEM COUNTS (number of cases/tasks/partners), not summed quantities, unless the user asks for value.
- Every metric shows its definition and assumptions in a small info tooltip on the screen.
- Management reports fit on a single page and export to PDF on one page.
- All masters: add, edit, deactivate (never hard delete), effective dates, audit trail, bulk upload from Excel template with validation and an error file.
- No hard-coded business rules that the SOW says must be configurable (TATs, frequencies, escalation intervals, buffer %, scoring weights) — keep them in masters/settings screens.
- Seed realistic demo data for OPG (2 divisions, ~12 functions, ~60 posts, ~45 employees including multi-post holders and vacant posts) so every screen can be tested immediately.
- Write unit tests for the core engines (work items, workflow, recurrence, escalation, buffer).
- After finishing a phase: run the tests, fix failures, then give a short list of what was built, how to test it, and anything that could not be done.
- Never remove or rename existing tables/columns without telling the user first.
- Secrets only in Replit Secrets, never in code.
