// src/controllers/room.controller.js
import * as roomService from '../services/room.service.js';
import { catchAsync } from '../utils/AppError.js';

/**
 * POST /api/rooms
 */
export const createRoom = catchAsync(async (req, res, _next) => {
  const { name, description, isPrivate } = req.body;
  const room = await roomService.createRoom({ name, description, isPrivate }, req.user._id);
  res.status(201).json({ status: 'success', data: { room } });
});

/**
 * GET /api/rooms
 */
export const getAllRooms = catchAsync(async (req, res, _next) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 20;
  const data = await roomService.getAllRooms(page, limit);
  res.status(200).json({ status: 'success', ...data });
});

/**
 * GET /api/rooms/:id
 */
export const getRoom = catchAsync(async (req, res, _next) => {
  const room = await roomService.getRoomById(req.params.id);
  res.status(200).json({ status: 'success', data: { room } });
});

/**
 * POST /api/rooms/:id/join
 */
export const joinRoom = catchAsync(async (req, res, _next) => {
  const room = await roomService.joinRoom(req.params.id, req.user._id);
  res.status(200).json({ status: 'success', message: 'Joined room successfully.', data: { room } });
});

/**
 * POST /api/rooms/:id/leave
 */
export const leaveRoom = catchAsync(async (req, res, _next) => {
  await roomService.leaveRoom(req.params.id, req.user._id);
  res.status(200).json({ status: 'success', message: 'Left room successfully.' });
});

/**
 * GET /api/rooms/:id/messages
 */
export const getRoomMessages = catchAsync(async (req, res, _next) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 50;
  const messages = await roomService.getRoomMessages(req.params.id, page, limit);
  res.status(200).json({ status: 'success', results: messages.length, data: { messages } });
});
