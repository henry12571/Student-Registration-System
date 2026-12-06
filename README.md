# Smart Student Registration Management System (SSRMS)

A full-stack, role-based university and college student registration management platform built with **React + TypeScript + Tailwind CSS**, **Node.js + Express + TypeScript**, and **MongoDB (Mongoose ODM)**.

## Key Capabilities
- **Role-Based Access Control (5 Roles + 25 Fine-Grained Permissions)**:
  - **System Administrator (`ADMIN`)**: User accounts, RBAC role-permission matrix, system settings, academic years/semesters, audit logs, and database backups.
  - **Registrar / Admissions Officer (`REGISTRAR`)**: Admission application review, document verification, automatic unique student registration number generation (`REG-YYYY-XXXX`), student records, academic programmes/courses, semester registration approval, and reports.
  - **Finance Officer (`FINANCE`)**: Programme fee structures, payment recording & verification workflow (`PENDING` -> `VERIFIED` / `REJECTED`), outstanding fee balances, and financial reports.
  - **Lecturer / Academic Staff (`LECTURER`)**: Assigned courses, live approved class rosters, and PDF/Excel class list exports.
  - **Student (`STUDENT`)**: Online admission application & status tracking, document uploads, prerequisite/capacity/fee-cleared semester course registration, official PDF registration confirmation & financial statements, and notifications.
- **Security & Compliance**:
  - `bcryptjs` password hashing (cost 12), signed JWT stored in `httpOnly` `SameSite=Lax` cookies (+ Bearer support), rate limiting, Helmet security headers, Zod input validation, magic-byte file verification, and immutable `AuditLog` trails.

## Quick Start
```bash
npm run install:all
npm run migrate
npm run seed
```
Run backend & frontend in two terminals:
```bash
npm run dev:backend
npm run dev:frontend
```
Open `http://localhost:5173`.

### Demo Accounts (Password: `Demo@2026!`)
| Role | Email |
|---|---|
| System Admin | `admin@ssrms.edu` |
| Registrar | `registrar@ssrms.edu` |
| Finance Officer | `finance@ssrms.edu` |
| Lecturer | `lecturer@ssrms.edu` |
| Admitted Student | `student@ssrms.edu` |
| Pending Applicant | `applicant@ssrms.edu` |

## Documentation
- [System Architecture](docs/ARCHITECTURE.md)
- [Database Schema & MongoDB Design](docs/DATABASE_SCHEMA.md)
- [API Documentation](docs/API_DOCUMENTATION.md)
- [Installation Guide](docs/INSTALLATION_GUIDE.md)
- [Deployment Guide](docs/DEPLOYMENT_GUIDE.md)
- [Testing Documentation](docs/TESTING_DOCUMENTATION.md)
- [Administrator User Guide](docs/ADMIN_USER_GUIDE.md)
