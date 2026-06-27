// src/middleware/auth.js
import { verifyToken } from '../utils/jwt.js';
import { AppError } from '../utils/AppError.js';
import User from '../models/User.js';
import logger from '../utils/logger.js';

/**
 * HTTP route guard.
 * Accepts JWT from Authorization: Bearer <token> header OR the `jwt` HttpOnly cookie.
 */
export const protect = async (req, res, next) => {
  try {
    let token;

    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith('Bearer ')
    ) {
      token = req.headers.authorization.split(' ')[1];
    } else if (req.cookies?.jwt) {
      token = req.cookies.jwt;
    }

    if (!token) {
      return next(new AppError('You are not logged in. Please log in to get access.', 401));
    }

    // Throws if invalid / expired
    const decoded = verifyToken(token);

    // Check the user still exists (e.g., account wasn't deleted after token was issued)
    const currentUser = await User.findById(decoded.id).select('+password');
    if (!currentUser) {
      return next(new AppError('The user belonging to this token no longer exists.', 401));
    }

    // Attach user to request for downstream handlers
    req.user = currentUser;
    next();
  } catch (err) {
    logger.warn(`Auth failure: ${err.message}`);
    return next(new AppError('Invalid or expired token. Please log in again.', 401));
  }
};

/**
 * Socket.io connection guard.
 * Reads the JWT from socket.handshake.auth.token or the cookie header.
 */
export const authenticateSocket = async (socket, next) => {
  try {
    let token = socket.handshake.auth?.token;

    // Fallback: parse cookie string manually
    if (!token) {
      const cookieHeader = socket.handshake.headers?.cookie || '';
      const match = cookieHeader.match(/(?:^|;\s*)jwt=([^;]+)/);
      if (match) token = match[1];
    }

    if (!token) {
      return next(new Error('Authentication error: no token provided.'));
    }

    const decoded = verifyToken(token);
    const user = await User.findById(decoded.id);

    if (!user) {
      return next(new Error('Authentication error: user not found.'));
    }

    socket.user = user; // attach to socket for all event handlers
    next();
  } catch (err) {
    logger.warn(`Socket auth failure: ${err.message}`);
    next(new Error('Authentication error: invalid token.'));
  }
};
