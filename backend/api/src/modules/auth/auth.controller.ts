import { Request, Response, NextFunction } from 'express';
import * as authService from './auth.service';
import { unauthenticated } from '../../utils/errors';

const REFRESH_COOKIE_NAME = 'refresh_token';
const REFRESH_COOKIE_MAX_AGE = 7 * 24 * 60 * 60 * 1000; // 7 days

function setRefreshCookie(res: Response, refreshToken: string) {
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: REFRESH_COOKIE_MAX_AGE,
  });
}

function clearRefreshCookie(res: Response) {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
  });
}

export async function register(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await authService.register(req.body);
    if (result.tokens?.refresh_token) {
      setRefreshCookie(res, result.tokens.refresh_token);
    }
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await authService.login(req.body);
    if (result.tokens?.refresh_token) {
      setRefreshCookie(res, result.tokens.refresh_token);
    }
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function refresh(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const refreshToken = (req.cookies && req.cookies[REFRESH_COOKIE_NAME]) || req.body?.refresh_token;
    if (!refreshToken) {
      return next(unauthenticated('Refresh token missing in cookie or request body'));
    }

    const tokens = await authService.refresh({ refresh_token: refreshToken });
    if (tokens.refresh_token) {
      setRefreshCookie(res, tokens.refresh_token);
    }
    res.json({ success: true, data: { tokens } });
  } catch (err) {
    next(err);
  }
}

export async function logout(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const refreshToken = (req.cookies && req.cookies[REFRESH_COOKIE_NAME]) || req.body?.refresh_token;
    if (refreshToken) {
      await authService.logout({ refresh_token: refreshToken, userId: req.user?.id });
    }
    clearRefreshCookie(res);
    res.json({ success: true, data: { logged_out: true } });
  } catch (err) {
    next(err);
  }
}

export async function me(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await authService.getMe(req.user!.id);
    res.json({ success: true, data: { user } });
  } catch (err) {
    next(err);
  }
}
