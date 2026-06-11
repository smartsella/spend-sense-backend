import express from 'express';
import {
  getBudgets,
  upsertBudget,
  updateBudget,
  deleteBudget,
} from '../controllers/budgetController.js';
import protect from '../middlewares/authMiddleware.js';

const router = express.Router();

router.route('/')
  .get(protect, getBudgets)
  .post(protect, upsertBudget);

router.route('/:id')
  .put(protect, updateBudget)
  .delete(protect, deleteBudget);

export default router;
