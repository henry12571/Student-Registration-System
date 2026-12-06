# Administrator & Staff User Guide — SSRMS

## 1. System Administrator Workflow
- **Manage Users & Roles**: Open **System Administration -> User Accounts** to create Registrar, Finance, Lecturer, or Student accounts, or activate/deactivate access. Use **Roles & Permissions** to customize capability codes per role.
- **Configure Registration Rules**: Under **System Administration -> System Settings**, configure:
  - `institutionName`, `institutionEmail`, `institutionAddress`
  - `registrationNumberPrefix` (e.g., `REG`)
  - `minFeeClearancePercent` (percentage of semester fees required before course registration)
  - `minCreditsPerSemester` and `maxCreditsPerSemester`
- **Audit Trail & Backups**: Monitor all logins, approvals, payment verifications, and record changes in **Audit Trail**. Create and download full MongoDB snapshots in **Database Backups**.

## 2. Registrar / Admissions Officer Workflow
1. **Academic Setup (`Academics & Courses`)**: Create Faculties, Departments, Programmes, and Courses (including credit units, capacities, assigned lecturers, and prerequisites). Configure Academic Years and Semesters with registration deadlines and toggle `Open Reg` / `Close Reg`.
2. **Review Admissions (`Admissions`)**: Filter pending applications, click **Inspect** to review biodata, qualifications, and uploaded documents, then click **Approve & Generate Reg No.** or **Reject Application**.
3. **Approve Semester Registrations (`Semester Registration`)**: Verify student course loads and fee clearance badges, then click **Approve** to issue an official Confirmation Number.

## 3. Finance Officer Workflow
1. **Fee Structures (`Finance & Fees -> Fee Structures`)**: Define tuition, registration, technology, exam, and library fees per programme, academic year, and semester.
2. **Verify Payments (`Finance & Fees -> Payments & Verification`)**: Review pending receipts submitted by students or cashiers and click **Verify** (or **Reject** with reason).
3. **Outstanding Balances**: Monitor students with unpaid balances and export Excel reports.

## 4. Lecturer Workflow
- Open **Academics & Courses** to view assigned courses, inspect approved student class rosters, and download official class lists in **PDF** or **Excel**.

## 5. Student Workflow
1. Sign up and submit an online application in **Admissions**, and upload ID, passport photo, and certificates in **Documents**.
2. Once approved, view your Registration Number on the **Dashboard**.
3. Submit tuition payments in **Finance & Fees** and wait for Finance verification.
4. Register for eligible courses in **Semester Registration** and download your official **Registration Confirmation PDF**.
