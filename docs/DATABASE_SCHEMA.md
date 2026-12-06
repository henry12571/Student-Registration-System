# Database Design & MongoDB Schema — SSRMS

## 1. Design Strategy
Although MongoDB is a document database, SSRMS implements a **strictly normalized relational model** across 17+ collections using Mongoose schemas, explicit `ObjectId` foreign-key references, unique compound indexes, and server-side referential integrity checks.

> **Note on Transactions & Migrations**:
> - A `runInTransaction` utility automatically uses MongoDB multi-document ACID sessions (`session.withTransaction`) when connected to a Replica Set / Atlas cluster, and falls back gracefully with atomic conditional updates + compensating rollback when running on a standalone local `mongod` instance.
> - Schema initialization, index synchronization, and seed scripts live in `backend/src/scripts/` (acting as repeatable MongoDB migrations + demo dataset seeders).

## 2. Collections & Relationships

| # | Collection | Purpose | Key Unique / Compound Indexes |
|---|---|---|---|
| 1 | `users` | Authentication accounts & role assignment | `email` (unique) |
| 2 | `roles` | RBAC roles (`ADMIN`, `REGISTRAR`, `FINANCE`, `LECTURER`, `STUDENT`) | `name` (unique) |
| 3 | `permissions` | Fine-grained capability codes (`module:action`) | `code` (unique) |
| 4 | `faculties` | Academic faculties / schools | `code` (unique), `name` (unique) |
| 5 | `departments` | Academic departments belonging to a Faculty | `code` (unique), `{ facultyId, name }` |
| 6 | `programmes` | Degree/diploma programmes under Faculty & Dept | `code` (unique) |
| 7 | `courses` | Course units with credit units, capacity, lecturer, prerequisites | `code` (unique) |
| 8 | `academicyears` | Academic years (e.g., `2026/2027`) | `label` (unique) |
| 9 | `semesters` | Semesters within an Academic Year + deadlines | `{ academicYearId, semesterNumber }` (unique) |
| 10 | `applications` | Online admission applications & review status | `applicationNumber` (unique), `{ userId, intakeAcademicYearId, programmeId }` |
| 11 | `students` | Centralized student biodata & academic profile | `registrationNumber` (unique), `userId` (unique), `email` (unique) |
| 12 | `semesterregistrations` | Per-semester registration header & confirmation | `{ studentId, semesterId }` (unique), `confirmationNumber` (sparse unique) |
| 13 | `courseregistrations` | Individual course enrollments per semester | `{ studentId, courseId, semesterId }` (unique) |
| 14 | `feestructures` | Tuition & fee breakdowns per programme/year/sem | `{ programmeId, academicYearId, semesterNumber }` (unique) |
| 15 | `payments` | Student fee payments & verification workflow | `receiptNumber` (unique), `referenceNumber` (sparse unique) |
| 16 | `studentdocuments` | Uploaded admission/academic documents & review state | `storedFilename` (unique), `{ studentId, documentType }` |
| 17 | `notifications` | In-system notification center messages | `{ recipientUserId, isRead, createdAt }` |
| 18 | `auditlogs` | Immutable security & administrative audit trail | `{ createdAt: -1 }`, `{ actorUserId, entityType }` |
| 19 | `counters` | Atomic sequence generators for Reg/App/Receipt numbers | `key` (unique) |
| 20 | `systemsettings` | Configurable institution & business rule settings | `key` (unique) |

## 3. Referential Integrity Diagram

```
Role 1---* User 1---0..1 Student
                     |
Faculty 1---* Department 1---* Programme 1---* Student
    |              |               |
    +--------------+---* Course    +---* FeeStructure
                           |
AcademicYear 1---* Semester +---* SemesterRegistration 1---* CourseRegistration
                                         |
User (Applicant) 1---* Application ------+---* Payment
Student 1---* StudentDocument
User 1---* Notification
User 1---* AuditLog
```

## 4. Key Assumptions & Business Constraints
- **Duplicate Prevention**:
  - `users.email` is unique and normalized lowercase.
  - `students.registrationNumber` is unique and generated atomically via `Counters` (`findOneAndUpdate` with `$inc: { seq: 1 }`).
  - `courseregistrations` enforces unique `{ studentId, courseId, semesterId }`; re-registering a previously `DROPPED` course reactivates the existing document only after re-checking capacity, prerequisites, and deadlines.
- **Payment Integrity**:
  - `payments.status` defaults to `PENDING`. Only `FINANCE` or `ADMIN` can invoke `/payments/:id/verify` or `/payments/:id/reject`.
- **Configurable Rules (`SystemSetting`)**:
  - `institutionName`, `institutionCode`, `registrationNumberPrefix`, `minFeeClearancePercent` (default `50`), `maxCreditsPerSemester` (default `24`), `allowStudentPaymentSubmission` (default `true`).
