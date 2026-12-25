import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { generateId, memoryStore } from '../utils/inMemoryStore.js';

function signToken(id) {
  const secret = process.env.JWT_SECRET || 'tnpsc_master_dev_secret';
  return jwt.sign({ id }, secret, { expiresIn: '30d' });
}

export function formatUser(user) {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    mobile: user.mobile,
    targetExamId: user.targetExamId ?? null,
    createdAt: user.createdAt,
    role: user.role || 'LEARNER',
  };
}

export async function register(req, res, next) {
  try {
    const { fullName, email, mobile, password, targetExamId } = req.body;
    if (!fullName || !email || !mobile || !password) {
      res.status(400);
      throw new Error('Full name, email, mobile, and password are required');
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const normalizedMobile = String(mobile).trim();

    const duplicate = memoryStore.users.find(
      (u) => u.email === normalizedEmail || u.mobile === normalizedMobile
    );
    if (duplicate) {
      res.status(409);
      throw new Error('An account with that email or mobile already exists');
    }

    const hashedPassword = await bcrypt.hash(String(password), 10);
    const user = {
      id: generateId('usr'),
      fullName: String(fullName).trim(),
      email: normalizedEmail,
      mobile: normalizedMobile,
      password: hashedPassword,
      role: 'LEARNER',
      status: 'ACTIVE',
      targetExamId: targetExamId || 'g4',
      createdAt: new Date().toISOString(),
      streakDays: 0,
      lastActiveDate: null,
      missedQuestionIds: new Set(),
    };

    memoryStore.users.push(user);

    const token = signToken(user.id);
    res.status(201).json({
      token,
      user: formatUser(user),
    });
  } catch (error) {
    next(error);
  }
}

export async function login(req, res, next) {
  try {
    const { identifier, email, password } = req.body;
    const rawId = String(identifier || email || '').trim();
    if (!rawId || !password) {
      res.status(400);
      throw new Error('Email or mobile and password are required');
    }

    const lower = rawId.toLowerCase();
    const user = memoryStore.users.find(
      (u) => u.email === lower || u.mobile === rawId
    );
    if (!user || !(await bcrypt.compare(String(password), user.password))) {
      res.status(401);
      throw new Error('Those details do not match an account.');
    }

    if (user.status === 'SUSPENDED') {
      res.status(403);
      throw new Error('This account has been suspended.');
    }

    const token = signToken(user.id);
    res.status(200).json({
      token,
      user: formatUser(user),
    });
  } catch (error) {
    next(error);
  }
}

export async function getMe(req, res, next) {
  try {
    res.status(200).json({
      user: formatUser(req.user),
    });
  } catch (error) {
    next(error);
  }
}

export async function forgotPassword(req, res, next) {
  try {
    const identifier = String(req.body?.identifier || '').trim();
    if (!identifier) {
      res.status(400);
      throw new Error('Email or mobile is required');
    }

    const lower = identifier.toLowerCase();
    const user = memoryStore.users.find(
      (u) => u.email === lower || u.mobile === identifier
    );
    if (user) {
      const code = '123456';
      memoryStore.resetCodes.set(user.id, { code, expiresAt: Date.now() + 15 * 60 * 1000 });
    }

    res.status(200).json({ sent: true });
  } catch (error) {
    next(error);
  }
}

export async function verifyResetCode(req, res, next) {
  try {
    const identifier = String(req.body?.identifier || '').trim();
    const code = String(req.body?.code || '').trim();
    const lower = identifier.toLowerCase();
    const user = memoryStore.users.find(
      (u) => u.email === lower || u.mobile === identifier
    );

    const entry = user ? memoryStore.resetCodes.get(user.id) : null;
    if (!user || !entry || entry.code !== code || entry.expiresAt < Date.now()) {
      res.status(400);
      throw new Error('Invalid or expired verification code.');
    }

    memoryStore.resetCodes.delete(user.id);
    const resetToken = crypto.randomUUID();
    memoryStore.resetTokens.set(resetToken, {
      userId: user.id,
      expiresAt: Date.now() + 15 * 60 * 1000,
    });

    res.status(200).json({ resetToken });
  } catch (error) {
    next(error);
  }
}

export async function resetPassword(req, res, next) {
  try {
    const resetToken = String(req.body?.resetToken || '').trim();
    const password = String(req.body?.password || '');
    const entry = memoryStore.resetTokens.get(resetToken);

    if (!entry || entry.expiresAt < Date.now()) {
      res.status(400);
      throw new Error('Reset session expired. Please start again.');
    }
    if (password.length < 6) {
      res.status(400);
      throw new Error('Password must be at least 6 characters.');
    }

    const user = memoryStore.users.find((u) => u.id === entry.userId);
    if (!user) {
      res.status(404);
      throw new Error('Account not found.');
    }

    user.password = await bcrypt.hash(password, 10);
    memoryStore.resetTokens.delete(resetToken);

    res.status(200).json({});
  } catch (error) {
    next(error);
  }
}
