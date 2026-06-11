import express from 'express';
import {
  getIncomes,
  addIncome,
  updateIncome,
  deleteIncome,
} from '../controllers/incomeController.js';
import protect from '../middlewares/authMiddleware.js';

const router = express.Router();

router.route('/')
  .get(protect, getIncomes)
  .post(protect, addIncome);

router.route('/:id')
  .put(protect, updateIncome)
  .delete(protect, deleteIncome);

export default router;
