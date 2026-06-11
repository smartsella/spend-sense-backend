import Budget from '../models/Budget.js';
import Expense from '../models/Expense.js';

// @desc    Get all budgets for user with current spent amounts
// @route   GET /api/budgets
// @access  Private
export const getBudgets = async (req, res) => {
  try {
    const userId = req.user._id;
    const { month } = req.query; // YYYY-MM

    const query = { userId };
    if (month) {
      query.month = month;
    }

    const budgets = await Budget.find(query);

    // Calculate current spending for each budget's category in its month
    const budgetsWithSpent = await Promise.all(
      budgets.map(async (budget) => {
        const [year, monthStr] = budget.month.split('-');
        const startOfMonth = new Date(parseInt(year), parseInt(monthStr) - 1, 1);
        const endOfMonth = new Date(parseInt(year), parseInt(monthStr), 0, 23, 59, 59, 999);

        const expenseQuery = {
          userId,
          date: { $gte: startOfMonth, $lte: endOfMonth },
        };

        if (budget.category !== 'All') {
          expenseQuery.category = budget.category;
        }

        const expensesResult = await Expense.aggregate([
          { $match: expenseQuery },
          { $group: { _id: null, total: { $sum: '$amount' } } },
        ]);

        const currentSpent = expensesResult.length > 0 ? expensesResult[0].total : 0;

        return {
          ...budget.toObject(),
          currentSpent,
        };
      })
    );

    res.json(budgetsWithSpent);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

// @desc    Upsert (Create/Update) budget
// @route   POST /api/budgets
// @access  Private
export const upsertBudget = async (req, res) => {
  try {
    const { category, limit, month } = req.body;

    if (!category || limit === undefined || !month) {
      return res.status(400).json({ message: 'Please provide category, limit, and month (YYYY-MM)' });
    }

    // Upsert budget
    const budget = await Budget.findOneAndUpdate(
      { userId: req.user._id, category, month },
      { limit: Number(limit) },
      { new: true, upsert: true, runValidators: true }
    );

    res.status(200).json(budget);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

// @desc    Update budget limit by ID
// @route   PUT /api/budgets/:id
// @access  Private
export const updateBudget = async (req, res) => {
  try {
    const { limit } = req.body;

    if (limit === undefined) {
      return res.status(400).json({ message: 'Please provide limit' });
    }

    const budget = await Budget.findById(req.params.id);

    if (!budget) {
      return res.status(404).json({ message: 'Budget not found' });
    }

    if (budget.userId.toString() !== req.user._id.toString()) {
      return res.status(401).json({ message: 'Not authorized' });
    }

    budget.limit = Number(limit);
    const updatedBudget = await budget.save();

    res.json(updatedBudget);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

// @desc    Delete budget
// @route   DELETE /api/budgets/:id
// @access  Private
export const deleteBudget = async (req, res) => {
  try {
    const budget = await Budget.findById(req.params.id);

    if (!budget) {
      return res.status(404).json({ message: 'Budget not found' });
    }

    if (budget.userId.toString() !== req.user._id.toString()) {
      return res.status(401).json({ message: 'Not authorized' });
    }

    await budget.deleteOne();
    res.json({ message: 'Budget deleted successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};
