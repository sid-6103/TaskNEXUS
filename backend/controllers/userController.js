const User = require('../models/User');
const Task = require('../models/Task');

// @desc    Get current user
// @route   GET /api/users/me
// @access  Private
exports.getUser = async (req, res) => {
  try {
    const user = await User.findById(req.user.id)
      .populate('teams', 'name description')
      .populate('tasks', 'title status priority');

    res.json({
      success: true,
      user
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get all users
// @route   GET /api/users
// @access  Private
exports.getUsers = async (req, res) => {
  try {
    const users = await User.find({})
      .select('name email role avatar workload teams')
      .populate('teams', 'name');

    res.json({
      success: true,
      users
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update user
// @route   PUT /api/users/me
// @access  Private
exports.updateUser = async (req, res) => {
  try {
    const { name, avatar, settings } = req.body;

    const user = await User.findByIdAndUpdate(
      req.user.id,
      {
        name,
        avatar,
        settings: { ...req.user.settings, ...settings }
      },
      { new: true, runValidators: true }
    );

    res.json({
      success: true,
      user
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get user stats
// @route   GET /api/users/stats
// @access  Private
exports.getUserStats = async (req, res) => {
  try {
    const userId = req.user.id;

    const tasks = await Task.find({
      $or: [
        { assignedTo: userId },
        { createdBy: userId }
      ]
    });

    const stats = {
      totalTasks: tasks.length,
      completedTasks: tasks.filter(t => t.status === 'done').length,
      inProgressTasks: tasks.filter(t => t.status === 'in-progress').length,
      todoTasks: tasks.filter(t => t.status === 'todo').length,
      totalHours: tasks.reduce((sum, t) => sum + (t.actualHours || 0), 0),
      workload: req.user.workload
    };

    res.json({
      success: true,
      stats
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

