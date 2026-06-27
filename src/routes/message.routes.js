// src/routes/message.routes.js
import { Router } from 'express';
import { getDirectMessageHistory } from '../controllers/message.controller.js';
import { protect } from '../middleware/auth.js';

const router = Router();

router.use(protect);

router.get('/direct/:partnerId', getDirectMessageHistory);

export default router;
