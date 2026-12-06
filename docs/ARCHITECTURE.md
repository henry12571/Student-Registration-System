# System Architecture — Smart Student Registration Management System (SSRMS)

## 1. Overview
The **Smart Student Registration Management System (SSRMS)** is a full-stack, role-based university registration and academic administration platform built with **React + TypeScript + Tailwind CSS** on the frontend, **Node.js + Express + TypeScript** on the backend, and **MongoDB** (via **Mongoose ODM**) as the primary database.

## 2. Architectural Principles
1. **Clean Layered Backend Architecture**:
   - **Routes (`src/routes/`)**: Express routers mapping versioned REST endpoints (`/api/v1/...`), attaching authentication, RBAC permissions, rate limiters, and Zod validation middlewares.
   - **Middleware (`src/middleware/`)**: JWT/httpOnly cookie session authentication, fine-grained permission enforcement, request validation, secure file upload filtering, audit trail logging, and centralized error handling.
   - **Services (`src/services/`)**: Pure business logic, database transactions/atomic operations, registration number generation, prerequisite/capacity/deadline/fee-clearance validation, PDF/Excel report generation, and notifications.
   - **Models (`src/models/`)**: Normalized MongoDB collections with strict Mongoose schemas, unique constraints, compound indexes, and referential ObjectId links.
2. **Modular Frontend SPA Architecture**:
   - **API Client (`src/lib/api.ts`)**: Typed `fetch` wrapper with automatic cookie credentials, JSON/blob handling, and normalized error propagation.
   - **Auth & Theme Contexts (`src/context/`)**: Persistent session management, role-aware routing, and light/dark theme persistence.
   - **Role-Specific Dashboards & Shared Modules (`src/pages/`, `src/components/`)**: Dedicated dashboards for System Admin, Registrar/Admissions Officer, Finance Officer, Lecturer, and Student, backed by real API queries and mutations.
3. **Security-First Design**:
   - Argon2/bcrypt (`bcryptjs` / `argon2`) password hashing (using `bcryptjs` with cost factor 12 for cross-platform reliability on Windows & Linux without native build issues).
   - Signed JWT stored in `httpOnly`, `SameSite=Lax` cookies (with Bearer fallback for API clients).
   - Fine-grained permission matrix checked server-side on every protected endpoint.
   - Ownership checks ensuring Students can only access/modify their own applications, registrations, payments, documents, and notifications.
   - Strict MIME-type + magic-byte/extension validation and randomized storage names for uploads; files served only through authenticated authorization-checked endpoints (never exposed directly as a public static directory).
   - Rate limiting on authentication and sensitive mutation endpoints.
   - Comprehensive Audit Log collection recording all critical administrative, admission, registration, and financial actions.

## 3. High-Level Component Diagram

```
+-------------------------------------------------------------------+
|                        Frontend (React + Vite)                    |
|  - Role Dashboards (Admin, Registrar, Finance, Lecturer, Student) |
|  - Admission Wizard  - Course Registration  - Fee & Payments      |
|  - Document Center   - Notification Center  - PDF/Excel Exports   |
+---------------------------------+---------------------------------+
                                  | HTTPS / REST JSON & File Streams
                                  v
+-------------------------------------------------------------------+
|                   Backend API (Express + TypeScript)              |
|  [Helmet + CORS + RateLimiter + CookieParser + Zod Validation]    |
|  [JWT Auth Middleware] -> [RBAC Permission Middleware]            |
|  [Services: Admission, Registration, Academic, Finance, Reports]  |
+---------------------------------+---------------------------------+
                                  | Mongoose ODM
                                  v
+-------------------------------------------------------------------+
|                        MongoDB Database (8.x)                     |
|  Users, Roles, Permissions, Faculties, Departments, Programmes,   |
|  Courses, AcademicYears, Semesters, Applications, Students,       |
|  SemesterRegistrations, CourseRegistrations, FeeStructures,       |
|  Payments, StudentDocuments, Notifications, AuditLogs, Counters,  |
|  SystemSettings                                                   |
+-------------------------------------------------------------------+
```

## 4. Critical Workflows

### 4.1 Online Admission & Registration Number Generation
1. Prospective student creates an account (assigned `STUDENT` role) and logs in.
2. Student fills the multi-step Admission Application (personal info, contact info, emergency contact, previous qualifications, programme selection) and uploads required documents (passport photo, ID, academic certificates/transcripts).
3. Duplicate application check prevents multiple active/approved applications for the same user or national ID in the same intake.
4. Registrar/Admissions Officer reviews application and attached documents.
5. On **Approval**:
   - Inside a transaction (or atomic sequence + rollback guard on standalone MongoDB):
   - Atomic `Counter` increments to produce a guaranteed-unique Registration Number (e.g., `REG-2026-0001`).
   - `Student` record is created linked to `User`, `Application`, `Programme`, `Faculty`, `Department`.
   - `Application` status transitions to `APPROVED` with `reviewedBy`, `reviewedAt`, and `generatedRegistrationNumber`.
   - In-app `Notification` and `AuditLog` entries are recorded.

### 4.2 Semester Course Registration Workflow
1. Admin/Registrar configures `AcademicYear`, `Semester` (with `registrationDeadline` and `registrationOpen`), `Programme`, `Course` (capacity & `prerequisiteIds`), and `FeeStructure`.
2. Student selects an open semester and browses eligible courses.
3. Server validates every business rule before committing registration:
   - Student academic status is `ACTIVE`.
   - Current date is before or on `registrationDeadline` and `registrationOpen === true`.
   - Fee clearance meets configured threshold (`minFeeClearancePercent`, e.g., 50% of semester fees verified).
   - No duplicate `CourseRegistration` for `(studentId, courseId, semesterId)`.
   - All `course.prerequisiteIds` exist in `student.completedCourseIds`.
   - Current active enrollments in `(courseId, semesterId)` < `course.capacity`.
   - Total credits <= configured `maxCreditsPerSemester`.
4. Upon submission/approval, `SemesterRegistration` receives a unique `confirmationNumber` (`CONF-2026-0001`) and student can immediately download an official **PDF Registration Confirmation**.

### 4.3 Financial Verification Workflow
- Fee structures define tuition, registration, technology, library, and exam charges per Programme + Academic Year + Semester.
- Students or Finance Officers may submit payment records (method, reference number, amount).
- **Business Rule**: All newly submitted payments start as `PENDING` (unless recorded and verified simultaneously by an authorized Finance Officer with explicit verification action). No payment is ever marked successful/verified without Finance Officer or System Admin verification.
- Verified payments automatically update the student's paid total, outstanding balance, and fee clearance eligibility.
