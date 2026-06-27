// src/models/Message.js
import mongoose from 'mongoose';

/**
 * A unified message schema that handles both room messages and direct messages.
 *  - Room message  → roomId is set,  receiver is null
 *  - Direct message → receiver is set, roomId is null
 */
const messageSchema = new mongoose.Schema(
  {
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    // For group (room) messages
    roomId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Room',
      default: null,
    },
    // For direct (1-to-1) messages
    receiver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    text: {
      type: String,
      required: [true, 'Message text is required'],
      maxlength: [2000, 'Message must not exceed 2000 characters'],
      trim: true,
    },
    isRead: {
      type: Boolean,
      default: false,
    },
    readAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// ── Validation: exactly one of roomId / receiver must be set ─────────────────
messageSchema.pre('validate', function (next) {
  const hasRoom = !!this.roomId;
  const hasDirect = !!this.receiver;

  if (hasRoom === hasDirect) {
    return next(
      new Error('A message must target either a room OR a user, not both or neither.')
    );
  }
  next();
});

// ── Indexes for efficient queries ────────────────────────────────────────────
messageSchema.index({ roomId: 1, createdAt: -1 });
messageSchema.index({ sender: 1, receiver: 1, createdAt: -1 });
messageSchema.index({ receiver: 1, isRead: 1 });

const Message = mongoose.model('Message', messageSchema);
export default Message;
