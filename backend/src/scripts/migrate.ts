import {
  DEFAULT_ROLE_PERMISSIONS,
  PERMISSIONS,
  RoleName
} from '../config/constants';
import { connectDB, disconnectDB } from '../config/db';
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
import { DEFAULT_SETTINGS } from '../services/settingService';

const ROLE_DESCRIPTIONS: Record<RoleName, string> = {
  ADMIN: 'Full administrative access across users, roles, settings, academic setup, and reports',
  REGISTRAR: 'Reviews applications, manages student records, programmes, and semester registration approvals',
  FINANCE: 'Manages fee structures, records and verifies payments, and monitors outstanding balances',
  LECTURER: 'Views assigned courses and downloads approved class registration lists',
  STUDENT: 'Submits admission applications, registers for semester courses, uploads documents, and views fees'
};

export async function runMigrations(): Promise<void> {
  // 1. Sync indexes across all collections
  const models = [
    Permission,
    Role,
    User,
    Counter,
    SystemSetting,
    Faculty,
    Department,
    Programme,
    Course,
    AcademicYear,
    Semester,
    Application,
    Student,
    SemesterRegistration,
    CourseRegistration,
    FeeStructure,
    Payment,
    StudentDocument,
    Notification,
    AuditLog
  ];

  await Promise.all(models.map((m) => m.syncIndexes()));

  // 2. Seed/Update Permissions catalog
  for (const code of Object.values(PERMISSIONS)) {
    const [module] = code.split(':');
    await Permission.updateOne(
      { code },
      {
        $setOnInsert: {
          code,
          module: module.toUpperCase(),
          description: `Permission to ${code.replace(':', ' ')}`
        }
      },
      { upsert: true }
    );
  }

  // 3. Seed/Ensure Default Roles exist
  for (const [roleName, perms] of Object.entries(DEFAULT_ROLE_PERMISSIONS) as Array<
    [RoleName, string[]]
  >) {
    await Role.updateOne(
      { name: roleName },
      {
        $setOnInsert: {
          name: roleName,
          description: ROLE_DESCRIPTIONS[roleName],
          permissionCodes: perms,
          isSystem: true
        }
      },
      { upsert: true }
    );
  }

  // 4. Ensure default System Settings exist
  for (const setting of DEFAULT_SETTINGS) {
    await SystemSetting.updateOne(
      { key: setting.key },
      { $setOnInsert: setting },
      { upsert: true }
    );
  }
}

if (require.main === module) {
  connectDB()
    .then(() => runMigrations())
    .then(() => {
      console.log('MongoDB migrations & index sync completed successfully.');
      return disconnectDB();
    })
    .catch((err) => {
      console.error('Migration failed:', err);
      process.exit(1);
    });
}
