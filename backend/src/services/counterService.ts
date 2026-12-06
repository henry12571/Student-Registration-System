import { ClientSession } from 'mongoose';
import { Counter } from '../models';

export async function nextSequence(
  key: string,
  session?: ClientSession | null
): Promise<number> {
  const updated = await Counter.findOneAndUpdate(
    { key },
    { $inc: { seq: 1 } },
    {
      upsert: true,
      new: true,
      setDefaultsOnInsert: true,
      session: session || undefined
    }
  );
  return updated.seq;
}

export async function formatSequentialCode(
  counterKey: string,
  prefix: string,
  padLength = 4,
  session?: ClientSession | null
): Promise<string> {
  const year = new Date().getFullYear();
  const seq = await nextSequence(`${counterKey}-${year}`, session);
  return `${prefix}-${year}-${String(seq).padStart(padLength, '0')}`;
}
