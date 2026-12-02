# Wedding Guest Access System — Implementation Roadmap

## 1. Selected Technology Stack

| Area | Technology | Purpose |
|---|---|---|
| Frontend | Next.js + TypeScript | Admin dashboard, officer scanner, guest card page |
| UI | Tailwind CSS + shadcn/ui | Responsive components and consistent styling |
| Data fetching | TanStack Query | API state, caching, loading and retry states |
| Forms | React Hook Form + Zod | Client-side forms and validation |
| QR scanning | ZXing or `html5-qrcode` | Mobile-browser camera scanning |
| Card editor | Konva.js or Fabric.js | Position name, QR and reference on a card background |
| Backend | Laravel | REST API, authorization and business rules |
| Authentication | Laravel Sanctum | Authentication for administrators and officers |
| Database | PostgreSQL | Transactional application data and concurrency control |
| Queue | Redis + Laravel Horizon | Imports and bulk card generation |
| Spreadsheet handling | Laravel Excel | XLSX/CSV import and report export |
| Image generation | Intervention Image / Imagick | Server-side PNG invitation generation |
| PDF generation | Browsershot | Individual and combined PDF generation |
| Object storage | Cloudflare R2 or Amazon S3 | Backgrounds, generated cards and bulk downloads |
| Local development | Docker Compose | Next.js, Laravel, PostgreSQL and Redis services |
| Testing | Pest/PHPUnit + Playwright | Backend, concurrency and end-to-end testing |

## 2. Application Boundaries

| Application | Responsibility | Must not be responsible for |
|---|---|---|
| Next.js frontend | User interface, camera access, form validation and displaying API results | Deciding whether admission is valid or enforcing single admission |
| Laravel backend | Authentication, authorization, validation, imports, card generation and admission rules | Trusting frontend state for security decisions |
| PostgreSQL | Durable records, event isolation and single-admission constraint | Temporary job progress |
| Redis workers | Long-running imports, exports and card-generation jobs | Being the source of truth for admissions |
| Object storage | Private card artwork, event media and ZIP/PDF files | Publicly exposing the complete guest list |

## 3. Decisions Required Before Development

| Priority | Decision | Suggested MVP choice | Status |
|---|---|---|---|
| P0 | Support multiple events? | Yes; scope all records and permissions to an event | Pending approval |
| P0 | Authentication method | Email/password for administrators and officers | Pending approval |
| P0 | Invitation capacity | Exactly one person per invitation | Defined by BRD |
| P0 | Re-entry | Not permitted | Defined by BRD |
| P0 | Offline admission | Not supported; show a clear retry state | Defined by BRD |
| P0 | QR identity assurance | First valid admission wins; QR does not prove identity | Defined by BRD |
| P1 | Card layouts | One configurable template per event | Pending approval |
| P1 | Guest fields | Name required; phone, category and table optional | Defined by BRD |
| P1 | Bulk formats | ZIP of PNG/PDF cards; combined PDF optional | Pending approval |
| P1 | Data retention | Configure deletion/retention period per deployment | Pending approval |

Development should begin after all P0 decisions are confirmed.

## 4. Recommended Build Order

| Order | Phase | Backend work | Frontend work | Completion check |
|---:|---|---|---|---|
| 1 | Project foundation | Create Laravel API; configure PostgreSQL, Redis, storage, queues, CORS and environment validation | Create Next.js app; configure UI system, API client and environment validation | Both applications run locally and Next.js can call `/api/health` |
| 2 | Authentication and roles | Sanctum authentication, users, roles, event assignments, policies and middleware | Login, logout, protected layouts and role-aware navigation | Each role can access only its permitted screens and events |
| 3 | Event management | Event CRUD, lifecycle statuses, media upload and capacity | Event list, create/edit forms and event switcher | Admin can create, edit, activate, complete and cancel an event |
| 4 | Guest management | Invitee CRUD, cancellation, duplicate detection and filtering | Guest list, manual add/edit, search, filters and cancellation | Admin can manage guests without using a spreadsheet |
| 5 | Spreadsheet import | Upload, parse, validate, preview, confirm and queue import | Import wizard with row errors, duplicates and confirmation | Valid rows import and invalid rows remain clearly reported |
| 6 | Invitations and QR | Create unique references, generate random tokens, store token hashes and provide verification endpoint | Invitation status and individual generation controls | Every guest gets a distinct QR without personal data in it |
| 7 | Template and cards | Store template coordinates; generate PNG/PDF; private storage and signed guest links | Card template editor, preview and guest download page | Generated card has the correct guest, event, reference and scannable QR |
| 8 | Bulk generation | Queued batch generation, progress, failure tracking, ZIP and combined PDF | Bulk selection, progress display, retry and download actions | Large batches complete without blocking an HTTP request |
| 9 | QR verification | Token lookup, event validation and eligibility response | Mobile scanner, permission handling and verification result | Valid, used, cancelled, invalid and wrong-event scans are distinguished |
| 10 | Atomic admission | Transactional admission service, unique constraint, idempotency and attempt logging | Explicit confirmation, success/denial states and retry reconciliation | Two concurrent requests produce exactly one admission |
| 11 | Manual admission | Search endpoint using the same admission service as QR | Search by name, reference or phone; guest selection | Manual and QR admission enforce identical rules |
| 12 | Dashboard and reports | Metrics endpoints, CSV/XLSX exports and audit queries | Dashboard cards, recent admissions, breakdowns and export controls | Dashboard and exports match database admission records |
| 13 | Hardening and release | Rate limits, backups, monitoring, retention, security review and deployment | Accessibility, responsive testing and production error states | UAT checklist passes on supported mobile browsers |

## 5. Database Tables

| Table | Important columns | Key constraints and notes |
|---|---|---|
| `users` | `id`, `name`, `email`, `password`, `platform_role`, timestamps | Unique email; platform administrator role only when required |
| `events` | `id`, `name`, `couple_names`, `starts_at`, `venue`, `status`, `capacity`, `banner_path`, timestamps | Status: draft, active, completed or cancelled |
| `event_users` | `event_id`, `user_id`, `role`, `entrance`, `revoked_at` | Unique event/user pair; roles: event administrator or access officer |
| `invitees` | `id`, `event_id`, `full_name`, `phone`, `category`, `table_number`, `status`, timestamps | Index event/name, event/phone and event/status |
| `invitations` | `id`, `event_id`, `invitee_id`, `reference`, `token_hash`, `encrypted_token`, `status`, `card_path`, timestamps | Unique invitee/event and reference; token hash must be unique |
| `admissions` | `id`, `event_id`, `invitation_id`, `officer_id`, `method`, `entrance`, `admitted_at`, `idempotency_key` | **Unique `invitation_id`**; optionally unique officer/idempotency key |
| `admission_attempts` | `id`, `event_id`, `invitation_id`, `officer_id`, `method`, `outcome`, `reason`, `entrance`, `created_at` | Record successful and rejected attempts |
| `card_templates` | `id`, `event_id`, `background_path`, `layout_json`, `version`, timestamps | Store coordinates, fonts, colours and output dimensions |
| `import_jobs` | `id`, `event_id`, `created_by`, `file_path`, `status`, `summary_json`, timestamps | Tracks preview, confirmation, processing and completion |
| `import_rows` | `id`, `import_job_id`, `row_number`, `data_json`, `status`, `errors_json`, `duplicate_of` | Allows review of valid, invalid and suspected duplicate rows |
| `generation_jobs` | `id`, `event_id`, `created_by`, `type`, `status`, `total`, `completed`, `failed`, `output_path` | Supports progress and failure feedback |
| `audit_logs` | `id`, `event_id`, `actor_id`, `action`, `entity_type`, `entity_id`, `metadata_json`, `created_at` | Append-only administrative audit trail |

All event-owned queries must be scoped by `event_id` and checked against the authenticated user's active `event_users` membership.

## 6. Initial API Plan

All endpoints should be versioned under `/api/v1`.

| Area | Method and endpoint | Allowed roles | Purpose |
|---|---|---|---|
| Authentication | `POST /auth/login` | Public | Authenticate a staff user |
| Authentication | `POST /auth/logout` | Staff | End the current session |
| Authentication | `GET /auth/me` | Staff | Return user and assigned events |
| Events | `GET /events` | Platform/event admin | List accessible events |
| Events | `POST /events` | Platform admin | Create an event |
| Events | `PATCH /events/{event}` | Platform/event admin | Update an authorised event |
| Guests | `GET /events/{event}/invitees` | Event admin/officer* | Search and filter guests |
| Guests | `POST /events/{event}/invitees` | Event admin | Add a guest manually |
| Guests | `PATCH /events/{event}/invitees/{invitee}` | Event admin | Edit or cancel a guest |
| Imports | `POST /events/{event}/imports` | Event admin | Upload and validate a spreadsheet |
| Imports | `GET /events/{event}/imports/{import}` | Event admin | Get preview or job progress |
| Imports | `POST /events/{event}/imports/{import}/confirm` | Event admin | Confirm valid rows for import |
| Invitations | `POST /events/{event}/invitations/generate` | Event admin | Generate selected invitations/cards |
| Invitations | `GET /events/{event}/generation-jobs/{job}` | Event admin | Read generation progress |
| Guest card | `GET /cards/{privateToken}` | Public with secure token | View/download one guest's card |
| Verification | `POST /events/{event}/verification/qr` | Event admin/officer | Validate a QR without admitting |
| Verification | `GET /events/{event}/verification/search` | Event admin/officer | Find a guest by name, reference or phone |
| Admission | `POST /events/{event}/admissions` | Event admin/officer | Atomically admit by QR or manual selection |
| Dashboard | `GET /events/{event}/dashboard` | Event admin | Return attendance metrics |
| Reports | `GET /events/{event}/reports/admissions` | Event admin | Download authorised CSV/XLSX report |
| Officers | `GET /events/{event}/officers` | Event admin | List assigned officers |
| Officers | `POST /events/{event}/officers` | Event admin | Invite or assign an officer |
| Officers | `DELETE /events/{event}/officers/{user}` | Event admin | Revoke event access |

\* Officers may receive only the limited fields needed for verification and must not receive a downloadable full guest list.

## 7. Admission Transaction — Critical Rule

| Step | Backend action | Failure result |
|---:|---|---|
| 1 | Authenticate the officer and verify active event membership | Return `403` |
| 2 | Resolve QR token or selected invitation inside the requested event | Return invalid or wrong-event result |
| 3 | Begin a PostgreSQL transaction | Return retryable server error if unavailable |
| 4 | Lock the invitation row and re-check event, invitation and invitee status | Deny cancelled/ineligible invitation |
| 5 | Check for an existing admission | Deny and return the original admission details |
| 6 | Insert admission using the unique `invitation_id` constraint | A concurrent duplicate is denied |
| 7 | Record the attempt/audit information | Preserve outcome and reason |
| 8 | Commit and return the authoritative result | Frontend displays success only after this response |

The `Idempotency-Key` request header should be required for admission confirmation. Retrying the same request must return its original result rather than creating a new action.

## 8. Frontend Routes

| Route | Audience | Purpose |
|---|---|---|
| `/login` | Staff | Authentication |
| `/events` | Administrators | Accessible events and event creation |
| `/events/[eventId]/dashboard` | Event administrators | Attendance overview |
| `/events/[eventId]/guests` | Event administrators | Guest management |
| `/events/[eventId]/guests/import` | Event administrators | Spreadsheet import wizard |
| `/events/[eventId]/cards` | Event administrators | Card generation and downloads |
| `/events/[eventId]/template` | Event administrators | Invitation card template editor |
| `/events/[eventId]/officers` | Event administrators | Officer assignments and entrances |
| `/events/[eventId]/reports` | Event administrators | Reports and exports |
| `/events/[eventId]/scan` | Access officers | Camera scanning and admission |
| `/events/[eventId]/search` | Access officers | Manual guest search and admission |
| `/card/[privateToken]` | Guest | Private invitation view and download |

## 9. MVP User Stories and Definition of Done

| ID | User story | Definition of done |
|---|---|---|
| US-01 | As a platform admin, I can create and manage events | Event lifecycle actions are authorised, validated and audited |
| US-02 | As an event admin, I can import guests | Preview separates valid, invalid and duplicate rows before confirmation |
| US-03 | As an event admin, I can manage guests manually | Add, edit, cancel and search work within the selected event only |
| US-04 | As an event admin, I can configure a card | Name, QR and reference positions are saved and previewed correctly |
| US-05 | As an event admin, I can generate cards | Individual and bulk jobs create distinct, scannable cards |
| US-06 | As a guest, I can open my private card link | No login is required and no other guest's data is exposed |
| US-07 | As an officer, I can verify a QR | Eligibility is shown before an explicit confirmation action |
| US-08 | As an officer, I can find a guest manually | Matching names include enough details to choose the correct record |
| US-09 | As an officer, I can admit an eligible guest once | Only one concurrent or cross-method admission can succeed |
| US-10 | As an event admin, I can monitor attendance | Dashboard data refreshes and agrees with stored admissions |
| US-11 | As an event admin, I can export a report | Export includes the required guest, admission, officer and entrance fields |
| US-12 | As an administrator, I can review activity | Successful and rejected attempts include actor, event, time and reason |

## 10. Test Checklist

| Category | Required test |
|---|---|
| Import | Valid CSV and XLSX rows import successfully |
| Import | Missing names, malformed rows and suspected duplicates are reported |
| Event isolation | Users cannot access guests, cards or reports from an unassigned event |
| Permissions | Officers cannot edit guests, reset admissions or export the full list |
| QR security | QR contains an unpredictable token and no personal information |
| Cards | Generated PNG/PDF contains the right guest and a reliably scannable QR |
| Admission | Valid unused invitation can be admitted after confirmation |
| Admission | Previously used, cancelled, invalid and wrong-event invitations are denied |
| Concurrency | Two simultaneous admission requests create exactly one admission record |
| Cross-method | QR after manual admission, and manual after QR admission, are denied |
| Idempotency | Retrying after a lost response returns the existing result |
| Connectivity | Network failure never displays a false admission success |
| Reporting | Dashboard and exported totals equal database records |
| Mobile | Camera and manual fallback work on supported Android and iOS browsers |

## 11. Suggested Delivery Milestones

| Milestone | Includes | Indicative duration |
|---|---|---:|
| M1 — Foundation | Architecture, environments, authentication, roles and event management | 4–6 working days |
| M2 — Guest data | Manual guest management and spreadsheet import | 3–4 working days |
| M3 — Invitations | QR tokens, template editor, card generation and downloads | 4–6 working days |
| M4 — Venue access | Scanner, search, atomic admission and attempt logging | 3–4 working days |
| M5 — Operations | Dashboard, reports, audit, security hardening and deployment | 4–5 working days |

Total: approximately **18–25 working days** for one experienced developer, subject to design approval, infrastructure setup and UAT feedback.

## 12. First Development Sprint

Start with these tasks in order:

| Order | Task | Deliverable |
|---:|---|---|
| 1 | Confirm the P0 product decisions in section 3 | Approved MVP scope |
| 2 | Create `frontend` and `backend` applications | Running Next.js and Laravel projects |
| 3 | Add Docker services for PostgreSQL and Redis | Reproducible local environment |
| 4 | Define the API error and response format | Shared frontend/backend contract |
| 5 | Implement users, events and event-user migrations | Core database structure |
| 6 | Implement Sanctum authentication and event authorization policies | Secure login and event isolation |
| 7 | Implement event CRUD endpoints | Tested event API |
| 8 | Build login, protected layout and event screens in Next.js | First complete vertical feature |
| 9 | Add backend feature tests and a basic Playwright flow | Automated foundation for later work |

Do not begin QR admission from the frontend first. Establish event isolation, authorization and the transactional backend model before building the scanner workflow.
