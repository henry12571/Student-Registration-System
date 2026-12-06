import { ClientSession, Types } from 'mongoose';
import { Notification, NotificationType, User } from '../models';

export interface CreateNotificationInput {
  recipientUserId: string | Types.ObjectId;
  title: string;
  message: string;
  type: NotificationType;
  link?: string;
  createdById?: string | Types.ObjectId;
  session?: ClientSession | null;
}

export async function createNotification(
  input: CreateNotificationInput
): Promise<void> {
  await Notification.create(
    [
      {
        recipientUserId: input.recipientUserId,
        title: input.title,
        message: input.message,
        type: input.type,
        link: input.link,
        createdById: input.createdById
      }
    ],
    input.session ? { session: input.session } : {}
  );
}

export async function broadcastNotification(params: {
  title: string;
  message: string;
  type: NotificationType;
  targetRole?: string;
  link?: string;
  createdById?: string;
}): Promise<number> {
  const filter: Record<string, unknown> = { isActive: true };
  if (params.targetRole && params.targetRole !== 'ALL') {
    filter.roleName = params.targetRole.toUpperCase();
  }
  const users = await User.find(filter).select('_id').lean();
  if (users.length === 0) return 0;

  await Notification.insertMany(
    users.map((u) => ({
      recipientUserId: u._id,
      title: params.title,
      message: params.message,
      type: params.type,
      link: params.link,
      createdById: params.createdById
    }))
  );
  return users.length;
}
