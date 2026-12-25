import jwt from 'jsonwebtoken';
import { memoryStore } from '../utils/inMemoryStore.js';

const getJwtSecret = () => process.env.JWT_SECRET || 'tnpsc_master_dev_secret';

function extractToken(req) {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  return null;
}

export async function protect(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) {
      res.status(401);
      throw new Error('Not authorized, token missing');
    }

    const decoded = jwt.verify(token, getJwtSecret());
    const user = memoryStore.users.find((u) => u.id === decoded.id);
    if (!user) {
      res.status(401);
      throw new Error('Not authorized, user not found');
    }
    if (user.status === 'SUSPENDED') {
      res.status(403);
      throw new Error('This account has been suspended.');
    }

    req.user = user;
    next();
  } catch (error) {
    if (res.statusCode === 200) res.status(401);
    next(error);
  }
}

export async function optionalAuth(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) {
      req.user = null;
      return next();
    }

    const decoded = jwt.verify(token, getJwtSecret());
    const user = memoryStore.users.find((u) => u.id === decoded.id);
    req.user = user && user.status !== 'SUSPENDED' ? user : null;
    next();
  } catch {
    req.user = null;
    next();
  }
}

export function adminGuard(req, res, next) {
  if (req.user && req.user.role === 'ADMIN') {
    return next();
  }
  res.status(403);
  return next(new Error('Forbidden: admin access required'));
}
