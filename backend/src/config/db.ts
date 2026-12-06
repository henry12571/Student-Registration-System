import mongoose, { ClientSession } from 'mongoose';
import { env } from './env';

let supportsTransactionsCache: boolean | null = null;

export async function connectDB(uri: string = env.mongodbUri): Promise<void> {
  if (mongoose.connection.readyState === 1) return;
  await mongoose.connect(uri);
  supportsTransactionsCache = null;
}

export async function disconnectDB(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  supportsTransactionsCache = null;
}

export async function supportsTransactions(): Promise<boolean> {
  if (supportsTransactionsCache !== null) return supportsTransactionsCache;
  try {
    const admin = mongoose.connection.db?.admin();
    if (!admin) return false;
    const hello = await admin.command({ hello: 1 });
    supportsTransactionsCache = Boolean(hello.setName || hello.msg === 'isdbgrid');
  } catch {
    supportsTransactionsCache = false;
  }
  return supportsTransactionsCache;
}

/**
 * Runs an operation inside a MongoDB ACID transaction when connected to a Replica Set / mongos,
 * and falls back gracefully on standalone MongoDB instances.
 */
export async function runInTransaction<T>(
  fn: (session: ClientSession | null) => Promise<T>
): Promise<T> {
  const canTransact = await supportsTransactions();
  if (!canTransact) {
    return fn(null);
  }
  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}
