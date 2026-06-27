// src/server.js  — Entry point
import 'dotenv/config';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';

import app from './app.js';
import connectDB from './config/db.js';
import initSocket from './socket/index.js';
import logger from './utils/logger.js';

const PORT = process.env.PORT || 5000;

// ── Bootstrap ─────────────────────────────────────────────────────────────────
const bootstrap = async () => {
  // 1. Connect to MongoDB
  await connectDB();

  // 2. Create a single underlying HTTP server (shared by Express + Socket.io)
  const httpServer = http.createServer(app);

  // 3. Attach Socket.io to the same HTTP server
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: process.env.CLIENT_ORIGIN || 'http://localhost:3000',
      credentials: true,
    },
    pingTimeout: 60000,  // 60 s before a silent client is disconnected
    pingInterval: 25000, // heartbeat every 25 s
  });

  // 4. Register all socket event handlers
  initSocket(io);

  // 5. Start listening
  httpServer.listen(PORT, () => {
    logger.info(`🚀  Server running in ${process.env.NODE_ENV} mode on port ${PORT}`);
  });
};

bootstrap().catch((err) => {
  logger.error(`Fatal bootstrap error: ${err.message}`, err);
  process.exit(1);
});

// ── Graceful Shutdown ─────────────────────────────────────────────────────────
const shutdown = (signal) => {
  logger.info(`${signal} received. Shutting down gracefully...`);
  process.exit(0);
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// Catch unhandled promise rejections (programming errors)
process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled Rejection:', reason);
  process.exit(1);
});

process.on('uncaughtException', (err) => {
  logger.error('Uncaught Exception:', err);
  process.exit(1);
});
