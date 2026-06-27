// src/routes/user.routes.js
import { Router } from 'express';
import {
  getUser,
  updateProfile,
  getDashboard,
  searchUsers,
} from '../controllers/user.controller.js';
import { protect } from '../middleware/auth.js';

const router = Router();

// All user routes require authentication
router.use(protect);

router.get('/dashboard', getDashboard);
router.get('/search', searchUsers);
router.get('/:id', getUser);
router.patch('/profile', updateProfile);

export default router;
