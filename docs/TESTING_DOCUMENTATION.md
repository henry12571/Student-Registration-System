# Testing Documentation — SSRMS

## 1. Automated Test Suite
The backend uses **Vitest** and **Supertest** against a dedicated isolated MongoDB test database (`mongodb://127.0.0.1:27017/ssrms_test_suite`, configurable via `MONGO_URI_TEST`).

Run the suite:
```bash
npm test
```

## 2. Test Coverage Areas (`backend/tests/ssrms.test.ts`)
1. **Authentication & Validation**:
   - Student self-registration, strong password policy enforcement, duplicate email rejection (`409`).
   - Forgot-password / reset-password token lifecycle and login verification.
2. **Role-Based Access Control (RBAC) & Privacy**:
   - Unauthenticated access rejected (`401`).
   - Students blocked from administrative, application review, and payment verification endpoints (`403`).
   - Student record privacy isolation: Student A cannot inspect Student B's profile (`403`).
3. **Admissions & Unique Registration Number Generation**:
   - Draft creation, duplicate National ID/applicant prevention (`409`), submission, and Registrar approval generating a unique `REG-YYYY-XXXX` number.
4. **Financial Verification Integrity**:
   - Student-submitted payments default to `PENDING` (never falsely verified).
   - Semester registration blocked (`402`) until verified payments satisfy `minFeeClearancePercent`.
   - Finance Officer verification updates clearance status.
5. **Semester Registration Business Rules**:
   - Registration deadline enforcement.
   - Course prerequisite enforcement (`PREREQUISITE_NOT_MET`).
   - Duplicate course registration rejection.
   - Course capacity enforcement across multiple students (`COURSE_FULL`).
   - Registrar approval assigning `CONF-YYYY-XXXX` and generating valid PDF (`%PDF`) confirmation.
6. **File Security, Analytics & Backups**:
   - Spoofed file upload magic-byte rejection (`INVALID_FILE_SIGNATURE`).
   - Live dashboard statistics aggregation, Excel export generation, and database backup creation/listing.

## 3. Typechecking & Build Verification
- Backend typecheck & compile: `npm --prefix backend run build`
- Frontend typecheck & Vite production bundle: `npm --prefix frontend run build`
