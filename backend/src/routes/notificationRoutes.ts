import { Router } from 'express';
import { z } from 'zod';
import { PERMISSIONS } from '../config/constants';
import { Notification } from '../models';
import { authenticate } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import { validateBody } from '../middleware/validate';
import { recordAudit } from '../services/auditService';
import { broadcastNotification } from '../services/notificationService';
import { AppError } from '../utils/errors';

const router = Router();
router.use(authenticate);

const broadcastSchema = z.object({
  title: z.string().trim().min(3).max(120),
  message: z.string().trim().min(5).max(1000),
  type: z
    .enum([
      'APPLICATION',
      'REGISTRATION',
      'FINANCE',
      'DOCUMENT',
      'DEADLINE',
      'ANNOUNCEMENT',
      'SYSTEM'
    ])
    .default('ANNOUNCEMENT'),
  targetRole: z.string().trim().default('ALL'),
  link: z.string().trim().optional()
});

router.get('/', async (req, res, next) => {
  try {
    const [items, unreadCount] = await Promise.all([
      Notification.find({ recipientUserId: req.user!.userId })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
      Notification.countDocuments({
        recipientUserId: req.user!.userId,
        isRead: false
      })
    ]);

    res.json({ success: true, data: { items, unreadCount } });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/read', async (req, res, next) => {
  try {
    const updated = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipientUserId: req.user!.userId },
      { $set: { isRead: true, readAt: new Date() } },
      { new: true }
    );
    if (!updated) throw new AppError('Notification not found', 404, 'NOT_FOUND');
    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

router.post('/read-all', async (req, res, next) => {
  try {
    await Notification.updateMany(
      { recipientUserId: req.user!.userId, isRead: false },
      { $set: { isRead: true, readAt: new Date() } }
    );
    res.json({ success: true, message: 'All notifications marked as read' });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/broadcast',
  requirePermission(PERMISSIONS.NOTIFICATIONS_BROADCAST),
  validateBody(broadcastSchema),
  async (req, res, next) => {
    try {
      const count = await broadcastNotification({
        ...req.body,
        createdById: req.user!.userId
      });

      await recordAudit({
        action: 'NOTIFICATION_BROADCAST',
        entityType: 'Notification',
        description: `Broadcast '${req.body.title}' to ${req.body.targetRole} (${count} recipients)`,
        req
      });

      res.status(201).json({ success: true, data: { recipientCount: count } });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
