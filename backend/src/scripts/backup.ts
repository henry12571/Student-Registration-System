import { connectDB, disconnectDB } from '../config/db';
import { createDatabaseBackup } from '../services/backupService';

connectDB()
  .then(() => createDatabaseBackup())
  .then((res) => {
    console.log('Backup created:', res.filename, `(${res.sizeBytes} bytes)`);
    return disconnectDB();
  })
  .catch((err) => {
    console.error('Backup failed:', err);
    process.exit(1);
  });
