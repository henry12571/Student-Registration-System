import fs from 'fs';
import path from 'path';
import { env } from '../config/env';
import {
  AcademicYear,
  Application,
  AuditLog,
  Counter,
  Course,
  CourseRegistration,
  Department,
  Faculty,
  FeeStructure,
  Notification,
  Payment,
  Permission,
  Programme,
  Role,
  Semester,
  SemesterRegistration,
  Student,
  StudentDocument,
  SystemSetting,
  User
} from '../models';

export async function createDatabaseBackup(): Promise<{
  filename: string;
  filePath: string;
  sizeBytes: number;
  collectionCounts: Record<string, number>;
}> {
  if (!fs.existsSync(env.backupDir)) {
    fs.mkdirSync(env.backupDir, { recursive: true });
  }

  const [
    permissions,
    roles,
    users,
    faculties,
    departments,
    programmes,
    courses,
    academicYears,
    semesters,
    applications,
    students,
    semesterRegistrations,
    courseRegistrations,
    feeStructures,
    payments,
    studentDocuments,
    notifications,
    auditLogs,
    counters,
    systemSettings
  ] = await Promise.all([
    Permission.find().lean(),
    Role.find().lean(),
    User.find().select('-passwordHash -passwordResetTokenHash').lean(),
    Faculty.find().lean(),
    Department.find().lean(),
    Programme.find().lean(),
    Course.find().lean(),
    AcademicYear.find().lean(),
    Semester.find().lean(),
    Application.find().lean(),
    Student.find().lean(),
    SemesterRegistration.find().lean(),
    CourseRegistration.find().lean(),
    FeeStructure.find().lean(),
    Payment.find().lean(),
    StudentDocument.find().lean(),
    Notification.find().lean(),
    AuditLog.find().lean(),
    Counter.find().lean(),
    SystemSetting.find().lean()
  ]);

  const payload = {
    exportedAt: new Date().toISOString(),
    collections: {
      permissions,
      roles,
      users,
      faculties,
      departments,
      programmes,
      courses,
      academicYears,
      semesters,
      applications,
      students,
      semesterRegistrations,
      courseRegistrations,
      feeStructures,
      payments,
      studentDocuments,
      notifications,
      auditLogs,
      counters,
      systemSettings
    }
  };

  const collectionCounts = Object.fromEntries(
    Object.entries(payload.collections).map(([k, v]) => [k, v.length])
  );

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `ssrms-backup-${stamp}.json`;
  const filePath = path.join(env.backupDir, filename);

  const json = JSON.stringify(payload, null, 2);
  fs.writeFileSync(filePath, json, 'utf8');

  return {
    filename,
    filePath,
    sizeBytes: Buffer.byteLength(json, 'utf8'),
    collectionCounts
  };
}

export function listDatabaseBackups(): Array<{
  filename: string;
  sizeBytes: number;
  createdAt: Date;
}> {
  if (!fs.existsSync(env.backupDir)) return [];
  return fs
    .readdirSync(env.backupDir)
    .filter((f) => f.endsWith('.json'))
    .map((filename) => {
      const stats = fs.statSync(path.join(env.backupDir, filename));
      return {
        filename,
        sizeBytes: stats.size,
        createdAt: stats.mtime
      };
    })
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}
