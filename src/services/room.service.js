// src/services/room.service.js
import Room from '../models/Room.js';
import Message from '../models/Message.js';
import { AppError } from '../utils/AppError.js';

/**
 * Creates a new chat room.
 */
export const createRoom = async ({ name, description, isPrivate }, creatorId) => {
  const room = await Room.create({
    name,
    description,
    isPrivate: isPrivate ?? false,
    creator: creatorId,
    participants: [creatorId],
  });

  return room.populate('creator', 'username profilePicture');
};

/**
 * Returns all public rooms (paginated).
 */
export const getAllRooms = async (page = 1, limit = 20) => {
  const skip = (page - 1) * limit;

  const [rooms, total] = await Promise.all([
    Room.find({ isPrivate: false })
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('creator', 'username profilePicture')
      .lean(),
    Room.countDocuments({ isPrivate: false }),
  ]);

  return {
    rooms,
    pagination: { total, page, pages: Math.ceil(total / limit) },
  };
};

/**
 * Returns a single room with its participants.
 */
export const getRoomById = async (roomId) => {
  const room = await Room.findById(roomId)
    .populate('creator', 'username profilePicture')
    .populate('participants', 'username profilePicture isOnline');

  if (!room) throw new AppError('Room not found.', 404);
  return room;
};

/**
 * Adds the user to the room's participants list (idempotent).
 */
export const joinRoom = async (roomId, userId) => {
  const room = await Room.findById(roomId);
  if (!room) throw new AppError('Room not found.', 404);

  if (room.isPrivate) {
    throw new AppError('This room is private. You must be invited to join.', 403);
  }

  if (!room.participants.includes(userId)) {
    room.participants.push(userId);
    await room.save();
  }

  return room;
};

/**
 * Removes the user from the room's participants list.
 */
export const leaveRoom = async (roomId, userId) => {
  const room = await Room.findByIdAndUpdate(
    roomId,
    { $pull: { participants: userId } },
    { new: true }
  );
  if (!room) throw new AppError('Room not found.', 404);
  return room;
};

/**
 * Returns paginated message history for a room.
 */
export const getRoomMessages = async (roomId, page = 1, limit = 50) => {
  const room = await Room.findById(roomId);
  if (!room) throw new AppError('Room not found.', 404);

  const skip = (page - 1) * limit;

  const messages = await Message.find({ roomId })
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .populate('sender', 'username profilePicture')
    .lean();

  return messages.reverse(); // return in chronological order
};
