import Expense from '../models/Expense.js';
import Budget from '../models/Budget.js';
import Notification from '../models/Notification.js';

// Helper to check budget limits and trigger notifications
const checkBudgetLimits = async (userId, category, date) => {
  try {
    // Get month in YYYY-MM format
    const expenseDate = new Date(date);
    const month = `${expenseDate.getFullYear()}-${String(expenseDate.getMonth() + 1).padStart(2, '0')}`;

    // Find budgets for the user for this month (both category-specific and overall "All")
    const budgets = await Budget.find({
      userId,
      month,
      category: { $in: [category, 'All'] },
    });

    if (budgets.length === 0) return;

    // Calculate monthly start and end dates
    const startOfMonth = new Date(expenseDate.getFullYear(), expenseDate.getMonth(), 1);
    const endOfMonth = new Date(expenseDate.getFullYear(), expenseDate.getMonth() + 1, 0, 23, 59, 59, 999);

    // Get total expenses for specific category this month
    const categoryExpensesResult = await Expense.aggregate([
      {
        $match: {
          userId,
          category,
          date: { $gte: startOfMonth, $lte: endOfMonth },
        },
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$amount' },
        },
      },
    ]);
    const categoryTotal = categoryExpensesResult.length > 0 ? categoryExpensesResult[0].total : 0;

    // Get total overall expenses this month
    const overallExpensesResult = await Expense.aggregate([
      {
        $match: {
          userId,
          date: { $gte: startOfMonth, $lte: endOfMonth },
        },
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$amount' },
        },
      },
    ]);
    const overallTotal = overallExpensesResult.length > 0 ? overallExpensesResult[0].total : 0;

    for (const budget of budgets) {
      const isAll = budget.category === 'All';
      const currentSpent = isAll ? overallTotal : categoryTotal;

      if (currentSpent > budget.limit) {
        const percent = Math.round((currentSpent / budget.limit) * 100);
        const categoryLabel = isAll ? 'overall' : `"${budget.category}"`;
        const message = `Budget Limit Exceeded for ${categoryLabel} in ${month}: Spent ${percent}% (${currentSpent.toFixed(2)} of ${budget.limit.toFixed(2)})`;

        // Check if an identical unread warning exists to prevent spamming
        const existingNotification = await Notification.findOne({
          userId,
          type: 'Budget Warning',
          message,
          isRead: false,
        });

        if (!existingNotification) {
          await Notification.create({
            userId,
            type: 'Budget Warning',
            message,
          });
        }
      }
    }
  } catch (error) {
    console.error('Error checking budget limits:', error);
  }
};

// @desc    Get all expenses with search, filter, sort
// @route   GET /api/expense
// @access  Private
export const getExpenses = async (req, res) => {
  try {
    const userId = req.user._id;
    const { search, category, startDate, endDate, minAmount, maxAmount, sortBy, sortOrder } = req.query;

    const query = { userId };

    if (search) {
      query.title = { $regex: search, $options: 'i' };
    }

    if (category && category !== 'All') {
      query.category = category;
    }

    if (startDate || endDate) {
      query.date = {};
      if (startDate) {
        query.date.$gte = new Date(startDate);
      }
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        query.date.$lte = end;
      }
    }

    if (minAmount || maxAmount) {
      query.amount = {};
      if (minAmount) {
        query.amount.$gte = Number(minAmount);
      }
      if (maxAmount) {
        query.amount.$lte = Number(maxAmount);
      }
    }

    let sortOptions = { date: -1 };
    if (sortBy) {
      const order = sortOrder === 'asc' ? 1 : -1;
      sortOptions = { [sortBy]: order };
    }

    const expenses = await Expense.find(query).sort(sortOptions);
    res.json(expenses);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

// @desc    Add new expense
// @route   POST /api/expense
// @access  Private
export const addExpense = async (req, res) => {
  try {
    const { title, amount, category, date, notes } = req.body;

    if (!title || !amount || !category || !date) {
      return res.status(400).json({ message: 'Please provide all required fields' });
    }

    const expense = await Expense.create({
      userId: req.user._id,
      title,
      amount: Number(amount),
      category,
      date: new Date(date),
      notes,
    });

    // Check budget limit in background
    await checkBudgetLimits(req.user._id, category, date);

    res.status(201).json(expense);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

// @desc    Update expense record
// @route   PUT /api/expense/:id
// @access  Private
export const updateExpense = async (req, res) => {
  try {
    const { title, amount, category, date, notes } = req.body;

    let expense = await Expense.findById(req.params.id);

    if (!expense) {
      return res.status(404).json({ message: 'Expense record not found' });
    }

    if (expense.userId.toString() !== req.user._id.toString()) {
      return res.status(401).json({ message: 'Not authorized' });
    }

    expense.title = title || expense.title;
    expense.amount = amount !== undefined ? Number(amount) : expense.amount;
    expense.category = category || expense.category;
    expense.date = date ? new Date(date) : expense.date;
    expense.notes = notes !== undefined ? notes : expense.notes;

    const updatedExpense = await expense.save();

    // Check budget limit in background
    await checkBudgetLimits(req.user._id, updatedExpense.category, updatedExpense.date);

    res.json(updatedExpense);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

// @desc    Delete expense record
// @route   DELETE /api/expense/:id
// @access  Private
export const deleteExpense = async (req, res) => {
  try {
    const expense = await Expense.findById(req.params.id);

    if (!expense) {
      return res.status(404).json({ message: 'Expense record not found' });
    }

    if (expense.userId.toString() !== req.user._id.toString()) {
      return res.status(401).json({ message: 'Not authorized' });
    }

    const userId = expense.userId;
    const category = expense.category;
    const date = expense.date;

    await expense.deleteOne();

    // Recheck budget limits since expense was deleted
    await checkBudgetLimits(userId, category, date);

    res.json({ message: 'Expense record deleted successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};
