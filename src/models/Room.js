// src/models/Room.js
import mongoose from 'mongoose';

const roomSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Room name is required'],
      unique: true,
      trim: true,
      minlength: [2, 'Room name must be at least 2 characters'],
      maxlength: [50, 'Room name must not exceed 50 characters'],
    },
    description: {
      type: String,
      maxlength: [300, 'Description must not exceed 300 characters'],
      default: '',
    },
    creator: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    participants: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    isPrivate: {
      type: Boolean,
      default: false,
    },
    lastMessage: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Message',
      default: null,
    },
  },
  { timestamps: true }
);

// Index for fast lookup of rooms a user participates in
roomSchema.index({ participants: 1 });
roomSchema.index({ name: 'text', description: 'text' });

const Room = mongoose.model('Room', roomSchema);
export default Room;
