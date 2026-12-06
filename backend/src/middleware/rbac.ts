import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/errors';

export function requirePermission(...allowedPermissions: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
      return;
    }

    const hasPermission = allowedPermissions.some((perm) =>
      req.user!.permissionCodes.includes(perm)
    );
    if (!hasPermission) {
      next(
        new AppError(
          'You do not have permission to perform this action',
          403,
          'FORBIDDEN'
        )
      );
      return;
    }
    next();
  };
}

export function requireRole(...allowedRoles: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
      return;
    }

    if (!allowedRoles.includes(req.user.roleName)) {
      next(
        new AppError(
          'Access restricted for your user role',
          403,
          'ROLE_FORBIDDEN'
        )
      );
      return;
    }
    next();
  };
}
