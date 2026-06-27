// src/socket/index.js
import { authenticateSocket } from '../middleware/auth.js';
import { saveRoomMessage, saveDirectMessage } from '../services/message.service.js';
import { joinRoom } from '../services/room.service.js';
import User from '../models/User.js';
import logger from '../utils/logger.js';

/**
 * Tracks online users: Map<userId (string) → Set<socketId>>
 * A user can have multiple tabs/sessions open simultaneously.
 */
const onlineUsers = new Map();

const addOnlineUser = (userId, socketId) => {
  if (!onlineUsers.has(userId)) onlineUsers.set(userId, new Set());
  onlineUsers.get(userId).add(socketId);
};

const removeOnlineUser = (userId, socketId) => {
  const sockets = onlineUsers.get(userId);
  if (!sockets) return false;
  sockets.delete(socketId);
  if (sockets.size === 0) {
    onlineUsers.delete(userId);
    return true; // user went fully offline
  }
  return false;
};

const getSocketIdsForUser = (userId) =>
  [...(onlineUsers.get(userId) || [])];

/**
 * Registers all Socket.io middleware and event handlers.
 * @param {import('socket.io').Server} io
 */
const initSocket = (io) => {
  // ── Authentication Middleware ───────────────────────────────────────────────
  io.use(authenticateSocket);

  io.on('connection', async (socket) => {
    const user = socket.user;
    const userId = user._id.toString();

    logger.info(`Socket connected: ${socket.id} | User: ${user.username}`);

    // Track presence & broadcast online status
    addOnlineUser(userId, socket.id);
    await User.findByIdAndUpdate(userId, { isOnline: true });
    socket.broadcast.emit('user:online', { userId, username: user.username });

    // ── join_room ─────────────────────────────────────────────────────────────
    /**
     * Client emits:  { roomId: string }
     * Server joins the socket to that Socket.io room and optionally persists participation.
     */
    socket.on('join_room', async ({ roomId }, ack) => {
      try {
        if (!roomId) throw new Error('roomId is required');

        await joinRoom(roomId, user._id);
        socket.join(roomId);

        logger.debug(`${user.username} joined room ${roomId}`);

        // Notify others in the room
        socket.to(roomId).emit('room:user_joined', {
          roomId,
          user: { _id: userId, username: user.username, profilePicture: user.profilePicture },
        });

        if (typeof ack === 'function') ack({ status: 'ok', roomId });
      } catch (err) {
        logger.error(`join_room error [${user.username}]: ${err.message}`);
        if (typeof ack === 'function') ack({ status: 'error', message: err.message });
      }
    });

    // ── send_room_message ─────────────────────────────────────────────────────
    /**
     * Client emits:  { roomId: string, text: string }
     * Server persists message then broadcasts to all room members.
     */
    socket.on('send_room_message', async ({ roomId, text }, ack) => {
      try {
        if (!roomId || !text?.trim()) throw new Error('roomId and text are required');

        const message = await saveRoomMessage({
          senderId: user._id,
          roomId,
          text: text.trim(),
        });

        // Broadcast to everyone in the room (including the sender)
        io.to(roomId).emit('room:new_message', message);

        logger.debug(`Room message saved | room=${roomId} | user=${user.username}`);

        if (typeof ack === 'function') ack({ status: 'ok', message });
      } catch (err) {
        logger.error(`send_room_message error [${user.username}]: ${err.message}`);
        if (typeof ack === 'function') ack({ status: 'error', message: err.message });
      }
    });

    // ── send_private_message ──────────────────────────────────────────────────
    /**
     * Client emits:  { receiverId: string, text: string }
     * Server persists message then delivers to all active sockets of the receiver.
     */
    socket.on('send_private_message', async ({ receiverId, text }, ack) => {
      try {
        if (!receiverId || !text?.trim()) throw new Error('receiverId and text are required');
        if (receiverId === userId) throw new Error('Cannot send a message to yourself');

        const message = await saveDirectMessage({
          senderId: user._id,
          receiverId,
          text: text.trim(),
        });

        // Deliver to every socket session the receiver has open
        const receiverSockets = getSocketIdsForUser(receiverId);
        receiverSockets.forEach((sid) => {
          io.to(sid).emit('dm:new_message', message);
        });

        // Echo back to all sender's other sessions too (multi-tab sync)
        const senderSockets = getSocketIdsForUser(userId).filter((sid) => sid !== socket.id);
        senderSockets.forEach((sid) => {
          io.to(sid).emit('dm:new_message', message);
        });

        logger.debug(
          `DM saved | sender=${user.username} receiver=${receiverId}`
        );

        if (typeof ack === 'function') ack({ status: 'ok', message });
      } catch (err) {
        logger.error(`send_private_message error [${user.username}]: ${err.message}`);
        if (typeof ack === 'function') ack({ status: 'error', message: err.message });
      }
    });

    // ── typing indicators ─────────────────────────────────────────────────────
    socket.on('typing:start', ({ roomId, receiverId }) => {
      const payload = { userId, username: user.username };
      if (roomId) socket.to(roomId).emit('typing:start', { ...payload, roomId });
      if (receiverId) {
        getSocketIdsForUser(receiverId).forEach((sid) =>
          io.to(sid).emit('typing:start', { ...payload, receiverId })
        );
      }
    });

    socket.on('typing:stop', ({ roomId, receiverId }) => {
      const payload = { userId, username: user.username };
      if (roomId) socket.to(roomId).emit('typing:stop', { ...payload, roomId });
      if (receiverId) {
        getSocketIdsForUser(receiverId).forEach((sid) =>
          io.to(sid).emit('typing:stop', { ...payload, receiverId })
        );
      }
    });

    // ── disconnect ────────────────────────────────────────────────────────────
    socket.on('disconnect', async (reason) => {
      logger.info(`Socket disconnected: ${socket.id} | User: ${user.username} | Reason: ${reason}`);

      const wentOffline = removeOnlineUser(userId, socket.id);

      if (wentOffline) {
        await User.findByIdAndUpdate(userId, {
          isOnline: false,
          lastSeen: new Date(),
        });

        socket.broadcast.emit('user:offline', {
          userId,
          username: user.username,
          lastSeen: new Date(),
        });
      }
    });
  });
};

export default initSocket;
