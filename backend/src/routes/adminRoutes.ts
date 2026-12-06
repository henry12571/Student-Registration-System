import { Router } from 'express';
import bcrypt from 'bcryptjs';
import path from 'path';
import fs from 'fs';
import { z } from 'zod';
import { PERMISSIONS } from '../config/constants';
import { env } from '../config/env';
import { AuditLog, Permission, Role, SystemSetting, User } from '../models';
import { authenticate } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import { validateBody } from '../middleware/validate';
import { recordAudit } from '../services/auditService';
import {
  createDatabaseBackup,
  listDatabaseBackups
} from '../services/backupService';
import { getSystemConfig } from '../services/settingService';
import { AppError } from '../utils/errors';

const router = Router();
router.use(authenticate);

const createUserSchema = z.object({
  firstName: z.string().trim().min(2).max(60),
  lastName: z.string().trim().min(2).max(60),
  email: z.string().trim().email().toLowerCase(),
  phone: z.string().trim().optional(),
  roleName: z.string().trim().min(2).toUpperCase(),
  departmentId: z.string().optional(),
  password: z.string().min(8).max(128)
});

const updateUserSchema = z.object({
  firstName: z.string().trim().min(2).max(60).optional(),
  lastName: z.string().trim().min(2).max(60).optional(),
  phone: z.string().trim().optional(),
  roleName: z.string().trim().toUpperCase().optional(),
  departmentId: z.string().nullable().optional(),
  isActive: z.boolean().optional()
});

const updateRolePermsSchema = z.object({
  permissionCodes: z.array(z.string().trim().min(1))
});

const updateSettingsSchema = z.object({
  settings: z.array(
    z.object({
      key: z.string().trim().min(1),
      value: z.unknown()
    })
  )
});

router.get(
  '/users',
  requirePermission(PERMISSIONS.USERS_MANAGE, PERMISSIONS.ACADEMIC_MANAGE),
  async (req, res, next) => {
    try {
      const search = String(req.query.search || '').trim();
      const role = String(req.query.role || '').trim().toUpperCase();
      const page = Math.max(1, Number(req.query.page || 1));
      const limit = Math.min(100, Math.max(1, Number(req.query.limit || 20)));

      const filter: Record<string, unknown> = {};
      if (role) filter.roleName = role;
      if (search) {
        filter.$or = [
          { firstName: { $regex: search, $options: 'i' } },
          { lastName: { $regex: search, $options: 'i' } },
          { email: { $regex: search, $options: 'i' } }
        ];
      }

      const [items, total] = await Promise.all([
        User.find(filter)
          .populate('departmentId', 'code name')
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .lean(),
        User.countDocuments(filter)
      ]);

      res.json({
        success: true,
        data: { items, total, page, limit, pages: Math.ceil(total / limit) }
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/users',
  requirePermission(PERMISSIONS.USERS_MANAGE),
  validateBody(createUserSchema),
  async (req, res, next) => {
    try {
      const { firstName, lastName, email, phone, roleName, departmentId, password } =
        req.body;

      const existing = await User.findOne({ email }).lean();
      if (existing) {
        throw new AppError('Email already exists', 409, 'EMAIL_EXISTS');
      }

      const role = await Role.findOne({ name: roleName }).lean();
      if (!role) {
        throw new AppError(`Role '${roleName}' does not exist`, 400, 'INVALID_ROLE');
      }

      const passwordHash = await bcrypt.hash(password, 12);
      const user = await User.create({
        firstName,
        lastName,
        email,
        phone,
        roleId: role._id,
        roleName: role.name,
        departmentId: departmentId || undefined,
        passwordHash,
        isActive: true
      });

      await recordAudit({
        action: 'USER_CREATED',
        entityType: 'User',
        entityId: String(user._id),
        description: `Admin created ${role.name} user: ${email}`,
        req
      });

      res.status(201).json({
        success: true,
        data: {
          _id: user._id,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          phone: user.phone,
          roleName: user.roleName,
          isActive: user.isActive
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/users/:id',
  requirePermission(PERMISSIONS.USERS_MANAGE),
  validateBody(updateUserSchema),
  async (req, res, next) => {
    try {
      const user = await User.findById(req.params.id);
      if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');

      if (req.body.roleName) {
        const role = await Role.findOne({ name: req.body.roleName }).lean();
        if (!role) throw new AppError('Role not found', 400, 'INVALID_ROLE');
        user.roleId = role._id;
        user.roleName = role.name;
      }

      if (req.body.firstName !== undefined) user.firstName = req.body.firstName;
      if (req.body.lastName !== undefined) user.lastName = req.body.lastName;
      if (req.body.phone !== undefined) user.phone = req.body.phone;
      if (req.body.departmentId !== undefined) {
        user.departmentId = req.body.departmentId || undefined;
      }
      if (req.body.isActive !== undefined) {
        if (String(user._id) === req.user!.userId && !req.body.isActive) {
          throw new AppError(
            'You cannot deactivate your own active session account',
            400,
            'SELF_DEACTIVATE'
          );
        }
        user.isActive = req.body.isActive;
      }

      await user.save();

      await recordAudit({
        action: 'USER_UPDATED',
        entityType: 'User',
        entityId: String(user._id),
        description: `Updated user ${user.email} (role=${user.roleName}, active=${user.isActive})`,
        req
      });

      res.json({ success: true, data: user });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/roles',
  requirePermission(PERMISSIONS.ROLES_MANAGE, PERMISSIONS.USERS_MANAGE),
  async (_req, res, next) => {
    try {
      const [roles, permissions] = await Promise.all([
        Role.find().sort({ name: 1 }).lean(),
        Permission.find().sort({ module: 1, code: 1 }).lean()
      ]);
      res.json({ success: true, data: { roles, permissions } });
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  '/roles/:id/permissions',
  requirePermission(PERMISSIONS.ROLES_MANAGE),
  validateBody(updateRolePermsSchema),
  async (req, res, next) => {
    try {
      const role = await Role.findById(req.params.id);
      if (!role) throw new AppError('Role not found', 404, 'NOT_FOUND');

      role.permissionCodes = Array.from(new Set(req.body.permissionCodes));
      await role.save();

      await recordAudit({
        action: 'ROLE_PERMISSIONS_UPDATED',
        entityType: 'Role',
        entityId: String(role._id),
        description: `Updated permissions for role ${role.name}`,
        metadata: { count: role.permissionCodes.length },
        req
      });

      res.json({ success: true, data: role });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/settings', async (_req, res, next) => {
  try {
    const [settings, config] = await Promise.all([
      SystemSetting.find().sort({ category: 1, key: 1 }).lean(),
      getSystemConfig()
    ]);
    res.json({ success: true, data: { settings, config } });
  } catch (err) {
    next(err);
  }
});

router.put(
  '/settings',
  requirePermission(PERMISSIONS.SETTINGS_MANAGE),
  validateBody(updateSettingsSchema),
  async (req, res, next) => {
    try {
      for (const item of req.body.settings) {
        await SystemSetting.findOneAndUpdate(
          { key: item.key },
          {
            $set: {
              value: item.value,
              updatedById: req.user!.userId
            }
          }
        );
      }

      await recordAudit({
        action: 'SETTINGS_UPDATED',
        entityType: 'SystemSetting',
        description: `Updated ${req.body.settings.length} system setting(s)`,
        metadata: { keys: req.body.settings.map((s: { key: string }) => s.key) },
        req
      });

      const config = await getSystemConfig();
      res.json({ success: true, data: config });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/audit-logs',
  requirePermission(PERMISSIONS.AUDIT_VIEW),
  async (req, res, next) => {
    try {
      const page = Math.max(1, Number(req.query.page || 1));
      const limit = Math.min(100, Math.max(1, Number(req.query.limit || 25)));
      const action = String(req.query.action || '').trim();
      const entityType = String(req.query.entityType || '').trim();
      const search = String(req.query.search || '').trim();

      const filter: Record<string, unknown> = {};
      if (action) filter.action = action;
      if (entityType) filter.entityType = entityType;
      if (search) {
        filter.$or = [
          { actorEmail: { $regex: search, $options: 'i' } },
          { description: { $regex: search, $options: 'i' } },
          { action: { $regex: search, $options: 'i' } }
        ];
      }

      const [items, total] = await Promise.all([
        AuditLog.find(filter)
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .lean(),
        AuditLog.countDocuments(filter)
      ]);

      res.json({
        success: true,
        data: { items, total, page, limit, pages: Math.ceil(total / limit) }
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/backups',
  requirePermission(PERMISSIONS.BACKUP_MANAGE),
  (_req, res) => {
    res.json({ success: true, data: listDatabaseBackups() });
  }
);

router.post(
  '/backups',
  requirePermission(PERMISSIONS.BACKUP_MANAGE),
  async (req, res, next) => {
    try {
      const result = await createDatabaseBackup();
      await recordAudit({
        action: 'BACKUP_CREATED',
        entityType: 'Database',
        description: `Created database snapshot ${result.filename}`,
        metadata: result.collectionCounts,
        req
      });
      res.status(201).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/backups/:filename/download',
  requirePermission(PERMISSIONS.BACKUP_MANAGE),
  (req, res, next) => {
    try {
      const safeName = path.basename(String(req.params.filename));
      if (!safeName.endsWith('.json')) {
        throw new AppError('Invalid backup file', 400, 'INVALID_FILE');
      }
      const fullPath = path.join(env.backupDir, safeName);
      if (!fs.existsSync(fullPath)) {
        throw new AppError('Backup file not found', 404, 'NOT_FOUND');
      }
      res.download(fullPath, safeName);
    } catch (err) {
      next(err);
    }
  }
);

export default router;
