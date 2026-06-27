# Real-Time Chat Application

Production-ready, real-time chat app built with **Node.js, Express, Socket.io, MongoDB (Mongoose), JWT, and bcrypt**.

---

## Folder Structure

```
chat-app/
├── src/
│   ├── config/
│   │   └── db.js                # MongoDB connection with error handling & event hooks
│   ├── controllers/
│   │   ├── auth.controller.js   # register, login, logout, getMe
│   │   ├── user.controller.js   # getUser, updateProfile, getDashboard, searchUsers
│   │   ├── room.controller.js   # CRUD + join/leave + message history
│   │   └── message.controller.js# DM history endpoint
│   ├── middleware/
│   │   ├── auth.js              # protect (HTTP) + authenticateSocket (WS)
│   │   ├── errorHandler.js      # Global error handler + Mongoose/JWT normalizers
│   │   └── rateLimiter.js       # API + auth-specific rate limiting
│   ├── models/
│   │   ├── User.js              # Schema + bcrypt pre-save hook + comparePassword
│   │   ├── Room.js              # Schema + compound indexes
│   │   └── Message.js           # Unified room/DM schema + validation
│   ├── routes/
│   │   ├── auth.routes.js
│   │   ├── user.routes.js
│   │   ├── room.routes.js
│   │   └── message.routes.js
│   ├── services/
│   │   ├── auth.service.js      # registerUser, loginUser
│   │   ├── user.service.js      # profile, dashboard, search
│   │   ├── room.service.js      # room CRUD + participant management
│   │   └── message.service.js   # persist + retrieve messages (transactions)
│   ├── socket/
│   │   └── index.js             # Socket.io event handlers + online-user tracker
│   ├── utils/
│   │   ├── AppError.js          # Operational error class + catchAsync wrapper
│   │   ├── jwt.js               # signToken, verifyToken, createSendToken
│   │   └── logger.js            # Winston logger (console + file transports)
│   ├── app.js                   # Express app (middleware stack + routes)
│   └── server.js                # Entry point: DB → HTTP server → Socket.io → listen
├── logs/
│   ├── error.log
│   └── combined.log
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

---

## Quick Start

```bash
# 1. Clone & install
npm install

# 2. Configure environment
cp .env.example .env
# Edit .env with your values (MONGO_URI, JWT_SECRET, etc.)

# 3. Run (development)
npm run dev

# 4. Run (production)
npm start
```

---

## Environment Variables (`.env`)

| Variable                | Required | Description                                 |
|-------------------------|----------|---------------------------------------------|
| `NODE_ENV`              | Yes      | `development` or `production`               |
| `PORT`                  | No       | HTTP server port (default: 5000)            |
| `MONGO_URI`             | Yes      | MongoDB connection string                   |
| `JWT_SECRET`            | Yes      | ≥ 64-character random string                |
| `JWT_EXPIRES_IN`        | No       | Token lifetime (default: `7d`)              |
| `JWT_COOKIE_EXPIRES_IN` | No       | Cookie lifetime in days (default: `7`)      |
| `BCRYPT_SALT_ROUNDS`    | No       | bcrypt work factor (default: `12`)          |
| `CLIENT_ORIGIN`         | Yes      | CORS-allowed frontend origin                |
| `RATE_LIMIT_WINDOW_MS`  | No       | Rate-limit window ms (default: `900000`)    |
| `RATE_LIMIT_MAX`        | No       | Max requests per window (default: `100`)    |

---

## REST API Reference

### Auth  `/api/auth`
| Method | Path        | Auth | Description              |
|--------|-------------|------|--------------------------|
| POST   | `/register` | No   | Register a new user      |
| POST   | `/login`    | No   | Login, receive JWT token |
| POST   | `/logout`   | No   | Clear auth cookie        |
| GET    | `/me`       | Yes  | Get current user         |

### Users  `/api/users`
| Method | Path           | Auth | Description                      |
|--------|----------------|------|----------------------------------|
| GET    | `/dashboard`   | Yes  | Rooms + recent DMs               |
| GET    | `/search?q=`   | Yes  | Search users by username         |
| GET    | `/:id`         | Yes  | Get user profile                 |
| PATCH  | `/profile`     | Yes  | Update own profile               |

### Rooms  `/api/rooms`
| Method | Path                  | Auth | Description                    |
|--------|-----------------------|------|--------------------------------|
| GET    | `/`                   | Yes  | List all public rooms          |
| POST   | `/`                   | Yes  | Create a room                  |
| GET    | `/:id`                | Yes  | Get room details + members     |
| POST   | `/:id/join`           | Yes  | Join a room                    |
| POST   | `/:id/leave`          | Yes  | Leave a room                   |
| GET    | `/:id/messages`       | Yes  | Get room message history       |

### Messages  `/api/messages`
| Method | Path                    | Auth | Description              |
|--------|-------------------------|------|--------------------------|
| GET    | `/direct/:partnerId`    | Yes  | Get DM history with user |

---

## Socket.io Events

### Authentication
Pass the JWT in the handshake:
```js
const socket = io('http://localhost:5000', {
  auth: { token: '<JWT>' }
});
```

### Client → Server (emit)

| Event                  | Payload                          | Description                         |
|------------------------|----------------------------------|-------------------------------------|
| `join_room`            | `{ roomId }`                     | Join a room channel                 |
| `send_room_message`    | `{ roomId, text }`               | Send a message to a room            |
| `send_private_message` | `{ receiverId, text }`           | Send a direct message               |
| `typing:start`         | `{ roomId? } or { receiverId? }` | Broadcast "user is typing"          |
| `typing:stop`          | `{ roomId? } or { receiverId? }` | Broadcast "user stopped typing"     |

All emits support acknowledgement callbacks:
```js
socket.emit('send_room_message', { roomId, text }, (ack) => {
  if (ack.status === 'ok') console.log('Delivered:', ack.message);
});
```

### Server → Client (listen)

| Event               | Payload                                 | Description                        |
|---------------------|-----------------------------------------|------------------------------------|
| `room:new_message`  | Populated `Message` object              | Broadcast to all room members      |
| `room:user_joined`  | `{ roomId, user }`                      | Notify room of new participant     |
| `dm:new_message`    | Populated `Message` object              | Delivered to receiver (all tabs)   |
| `typing:start`      | `{ userId, username, roomId/receiverId }`| Someone started typing             |
| `typing:stop`       | `{ userId, username, roomId/receiverId }`| Someone stopped typing             |
| `user:online`       | `{ userId, username }`                  | A user came online                 |
| `user:offline`      | `{ userId, username, lastSeen }`        | A user went offline                |

---

## Architecture Decisions

### Layered Architecture
```
HTTP Request → Route → Middleware (auth, rate-limit) → Controller → Service → Model → MongoDB
WebSocket    → authenticateSocket middleware          → Socket handler → Service → Model → MongoDB
```
- **Controllers** are thin: they parse the request and delegate to services.
- **Services** contain all business logic and are framework-agnostic.
- **Models** own schema, validation, and DB-level hooks.

### Security
- Passwords hashed with **bcrypt** (salt rounds configurable via env).
- JWT issued as both a `Bearer` token (for API clients) and an **HttpOnly cookie** (for browsers).
- `helmet` sets secure HTTP headers on every response.
- CORS locked to `CLIENT_ORIGIN`.
- Auth endpoints rate-limited to **10 requests / 15 min** to mitigate brute-force.
- Input size capped at **10 KB** per request.

### Real-Time
- A **single HTTP server** shares its port between Express and Socket.io — no extra port required.
- Socket connections are authenticated via JWT before any event is processed.
- `onlineUsers` Map tracks multiple socket sessions per user (multi-tab support).
- Messages are **persisted to MongoDB before broadcasting** — no data loss on disconnect.
- Room messages use a **Mongoose session/transaction** to atomically update the room's `lastMessage` reference.

### Error Handling
- `AppError` class marks "operational" errors (user-facing) vs programming errors.
- `catchAsync` wrapper eliminates try/catch boilerplate in controllers.
- Global error handler normalizes Mongoose (CastError, duplicate key, ValidationError) and JWT errors into clean HTTP responses.
- In development, full stack traces are returned; in production, internals are hidden.
