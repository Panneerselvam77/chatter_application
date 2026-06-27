// src/controllers/user.controller.js
import * as userService from '../services/user.service.js';
import { catchAsync } from '../utils/AppError.js';

/**
 * GET /api/users/:id
 */
export const getUser = catchAsync(async (req, res, _next) => {
  const user = await userService.getUserById(req.params.id);
  res.status(200).json({ status: 'success', data: { user } });
});

/**
 * PATCH /api/users/profile
 * Update the authenticated user's profile.
 */
export const updateProfile = catchAsync(async (req, res, _next) => {
  const user = await userService.updateUserProfile(req.user._id, req.body);
  res.status(200).json({ status: 'success', data: { user } });
});

/**
 * GET /api/users/dashboard
 * Returns rooms and recent DMs for the logged-in user.
 */
export const getDashboard = catchAsync(async (req, res, _next) => {
  const data = await userService.getDashboard(req.user._id);
  res.status(200).json({ status: 'success', data });
});

/**
 * GET /api/users/search?q=<query>
 */
export const searchUsers = catchAsync(async (req, res, _next) => {
  const users = await userService.searchUsers(req.query.q, req.user._id);
  res.status(200).json({ status: 'success', results: users.length, data: { users } });
});
