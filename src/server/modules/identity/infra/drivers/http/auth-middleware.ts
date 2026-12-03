import type { Request, Response, NextFunction } from 'express';
import { db } from '../../../../../../infrastructure/database/connection.js';
import { users } from '../../../../../../infrastructure/database/schema/index.js';
import { verifyToken, extractTokenFromHeader } from '../auth/index.js';
import { sessionIssuedAt } from '../auth/jwt.js';
import type { User } from '../../../domain/user.js';
import { rowToUser } from '../../db/user-mapper.js';
import { eq } from 'drizzle-orm';

declare module 'express-serve-static-core' {
  interface Request {
    user?: User;
  }
}

export async function authMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token = extractTokenFromHeader(req.headers.authorization);

  if (!token) {
    next();
    return;
  }

  const payload = verifyToken(token);
  if (!payload) {
    next();
    return;
  }

  try {
    const dbUser = await db.query.users.findFirst({
      where: eq(users.id, payload.userId),
    });

    const user = dbUser ? rowToUser(dbUser) : null;
    // A session started before the last password change no longer counts.
    if (user && user.acceptsSessionIssuedAt(sessionIssuedAt(payload))) {
      req.user = user;
    }
  } catch (error) {
    console.error('Auth middleware error:', error);
  }

  next();
}
