// src/controllers/auth.controller.js
import { registerUser, loginUser } from '../services/auth.service.js';
import { createSendToken } from '../utils/jwt.js';
import { catchAsync } from '../utils/AppError.js';

/**
 * POST /api/auth/register
 */
export const register = catchAsync(async (req, res, _next) => {
  const { username, email, password } = req.body;
  const user = await registerUser({ username, email, password });
  createSendToken(user, 201, res);
});

/**
 * POST /api/auth/login
 */
export const login = catchAsync(async (req, res, _next) => {
  const { email, password } = req.body;
  const user = await loginUser({ email, password });
  createSendToken(user, 200, res);
});

/**
 * POST /api/auth/logout
 * Clears the HttpOnly cookie.
 */
export const logout = (_req, res) => {
  res.cookie('jwt', 'loggedout', {
    expires: new Date(Date.now() + 5 * 1000), // 5 seconds
    httpOnly: true,
    sameSite: 'strict',
  });

  res.status(200).json({ status: 'success', message: 'Logged out successfully.' });
};

/**
 * GET /api/auth/me
 * Returns the currently authenticated user.
 */
export const getMe = catchAsync(async (req, res, _next) => {
  res.status(200).json({
    status: 'success',
    data: { user: req.user.toPublicJSON() },
  });
});
