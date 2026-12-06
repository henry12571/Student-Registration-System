# API Documentation — SSRMS (`/api/v1`)

All endpoints return JSON in the shape:
- Success: `{ "success": true, "data": ... }`
- Error: `{ "success": false, "error": { "code": "...", "message": "...", "details": [...] } }`

Authentication uses an `httpOnly` cookie (`ssrms_token`) and/or `Authorization: Bearer <token>` header.

## 1. Authentication (`/api/v1/auth`)
- `POST /register` — Self-register a `STUDENT` account.
- `POST /login` — Authenticate with `{ email, password }`; returns `{ token, user, student }`.
- `POST /logout` — Clear session cookie & log audit event.
- `GET /me` — Get current authenticated user, permissions, and linked student profile.
- `POST /change-password` — Update password for authenticated user.
- `POST /forgot-password` — Generate 30-minute reset token.
- `POST /reset-password` — Reset password using `{ token, newPassword }`.

## 2. Administration (`/api/v1/admin`)
- `GET /users`, `POST /users`, `PATCH /users/:id` — Manage staff/student accounts (`users:manage`).
- `GET /roles`, `PUT /roles/:id/permissions` — Inspect & configure RBAC permissions (`roles:manage`).
- `GET /settings`, `PUT /settings` — Read/update configurable university rules (`settings:manage`).
- `GET /audit-logs` — Paginated, filterable security & administrative audit trail (`audit:view`).
- `GET /backups`, `POST /backups`, `GET /backups/:filename/download` — Create, list, and download MongoDB JSON snapshots (`backup:manage`).

## 3. Academic Management (`/api/v1/academic`)
- `GET /faculties`, `POST /faculties`, `PATCH /faculties/:id`
- `GET /departments`, `POST /departments`, `PATCH /departments/:id`
- `GET /programmes`, `POST /programmes`, `PATCH /programmes/:id`
- `GET /courses`, `POST /courses`, `PATCH /courses/:id`
- `GET /academic-years`, `POST /academic-years`, `PATCH /academic-years/:id`
- `GET /semesters`, `POST /semesters`, `PATCH /semesters/:id`
- `GET /lecturers` — List active lecturers.
- `GET /lecturer/courses` — Courses assigned to authenticated lecturer with enrollment counts.
- `GET /lecturer/courses/:courseId/classlist` — Approved student class roster for a course.

## 4. Admissions (`/api/v1/applications`)
- `GET /` — List applications (own for students; searchable/paginated all for Registrar/Admin).
- `GET /:id` — Inspect application details and attached documents.
- `POST /` — Create draft application (duplicate user/national ID prevented).
- `PATCH /:id` — Edit draft/rejected application.
- `POST /:id/submit` — Submit application for Registrar review.
- `POST /:id/review` — `{ decision: "UNDER_REVIEW" | "APPROVED" | "REJECTED", reviewNotes }` (`applications:review`). Approving atomically generates a unique `REG-YYYY-XXXX` number and creates the `Student` profile.

## 5. Student Records (`/api/v1/students`)
- `GET /` — Search/filter/paginate student directory (`students:view_all`).
- `GET /me`, `PATCH /me` — Student views own profile or updates permitted contact info (`phone`, `physicalAddress`, `emergencyContact`).
- `GET /:id`, `PATCH /:id` — Staff view/update full student academic record (`students:manage`).

## 6. Semester Registration (`/api/v1/registrations`)
- `GET /eligible-courses` — Available semester courses annotated with prerequisite, capacity, duplicate, and fee clearance status.
- `GET /` — Student's registration history or Registrar's approval queue.
- `POST /` — Submit `{ semesterId, courseIds }` enforcing deadlines, fee clearance, prerequisites, capacity, credit limits, and duplicate prevention.
- `POST /:id/drop-course` — Drop a course before the add/drop deadline.
- `POST /:id/approve` — Registrar approves (assigns `CONF-YYYY-XXXX`) or rejects registration.
- `GET /:id/confirmation-pdf` — Stream official PDF Registration Confirmation.

## 7. Finance (`/api/v1/finance`)
- `GET /fee-structures`, `POST /fee-structures`
- `GET /summary?studentId=...&semesterId=...` — Itemized fee totals, verified payments, pending payments, balance, and clearance %.
- `GET /payments`, `POST /payments` — Record payment (always created as `PENDING`).
- `POST /payments/:id/verify`, `POST /payments/:id/reject` — Finance Officer payment verification.
- `GET /outstanding-balances` — List active students with balances > 0.
- `GET /statement-pdf` — Download official PDF Financial Statement.

## 8. Documents, Notifications & Reports
- `GET /api/v1/documents`, `POST /api/v1/documents/upload`, `GET /api/v1/documents/:id/file`, `POST /api/v1/documents/:id/review`, `DELETE /api/v1/documents/:id`
- `GET /api/v1/notifications`, `PATCH /api/v1/notifications/:id/read`, `POST /api/v1/notifications/read-all`, `POST /api/v1/notifications/broadcast`
- `GET /api/v1/reports/dashboard`, `GET /api/v1/reports/registrations/pdf`, `GET /api/v1/reports/registrations/excel`, `GET /api/v1/reports/outstanding-fees/excel`, `GET /api/v1/reports/classlist/:courseId/:format`
