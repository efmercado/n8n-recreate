import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import { UnauthorizedError, ForbiddenError } from './errorHandler.js';

export interface IAuthUser {
  id: string;
  email: string;
  role: string;
  isOwner: boolean;
}

declare global {
  namespace Express {
    interface Request {
      user?: IAuthUser;
    }
  }
}

export function authenticate(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  try {
    // Check for token in header or cookie
    let token = req.headers.authorization?.replace('Bearer ', '');

    if (!token) {
      token = req.cookies?.token;
    }

    if (!token) {
      // Check for API key
      const apiKey = req.headers['x-api-key'] as string;
      if (apiKey) {
        authenticateApiKey(req, res, next, apiKey);
        return;
      }

      throw new UnauthorizedError('Authentication required');
    }

    const secret = process.env.JWT_SECRET || 'default-secret';
    const decoded = jwt.verify(token, secret) as IAuthUser;

    req.user = decoded;
    next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      next(new UnauthorizedError('Invalid token'));
      return;
    }
    if (error instanceof jwt.TokenExpiredError) {
      next(new UnauthorizedError('Token expired'));
      return;
    }
    next(error);
  }
}

async function authenticateApiKey(
  req: Request,
  res: Response,
  next: NextFunction,
  apiKey: string
): Promise<void> {
  try {
    const prisma = req.app.get('prisma') as PrismaClient;
    const crypto = await import('crypto');

    const keyHash = crypto.createHash('sha256').update(apiKey).digest('hex');

    const apiKeyRecord = await prisma.apiKey.findUnique({
      where: { keyHash },
      include: { user: true },
    });

    if (!apiKeyRecord) {
      throw new UnauthorizedError('Invalid API key');
    }

    // Update last used
    await prisma.apiKey.update({
      where: { id: apiKeyRecord.id },
      data: { lastUsedAt: new Date() },
    });

    req.user = {
      id: apiKeyRecord.user.id,
      email: apiKeyRecord.user.email,
      role: apiKeyRecord.user.role,
      isOwner: apiKeyRecord.user.isOwner,
    };

    next();
  } catch (error) {
    next(error);
  }
}

export function requireRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new UnauthorizedError('Authentication required'));
      return;
    }

    if (!roles.includes(req.user.role) && !req.user.isOwner) {
      next(new ForbiddenError('Insufficient permissions'));
      return;
    }

    next();
  };
}

export function requireOwner(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    next(new UnauthorizedError('Authentication required'));
    return;
  }

  if (!req.user.isOwner && req.user.role !== 'OWNER') {
    next(new ForbiddenError('Owner access required'));
    return;
  }

  next();
}

export function optionalAuth(req: Request, res: Response, next: NextFunction): void {
  try {
    let token = req.headers.authorization?.replace('Bearer ', '');

    if (!token) {
      token = req.cookies?.token;
    }

    if (token) {
      const secret = process.env.JWT_SECRET || 'default-secret';
      const decoded = jwt.verify(token, secret) as IAuthUser;
      req.user = decoded;
    }

    next();
  } catch {
    // Ignore auth errors for optional auth
    next();
  }
}
