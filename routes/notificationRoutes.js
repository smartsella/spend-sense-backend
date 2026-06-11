import express from 'express';
import {
  getNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
} from '../controllers/notificationController.js';
import protect from '../middlewares/authMiddleware.js';

const router = express.Router();

router.route('/')
  .get(protect, getNotifications);

router.route('/read-all')
  .put(protect, markAllNotificationsAsRead);

router.route('/:id/read')
  .put(protect, markNotificationAsRead);

router.route('/:id')
  .delete(protect, deleteNotification);

export default router;
