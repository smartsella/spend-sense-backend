import Goal from '../models/Goal.js';
import Notification from '../models/Notification.js';

// @desc    Get all goals for user
// @route   GET /api/goals
// @access  Private
export const getGoals = async (req, res) => {
  try {
    const goals = await Goal.find({ userId: req.user._id }).sort({ createdAt: -1 });
    res.json(goals);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

// @desc    Add new financial goal
// @route   POST /api/goals
// @access  Private
export const addGoal = async (req, res) => {
  try {
    const { title, targetAmount, savedAmount } = req.body;

    if (!title || !targetAmount) {
      return res.status(400).json({ message: 'Please provide title and target amount' });
    }

    const saved = savedAmount !== undefined ? Number(savedAmount) : 0;
    const status = saved >= Number(targetAmount) ? 'Completed' : 'In Progress';

    const goal = await Goal.create({
      userId: req.user._id,
      title,
      targetAmount: Number(targetAmount),
      savedAmount: saved,
      status,
    });

    if (status === 'Completed') {
      await Notification.create({
        userId: req.user._id,
        type: 'Goal Completion',
        message: `Goal Completed: You reached your target for "${title}"!`,
      });
    }

    res.status(201).json(goal);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

// @desc    Update financial goal / saved amount
// @route   PUT /api/goals/:id
// @access  Private
export const updateGoal = async (req, res) => {
  try {
    const { title, targetAmount, savedAmount } = req.body;

    let goal = await Goal.findById(req.params.id);

    if (!goal) {
      return res.status(404).json({ message: 'Goal not found' });
    }

    if (goal.userId.toString() !== req.user._id.toString()) {
      return res.status(401).json({ message: 'Not authorized' });
    }

    goal.title = title || goal.title;
    goal.targetAmount = targetAmount !== undefined ? Number(targetAmount) : goal.targetAmount;
    goal.savedAmount = savedAmount !== undefined ? Number(savedAmount) : goal.savedAmount;

    const previouslyCompleted = goal.status === 'Completed';
    goal.status = goal.savedAmount >= goal.targetAmount ? 'Completed' : 'In Progress';

    const updatedGoal = await goal.save();

    // Trigger notification only if it just transitioned to Completed
    if (updatedGoal.status === 'Completed' && !previouslyCompleted) {
      await Notification.create({
        userId: req.user._id,
        type: 'Goal Completion',
        message: `Goal Completed: You reached your target for "${updatedGoal.title}"!`,
      });
    }

    res.json(updatedGoal);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

// @desc    Delete goal
// @route   DELETE /api/goals/:id
// @access  Private
export const deleteGoal = async (req, res) => {
  try {
    const goal = await Goal.findById(req.params.id);

    if (!goal) {
      return res.status(404).json({ message: 'Goal not found' });
    }

    if (goal.userId.toString() !== req.user._id.toString()) {
      return res.status(401).json({ message: 'Not authorized' });
    }

    await goal.deleteOne();
    res.json({ message: 'Goal deleted successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};
