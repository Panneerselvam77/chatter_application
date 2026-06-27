// src/services/auth.service.js
import User from '../models/User.js';
import { AppError } from '../utils/AppError.js';

/**
 * Creates a new user account.
 * Password hashing is handled by the User pre-save hook.
 */
export const registerUser = async ({ username, email, password }) => {
  // Check for existing user before attempting insert (better error messages)
  const existingUser = await User.findOne({
    $or: [{ email: email.toLowerCase() }, { username }],
  });

  if (existingUser) {
    const field = existingUser.email === email.toLowerCase() ? 'email' : 'username';
    throw new AppError(`An account with this ${field} already exists.`, 409);
  }

  const user = await User.create({ username, email, password });
  return user;
};

/**
 * Validates credentials and returns the user on success.
 */
export const loginUser = async ({ email, password }) => {
  if (!email || !password) {
    throw new AppError('Please provide an email and password.', 400);
  }

  // Explicitly select password (excluded by default in schema)
  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');

  if (!user || !(await user.comparePassword(password))) {
    throw new AppError('Incorrect email or password.', 401);
  }

  return user;
};
