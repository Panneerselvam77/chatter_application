// src/services/message.service.js
import Message from '../models/Message.js';
import Room from '../models/Room.js';
import User from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import mongoose from 'mongoose';

/**
 * Saves a room message to MongoDB.
 * Updates the room's `lastMessage` reference atomically.
 */
export const saveRoomMessage = async ({ senderId, roomId, text }) => {
  const room = await Room.findById(roomId);
  if (!room) throw new AppError('Room not found.', 404);

  // Create message and update room in one round-trip via session
  const session = await mongoose.startSession();
  let populatedMessage;

  try {
    session.startTransaction();

    const [message] = await Message.create(
      [{ sender: senderId, roomId, text }],
      { session }
    );

    await Room.findByIdAndUpdate(
      roomId,
      { lastMessage: message._id, updatedAt: new Date() },
      { session }
    );

    await session.commitTransaction();

    populatedMessage = await Message.findById(message._id).populate(
      'sender',
      'username profilePicture'
    );
  } catch (err) {
    await session.abortTransaction();
    throw err;
  } finally {
    session.endSession();
  }

  return populatedMessage;
};

/**
 * Saves a direct (1-to-1) message to MongoDB.
 */
export const saveDirectMessage = async ({ senderId, receiverId, text }) => {
  const receiver = await User.findById(receiverId);
  if (!receiver) throw new AppError('Recipient user not found.', 404);

  const message = await Message.create({
    sender: senderId,
    receiver: receiverId,
    text,
  });

  return message.populate('sender', 'username profilePicture');
};

/**
 * Returns paginated DM history between two users.
 */
export const getDirectMessages = async (userId, partnerId, page = 1, limit = 50) => {
  const partnerExists = await User.exists({ _id: partnerId });
  if (!partnerExists) throw new AppError('User not found.', 404);

  const skip = (page - 1) * limit;

  const messages = await Message.find({
    $or: [
      { sender: userId, receiver: partnerId },
      { sender: partnerId, receiver: userId },
    ],
    roomId: null,
  })
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .populate('sender', 'username profilePicture')
    .lean();

  // Mark unread messages as read
  await Message.updateMany(
    { sender: partnerId, receiver: userId, isRead: false },
    { isRead: true, readAt: new Date() }
  );

  return messages.reverse();
};
