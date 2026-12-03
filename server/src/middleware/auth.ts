import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export interface AuthPayload {
  id: string;
  email: string;
  name: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthPayload;
    }
  }
}

export const AUTH_COOKIE_NAME = "lm_token";

export function signAuthCookie(res: Response, user: AuthPayload): void {
  const token = jwt.sign(user, env.jwtSecret, { expiresIn: "7d" });
  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.isProduction,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/",
  });
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie(AUTH_COOKIE_NAME, { path: "/" });
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = req.cookies?.[AUTH_COOKIE_NAME];
  if (typeof token === "string" && token.length > 0) {
    try {
      const decoded = jwt.verify(token, env.jwtSecret) as AuthPayload;
      req.user = decoded;
    } catch {
      req.user = undefined;
    }
  }
  next();
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  optionalAuth(req, res, () => {
    if (!req.user) {
      res.status(401).json({
        message: "Sign in required to start a metered Live AI session.",
      });
      return;
    }
    next();
  });
}
