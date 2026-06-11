import Income from '../models/Income.js';

// @desc    Get all incomes with search, filter, sort
// @route   GET /api/income
// @access  Private
export const getIncomes = async (req, res) => {
  try {
    const userId = req.user._id;
    const { search, category, startDate, endDate, minAmount, maxAmount, sortBy, sortOrder } = req.query;

    const query = { userId };

    // Search by title
    if (search) {
      query.title = { $regex: search, $options: 'i' };
    }

    // Filter by category
    if (category && category !== 'All') {
      query.category = category;
    }

    // Filter by date range
    if (startDate || endDate) {
      query.date = {};
      if (startDate) {
        query.date.$gte = new Date(startDate);
      }
      if (endDate) {
        // Set end of day for end date
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        query.date.$lte = end;
      }
    }

    // Filter by amount range
    if (minAmount || maxAmount) {
      query.amount = {};
      if (minAmount) {
        query.amount.$gte = Number(minAmount);
      }
      if (maxAmount) {
        query.amount.$lte = Number(maxAmount);
      }
    }

    // Sort configuration
    let sortOptions = { date: -1 }; // default sorting: latest first
    if (sortBy) {
      const order = sortOrder === 'asc' ? 1 : -1;
      sortOptions = { [sortBy]: order };
    }

    const incomes = await Income.find(query).sort(sortOptions);
    res.json(incomes);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

// @desc    Add new income
// @route   POST /api/income
// @access  Private
export const addIncome = async (req, res) => {
  try {
    const { title, amount, category, date, notes } = req.body;

    if (!title || !amount || !category || !date) {
      return res.status(400).json({ message: 'Please provide all required fields' });
    }

    const income = await Income.create({
      userId: req.user._id,
      title,
      amount: Number(amount),
      category,
      date: new Date(date),
      notes,
    });

    res.status(201).json(income);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

// @desc    Update income record
// @route   PUT /api/income/:id
// @access  Private
export const updateIncome = async (req, res) => {
  try {
    const { title, amount, category, date, notes } = req.body;

    let income = await Income.findById(req.params.id);

    if (!income) {
      return res.status(404).json({ message: 'Income record not found' });
    }

    // Verify ownership
    if (income.userId.toString() !== req.user._id.toString()) {
      return res.status(401).json({ message: 'Not authorized' });
    }

    income.title = title || income.title;
    income.amount = amount !== undefined ? Number(amount) : income.amount;
    income.category = category || income.category;
    income.date = date ? new Date(date) : income.date;
    income.notes = notes !== undefined ? notes : income.notes;

    const updatedIncome = await income.save();
    res.json(updatedIncome);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

// @desc    Delete income record
// @route   DELETE /api/income/:id
// @access  Private
export const deleteIncome = async (req, res) => {
  try {
    const income = await Income.findById(req.params.id);

    if (!income) {
      return res.status(404).json({ message: 'Income record not found' });
    }

    // Verify ownership
    if (income.userId.toString() !== req.user._id.toString()) {
      return res.status(401).json({ message: 'Not authorized' });
    }

    await income.deleteOne();
    res.json({ message: 'Income record deleted successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};
