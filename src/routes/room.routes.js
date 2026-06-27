// src/routes/room.routes.js
import { Router } from 'express';
import {
  createRoom,
  getAllRooms,
  getRoom,
  joinRoom,
  leaveRoom,
  getRoomMessages,
} from '../controllers/room.controller.js';
import { protect } from '../middleware/auth.js';

const router = Router();

router.use(protect);

router.route('/').get(getAllRooms).post(createRoom);
router.route('/:id').get(getRoom);
router.post('/:id/join', joinRoom);
router.post('/:id/leave', leaveRoom);
router.get('/:id/messages', getRoomMessages);

export default router;
