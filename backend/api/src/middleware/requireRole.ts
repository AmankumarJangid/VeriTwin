import { Request, Response, NextFunction } from 'express';
import { forbidden } from '../utils/errors';

export function requireRole(...roles: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(forbidden());
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(forbidden(`Role '${req.user.role}' is not allowed. Required: ${roles.join(', ')}`));
      return;
    }
    next();
  };
}
