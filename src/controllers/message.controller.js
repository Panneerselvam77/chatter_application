// src/controllers/message.controller.js
import { getDirectMessages } from '../services/message.service.js';
import { catchAsync } from '../utils/AppError.js';

/**
 * GET /api/messages/direct/:partnerId
 * Returns paginated DM history between the authenticated user and partnerId.
 */
export const getDirectMessageHistory = catchAsync(async (req, res, _next) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 50;
  const messages = await getDirectMessages(req.user._id, req.params.partnerId, page, limit);
  res.status(200).json({ status: 'success', results: messages.length, data: { messages } });
});
