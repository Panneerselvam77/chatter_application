// src/services/user.service.js
import User from '../models/User.js';
import Message from '../models/Message.js';
import Room from '../models/Room.js';
import { AppError } from '../utils/AppError.js';

/**
 * Returns user profile by ID (public fields only).
 */
export const getUserById = async (userId) => {
  const user = await User.findById(userId);
  if (!user) throw new AppError('User not found.', 404);
  return user.toPublicJSON();
};

/**
 * Updates allowed profile fields for the authenticated user.
 */
export const updateUserProfile = async (userId, updates) => {
  const allowedFields = ['username', 'bio', 'profilePicture'];
  const filteredUpdates = {};

  Object.keys(updates).forEach((key) => {
    if (allowedFields.includes(key)) filteredUpdates[key] = updates[key];
  });

  if (Object.keys(filteredUpdates).length === 0) {
    throw new AppError('No valid fields provided to update.', 400);
  }

  const user = await User.findByIdAndUpdate(userId, filteredUpdates, {
    new: true,
    runValidators: true,
  });

  if (!user) throw new AppError('User not found.', 404);
  return user.toPublicJSON();
};

/**
 * Returns the user's dashboard data:
 *  - Rooms they belong to (with latest message)
 *  - Recent direct message conversations (last message per unique partner)
 */
export const getDashboard = async (userId) => {
  const [rooms, recentDMs] = await Promise.all([
    // Rooms the user participates in, sorted by most recent activity
    Room.find({ participants: userId })
      .sort({ updatedAt: -1 })
      .limit(20)
      .populate('creator', 'username profilePicture')
      .populate({
        path: 'lastMessage',
        populate: { path: 'sender', select: 'username profilePicture' },
      })
      .lean(),

    // Aggregate latest DM per conversation partner
    Message.aggregate([
      {
        $match: {
          $or: [{ sender: userId }, { receiver: userId }],
          roomId: null,
        },
      },
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: {
            $cond: [{ $eq: ['$sender', userId] }, '$receiver', '$sender'],
          },
          lastMessage: { $first: '$$ROOT' },
          unreadCount: {
            $sum: {
              $cond: [
                { $and: [{ $eq: ['$receiver', userId] }, { $eq: ['$isRead', false] }] },
                1,
                0,
              ],
            },
          },
        },
      },
      { $limit: 20 },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'partner',
        },
      },
      { $unwind: '$partner' },
      {
        $project: {
          'partner.password': 0,
        },
      },
    ]),
  ]);

  return { rooms, recentDMs };
};

/**
 * Searches users by username (for starting new DMs).
 */
export const searchUsers = async (query, currentUserId) => {
  if (!query || query.trim().length < 2) {
    throw new AppError('Search query must be at least 2 characters.', 400);
  }

  const users = await User.find({
    username: { $regex: query.trim(), $options: 'i' },
    _id: { $ne: currentUserId },
  })
    .select('username profilePicture bio isOnline')
    .limit(20)
    .lean();

  return users;
};
