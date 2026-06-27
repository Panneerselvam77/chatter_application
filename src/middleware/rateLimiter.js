// src/middleware/rateLimiter.js
import rateLimit from 'express-rate-limit';
import { AppError } from '../utils/AppError.js';

export const apiLimiter = rateLimit({
  windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: Number(process.env.RATE_LIMIT_MAX) || 100,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, _res, next) => {
    next(new AppError('Too many requests from this IP. Please try again later.', 429));
  },
});

// Stricter limiter for auth endpoints to prevent brute-force
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, _res, next) => {
    next(new AppError('Too many login attempts. Please try again after 15 minutes.', 429));
  },
});
