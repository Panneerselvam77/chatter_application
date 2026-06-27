// src/utils/jwt.js
import jwt from 'jsonwebtoken';

/**
 * Signs a JWT and returns it.
 */
export const signToken = (userId) =>
  jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN,
  });

/**
 * Verifies a JWT synchronously and returns the decoded payload.
 * Throws if the token is invalid or expired.
 */
export const verifyToken = (token) =>
  jwt.verify(token, process.env.JWT_SECRET);

/**
 * Attaches JWT as an HttpOnly cookie and returns the token.
 */
export const createSendToken = (user, statusCode, res) => {
  const token = signToken(user._id);

  const cookieOptions = {
    expires: new Date(
      Date.now() +
        Number(process.env.JWT_COOKIE_EXPIRES_IN) * 24 * 60 * 60 * 1000
    ),
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
  };

  res.cookie('jwt', token, cookieOptions);

  // Remove password from response
  user.password = undefined;

  return res.status(statusCode).json({
    status: 'success',
    token,          // also expose for non-browser clients (Bearer)
    data: { user },
  });
};
