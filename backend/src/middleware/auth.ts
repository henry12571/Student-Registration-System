import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { Role, User } from '../models';
import { AppError } from '../utils/errors';

export interface AuthUserContext {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  roleId: string;
  roleName: string;
  permissionCodes: string[];
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUserContext;
    }
  }
}

interface JwtPayload {
  sub: string;
  roleName: string;
}

export function extractToken(req: Request): string | null {
  const cookieToken = req.cookies?.ssrms_token;
  if (typeof cookieToken === 'string' && cookieToken.trim().length > 0) {
    return cookieToken.trim();
  }
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractToken(req);
    if (!token) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }

    let decoded: JwtPayload;
    try {
      decoded = jwt.verify(token, env.jwtSecret) as JwtPayload;
    } catch {
      throw new AppError('Invalid or expired session token', 401, 'INVALID_TOKEN');
    }

    const user = await User.findById(decoded.sub).lean();
    if (!user || !user.isActive) {
      throw new AppError('Account not found or inactive', 401, 'ACCOUNT_INACTIVE');
    }

    const role = await Role.findById(user.roleId).lean();
    if (!role) {
      throw new AppError('Assigned role not found', 403, 'ROLE_MISSING');
    }

    req.user = {
      userId: String(user._id),
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      roleId: String(role._id),
      roleName: role.name,
      permissionCodes: role.permissionCodes || []
    };
    next();
  } catch (err) {
    next(err);
  }
}
