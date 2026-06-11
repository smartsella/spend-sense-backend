import Expense from '../models/Expense.js';
import Income from '../models/Income.js';

// @desc    Get smart financial insights
// @route   GET /api/insights
// @access  Private
export const getInsights = async (req, res) => {
  try {
    const userId = req.user._id;

    // Get current date, current month dates, and last month dates
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth(); // 0-indexed

    const startOfCurrentMonth = new Date(currentYear, currentMonth, 1);
    const endOfCurrentMonth = new Date(currentYear, currentMonth + 1, 0, 23, 59, 59, 999);

    const startOfLastMonth = new Date(currentYear, currentMonth - 1, 1);
    const endOfLastMonth = new Date(currentYear, currentMonth, 0, 23, 59, 59, 999);

    const insights = [];

    // 1. Calculate category spending breakdown for current month
    const categorySpending = await Expense.aggregate([
      {
        $match: {
          userId,
          date: { $gte: startOfCurrentMonth, $lte: endOfCurrentMonth },
        },
      },
      {
        $group: {
          _id: '$category',
          total: { $sum: '$amount' },
        },
      },
      { $sort: { total: -1 } },
    ]);

    const totalExpenseResult = await Expense.aggregate([
      {
        $match: {
          userId,
          date: { $gte: startOfCurrentMonth, $lte: endOfCurrentMonth },
        },
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$amount' },
        },
      },
    ]);

    const totalExpense = totalExpenseResult.length > 0 ? totalExpenseResult[0].total : 0;

    if (totalExpense > 0 && categorySpending.length > 0) {
      const highestCategory = categorySpending[0];
      const percentage = Math.round((highestCategory.total / totalExpense) * 100);
      insights.push({
        type: 'breakdown',
        message: `You spent ${percentage}% of your expenses on ${highestCategory._id} this month.`,
        severity: percentage > 35 ? 'warning' : 'info',
      });
    } else {
      insights.push({
        type: 'breakdown',
        message: 'No expenses recorded this month yet. Add some to get spending insights!',
        severity: 'info',
      });
    }

    // 2. Month-over-Month comparison for categories
    if (categorySpending.length > 0) {
      const topCategoryName = categorySpending[0]._id;

      // Find top category spending last month
      const lastMonthTopCatResult = await Expense.aggregate([
        {
          $match: {
            userId,
            category: topCategoryName,
            date: { $gte: startOfLastMonth, $lte: endOfLastMonth },
          },
        },
        {
          $group: {
            _id: null,
            total: { $sum: '$amount' },
          },
        },
      ]);

      const lastMonthTopCatTotal = lastMonthTopCatResult.length > 0 ? lastMonthTopCatResult[0].total : 0;
      const currentMonthTopCatTotal = categorySpending[0].total;

      if (lastMonthTopCatTotal > 0) {
        const diff = currentMonthTopCatTotal - lastMonthTopCatTotal;
        const changePercent = Math.round((Math.abs(diff) / lastMonthTopCatTotal) * 100);

        if (diff > 0) {
          insights.push({
            type: 'trend',
            message: `${topCategoryName} expenses increased by ${changePercent}% compared to last month.`,
            severity: 'warning',
          });
        } else if (diff < 0) {
          insights.push({
            type: 'trend',
            message: `${topCategoryName} expenses decreased by ${changePercent}% compared to last month. Great job!`,
            severity: 'success',
          });
        }
      }
    }

    // 3. Potential Monthly Savings Calculator
    const currentMonthIncomeResult = await Income.aggregate([
      {
        $match: {
          userId,
          date: { $gte: startOfCurrentMonth, $lte: endOfCurrentMonth },
        },
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$amount' },
        },
      },
    ]);

    const totalIncome = currentMonthIncomeResult.length > 0 ? currentMonthIncomeResult[0].total : 0;

    // Filter shopping, entertainment, travel (discretionary spending categories)
    const discretionarySpendResult = await Expense.aggregate([
      {
        $match: {
          userId,
          category: { $in: ['Shopping', 'Entertainment', 'Travel'] },
          date: { $gte: startOfCurrentMonth, $lte: endOfCurrentMonth },
        },
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$amount' },
        },
      },
    ]);

    const discretionaryTotal = discretionarySpendResult.length > 0 ? discretionarySpendResult[0].total : 0;

    if (discretionaryTotal > 0) {
      // Propose saving 20% of discretionary spending
      const potentialSaving = Math.round(discretionaryTotal * 0.2);
      if (potentialSaving > 0) {
        insights.push({
          type: 'saving',
          message: `You can save ₹${potentialSaving} this month if you reduce unnecessary spending (like Shopping, Entertainment, and Travel) by 20%.`,
          severity: 'success',
        });
      }
    } else {
      // If no discretionary spending yet, general balance insight
      const currentBalance = totalIncome - totalExpense;
      if (currentBalance < 0 && totalIncome > 0) {
        insights.push({
          type: 'saving',
          message: 'Warning: Your spending exceeds your income this month. Try to cut back on discretionary purchases.',
          severity: 'danger',
        });
      } else if (currentBalance > 0) {
        const savingRate = Math.round((currentBalance / totalIncome) * 100);
        insights.push({
          type: 'saving',
          message: `Awesome! You have saved ${savingRate}% of your income this month (₹${currentBalance}).`,
          severity: 'success',
        });
      }
    }

    res.json(insights);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};
