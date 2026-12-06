import { Request } from 'express';
import { ClientSession, Types } from 'mongoose';
import { AuditLog } from '../models';

export interface AuditInput {
  actorUserId?: string | Types.ObjectId;
  actorEmail?: string;
  actorRole?: string;
  action: string;
  entityType: string;
  entityId?: string;
  description: string;
  metadata?: Record<string, unknown>;
  req?: Request;
  session?: ClientSession | null;
}

export async function recordAudit(input: AuditInput): Promise<void> {
  const doc = {
    actorUserId: input.actorUserId || input.req?.user?.userId,
    actorEmail: input.actorEmail || input.req?.user?.email,
    actorRole: input.actorRole || input.req?.user?.roleName,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    description: input.description,
    metadata: input.metadata,
    ipAddress: input.req?.ip,
    userAgent: input.req?.get('user-agent')
  };

  await AuditLog.create([doc], input.session ? { session: input.session } : {});
}
