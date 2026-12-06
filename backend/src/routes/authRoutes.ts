import { Router } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env';
import { ROLES } from '../config/constants';
import { Role, Student, User } from '../models';
import { authenticate } from '../middleware/auth';
import { authRateLimiter } from '../middleware/rateLimiter';
import { validateBody } from '../middleware/validate';
import { recordAudit } from '../services/auditService';
import { createNotification } from '../services/notificationService';
import { AppError } from '../utils/errors';

const router = Router();

const registerSchema = z.object({
  firstName: z.string().trim().min(2).max(60),
  lastName: z.string().trim().min(2).max(60),
  email: z.string().trim().email().toLowerCase(),
  phone: z.string().trim().min(6).max(30).optional(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Z]/, 'Password must include an uppercase letter')
    .regex(/[a-z]/, 'Password must include a lowercase letter')
    .regex(/[0-9]/, 'Password must include a number')
});

const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1)
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: registerSchema.shape.password
});

const forgotPasswordSchema = z.object({
  email: z.string().trim().email().toLowerCase()
});

const resetPasswordSchema = z.object({
  token: z.string().min(16),
  newPassword: registerSchema.shape.password
});

function signToken(userId: string, roleName: string): string {
  return jwt.sign({ sub: userId, roleName }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn']
  });
}

function setAuthCookie(res: import('express').Response, token: string): void {
  res.cookie('ssrms_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.nodeEnv === 'production',
    maxAge: 24 * 60 * 60 * 1000
  });
}

router.post(
  '/register',
  authRateLimiter,
  validateBody(registerSchema),
  async (req, res, next) => {
    try {
      const { firstName, lastName, email, phone, password } = req.body;
      const existing = await User.findOne({ email }).lean();
      if (existing) {
        throw new AppError(
          'An account with this email address already exists',
          409,
          'EMAIL_EXISTS'
        );
      }

      const studentRole = await Role.findOne({ name: ROLES.STUDENT }).lean();
      if (!studentRole) {
        throw new AppError('Student role not initialized', 500, 'ROLE_MISSING');
      }

      const passwordHash = await bcrypt.hash(password, 12);
      const user = await User.create({
        firstName,
        lastName,
        email,
        phone,
        passwordHash,
        roleId: studentRole._id,
        roleName: studentRole.name,
        isActive: true
      });

      await createNotification({
        recipientUserId: user._id,
        title: 'Welcome to SSRMS Portal',
        message:
          'Your student account has been created. You can now start and submit your online admission application.',
        type: 'SYSTEM',
        link: '/admissions'
      });

      await recordAudit({
        actorUserId: user._id,
        actorEmail: user.email,
        actorRole: user.roleName,
        action: 'USER_REGISTERED',
        entityType: 'User',
        entityId: String(user._id),
        description: `New student account registered: ${user.email}`,
        req
      });

      const token = signToken(String(user._id), studentRole.name);
      setAuthCookie(res, token);

      res.status(201).json({
        success: true,
        data: {
          token,
          user: {
            id: String(user._id),
            firstName: user.firstName,
            lastName: user.lastName,
            email: user.email,
            phone: user.phone,
            roleName: studentRole.name,
            permissionCodes: studentRole.permissionCodes
          },
          student: null
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/login',
  authRateLimiter,
  validateBody(loginSchema),
  async (req, res, next) => {
    try {
      const { email, password } = req.body;
      const user = await User.findOne({ email }).select('+passwordHash');
      if (!user) {
        throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
      }
      if (!user.isActive) {
        throw new AppError(
          'Your account has been deactivated. Contact the System Administrator.',
          403,
          'ACCOUNT_INACTIVE'
        );
      }

      const matches = await bcrypt.compare(password, user.passwordHash);
      if (!matches) {
        await recordAudit({
          actorEmail: email,
          action: 'LOGIN_FAILED',
          entityType: 'User',
          entityId: String(user._id),
          description: `Failed login attempt for ${email}`,
          req
        });
        throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
      }

      const role = await Role.findById(user.roleId).lean();
      if (!role) {
        throw new AppError('User role not found', 403, 'ROLE_MISSING');
      }

      user.lastLoginAt = new Date();
      await user.save();

      const student = await Student.findOne({ userId: user._id })
        .populate('programmeId', 'code name level')
        .populate('facultyId', 'code name')
        .populate('departmentId', 'code name')
        .lean();

      const token = signToken(String(user._id), role.name);
      setAuthCookie(res, token);

      await recordAudit({
        actorUserId: user._id,
        actorEmail: user.email,
        actorRole: role.name,
        action: 'LOGIN_SUCCESS',
        entityType: 'User',
        entityId: String(user._id),
        description: `User logged in: ${user.email}`,
        req
      });

      res.json({
        success: true,
        data: {
          token,
          user: {
            id: String(user._id),
            firstName: user.firstName,
            lastName: user.lastName,
            email: user.email,
            phone: user.phone,
            roleName: role.name,
            permissionCodes: role.permissionCodes
          },
          student
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/logout', authenticate, async (req, res) => {
  await recordAudit({
    action: 'LOGOUT',
    entityType: 'User',
    entityId: req.user?.userId,
    description: `User logged out: ${req.user?.email}`,
    req
  });
  res.clearCookie('ssrms_token');
  res.json({ success: true, message: 'Logged out successfully' });
});

router.get('/me', authenticate, async (req, res, next) => {
  try {
    const user = await User.findById(req.user!.userId).lean();
    if (!user) {
      throw new AppError('User not found', 404, 'NOT_FOUND');
    }
    const student = await Student.findOne({ userId: user._id })
      .populate('programmeId', 'code name level durationYears')
      .populate('facultyId', 'code name')
      .populate('departmentId', 'code name')
      .lean();

    res.json({
      success: true,
      data: {
        user: {
          id: String(user._id),
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          phone: user.phone,
          roleName: req.user!.roleName,
          permissionCodes: req.user!.permissionCodes,
          lastLoginAt: user.lastLoginAt
        },
        student
      }
    });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/change-password',
  authenticate,
  validateBody(changePasswordSchema),
  async (req, res, next) => {
    try {
      const { currentPassword, newPassword } = req.body;
      const user = await User.findById(req.user!.userId).select('+passwordHash');
      if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');

      const valid = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!valid) {
        throw new AppError('Current password is incorrect', 400, 'INVALID_PASSWORD');
      }

      user.passwordHash = await bcrypt.hash(newPassword, 12);
      await user.save();

      await recordAudit({
        action: 'PASSWORD_CHANGED',
        entityType: 'User',
        entityId: String(user._id),
        description: `User changed password: ${user.email}`,
        req
      });

      res.json({ success: true, message: 'Password updated successfully' });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/forgot-password',
  authRateLimiter,
  validateBody(forgotPasswordSchema),
  async (req, res, next) => {
    try {
      const { email } = req.body;
      const user = await User.findOne({ email });
      let devResetToken: string | undefined;

      if (user && user.isActive) {
        const rawToken = crypto.randomBytes(24).toString('hex');
        const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
        user.passwordResetTokenHash = tokenHash;
        user.passwordResetExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
        await user.save();

        if (env.nodeEnv !== 'production') {
          devResetToken = rawToken;
        }

        await recordAudit({
          actorUserId: user._id,
          actorEmail: user.email,
          actorRole: user.roleName,
          action: 'PASSWORD_RESET_REQUESTED',
          entityType: 'User',
          entityId: String(user._id),
          description: `Password reset requested for ${user.email}`,
          req
        });
      }

      res.json({
        success: true,
        message:
          'If an account exists with that email, password reset instructions have been generated.',
        ...(devResetToken ? { devResetToken } : {})
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/reset-password',
  authRateLimiter,
  validateBody(resetPasswordSchema),
  async (req, res, next) => {
    try {
      const { token, newPassword } = req.body;
      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

      const user = await User.findOne({
        passwordResetTokenHash: tokenHash,
        passwordResetExpiresAt: { $gt: new Date() }
      }).select('+passwordResetTokenHash +passwordResetExpiresAt');

      if (!user) {
        throw new AppError(
          'Password reset token is invalid or has expired',
          400,
          'INVALID_RESET_TOKEN'
        );
      }

      user.passwordHash = await bcrypt.hash(newPassword, 12);
      user.passwordResetTokenHash = undefined;
      user.passwordResetExpiresAt = undefined;
      await user.save();

      await recordAudit({
        actorUserId: user._id,
        actorEmail: user.email,
        actorRole: user.roleName,
        action: 'PASSWORD_RESET_COMPLETED',
        entityType: 'User',
        entityId: String(user._id),
        description: `Password reset completed for ${user.email}`,
        req
      });

      res.json({ success: true, message: 'Password has been reset successfully' });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
