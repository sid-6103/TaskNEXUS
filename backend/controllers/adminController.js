const User = require('../models/User');
const Team = require('../models/Team');
const Project = require('../models/Project');
const Task = require('../models/Task');
const Notification = require('../models/Notification');
const aiService = require('../services/aiService');

// @desc    Get all users (Admin only)
// @route   GET /api/admin/users
// @access  Private (Admin only)
exports.getAllUsers = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized. Admin access required.' });
    }

    const users = await User.find({})
      .select('-password')
      .populate('teams', 'name')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      users: users.map(user => ({
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
        workload: user.workload,
        isActive: user.isActive !== false, // Default to true
        teams: user.teams,
        createdAt: user.createdAt,
        totalTasks: 0, // Will be calculated if needed
        completedTasks: 0
      }))
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create user (Admin only)
// @route   POST /api/admin/users
// @access  Private (Admin only)
exports.createUser = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized. Admin access required.' });
    }

    const { name, email, password, role } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: 'User with this email already exists' });
    }

    const user = await User.create({
      name,
      email,
      password,
      role: role || 'member',
      isActive: true
    });

    const userObj = user.toObject();
    delete userObj.password;

    res.status(201).json({
      success: true,
      user: userObj
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update user (Admin only)
// @route   PUT /api/admin/users/:userId
// @access  Private (Admin only)
exports.updateUser = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized. Admin access required.' });
    }

    const { name, email, role, isActive, workload } = req.body;
    const updateData = {};

    if (name) updateData.name = name;
    if (email) updateData.email = email;
    if (role) updateData.role = role;
    if (typeof isActive === 'boolean') updateData.isActive = isActive;
    if (workload) {
      updateData.workload = {
        current: workload.current || 0,
        capacity: workload.capacity || 40
      };
    }

    const user = await User.findByIdAndUpdate(
      req.params.userId,
      updateData,
      { new: true, runValidators: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({
      success: true,
      user
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete user (Admin only)
// @route   DELETE /api/admin/users/:userId
// @access  Private (Admin only)
exports.deleteUser = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized. Admin access required.' });
    }

    const user = await User.findById(req.params.userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Don't allow deleting yourself
    if (user._id.toString() === req.user.id) {
      return res.status(400).json({ message: 'Cannot delete your own account' });
    }

    // Remove user from teams
    await Team.updateMany(
      { 'members.user': user._id },
      { $pull: { members: { user: user._id } } }
    );

    // Remove user from projects
    await Project.updateMany(
      { members: user._id },
      { $pull: { members: user._id } }
    );

    // Delete user
    await User.findByIdAndDelete(req.params.userId);

    res.json({
      success: true,
      message: 'User deleted successfully'
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get all teams (Admin only)
// @route   GET /api/admin/teams
// @access  Private (Admin only)
exports.getAllTeams = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized. Admin access required.' });
    }

    const teams = await Team.find({})
      .populate('owner', 'name email')
      .populate('members.user', 'name email role')
      .populate('projects', 'name status progress')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      teams
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get all projects (Admin only)
// @route   GET /api/admin/projects
// @access  Private (Admin only)
exports.getAllProjects = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized. Admin access required.' });
    }

    const projects = await Project.find({})
      .populate('team', 'name')
      .populate('manager', 'name email')
      .populate('members', 'name email')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      projects
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Archive project (Admin only)
// @route   PUT /api/admin/projects/:projectId/archive
// @access  Private (Admin only)
exports.archiveProject = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized. Admin access required.' });
    }

    const project = await Project.findByIdAndUpdate(
      req.params.projectId,
      { status: 'archived', archivedAt: new Date() },
      { new: true }
    );

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    res.json({
      success: true,
      project
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get admin analytics dashboard
// @route   GET /api/admin/analytics
// @access  Private (Admin only)
exports.getAdminAnalytics = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized. Admin access required.' });
    }

    const users = await User.find({});
    const teams = await Team.find({});
    const projects = await Project.find({});
    const tasks = await Task.find({});

    // Workload distribution
    const workloadData = users.map(user => ({
      id: user._id,
      name: user.name,
      email: user.email,
      currentWorkload: user.workload.current || 0,
      capacity: user.workload.capacity || 40,
      utilization: user.workload.capacity > 0 
        ? ((user.workload.current || 0) / user.workload.capacity) * 100 
        : 0,
      activeTasks: tasks.filter(t => {
        const assignedToId = t.assignedTo?._id ? t.assignedTo._id.toString() : t.assignedTo?.toString();
        return assignedToId === user._id.toString() && t.status !== 'done';
      }).length
    }));

    // AI predictions for all projects
    const projectsWithPredictions = await Promise.all(
      projects.map(async (project) => {
        try {
          const predictedDate = await aiService.predictProjectEndDate(project);
          return {
            id: project._id,
            name: project.name,
            currentEndDate: project.endDate,
            predictedEndDate: predictedDate,
            progress: project.progress,
            status: project.status
          };
        } catch (error) {
          return {
            id: project._id,
            name: project.name,
            currentEndDate: project.endDate,
            predictedEndDate: null,
            progress: project.progress,
            status: project.status,
            error: 'Prediction unavailable'
          };
        }
      })
    );

    // Overloaded members (utilization > 90%)
    const overloadedMembers = workloadData.filter(m => m.utilization > 90);

    // Delayed tasks
    const delayedTasks = tasks.filter(t => {
      if (!t.dueDate || t.status === 'done') return false;
      return new Date(t.dueDate) < new Date() && t.status !== 'done';
    });

    res.json({
      success: true,
      analytics: {
        overview: {
          totalUsers: users.length,
          totalTeams: teams.length,
          totalProjects: projects.length,
          totalTasks: tasks.length,
          activeProjects: projects.filter(p => p.status === 'active').length,
          completedProjects: projects.filter(p => p.status === 'completed').length
        },
        workloadDistribution: workloadData.sort((a, b) => b.utilization - a.utilization),
        projectsWithPredictions,
        overloadedMembers,
        delayedTasks: delayedTasks.map(t => ({
          id: t._id,
          title: t.title,
          dueDate: t.dueDate,
          assignedTo: t.assignedTo,
          project: t.project
        }))
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Rebalance workload using AI
// @route   POST /api/admin/rebalance-workload
// @access  Private (Admin only)
exports.rebalanceWorkload = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized. Admin access required.' });
    }

    const { projectId } = req.body;
    const recommendations = [];

    if (projectId) {
      const project = await Project.findById(projectId).populate('members');
      if (!project) {
        return res.status(404).json({ message: 'Project not found' });
      }

      const tasks = await Task.find({ project: projectId, status: { $ne: 'done' } });
      
      for (const task of tasks) {
        if (!task.assignedTo) {
          const suggestion = await aiService.suggestOptimalAssignment(task, project.members);
          recommendations.push({
            taskId: task._id,
            taskTitle: task.title,
            suggestedUserId: suggestion,
            reason: 'Optimal workload distribution'
          });
        }
      }
    } else {
      // Rebalance across all projects
      const projects = await Project.find({ status: 'active' });
      
      for (const project of projects) {
        const populatedProject = await Project.findById(project._id).populate('members');
        const tasks = await Task.find({ project: project._id, status: { $ne: 'done' } });
        
        for (const task of tasks) {
          try {
            const suggestion = await aiService.suggestOptimalAssignment(task, populatedProject.members);
            recommendations.push({
              taskId: task._id,
              taskTitle: task.title,
              projectId: project._id,
              projectName: project.name,
              suggestedUserId: suggestion,
              reason: 'Optimal workload distribution'
            });
          } catch (error) {
            console.error('Error suggesting assignment:', error);
          }
        }
      }
    }

    res.json({
      success: true,
      recommendations,
      message: `Found ${recommendments.length} recommendations for workload rebalancing`
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get system configuration
// @route   GET /api/admin/config
// @access  Private (Admin only)
exports.getSystemConfig = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized. Admin access required.' });
    }

    // Get config from environment or default values
    const config = {
      ai: {
        enabled: !!process.env.OPENROUTER_API_KEY,
        provider: 'OpenRouter',
        model: process.env.AI_MODEL || 'google/gemini-pro'
      },
      features: {
        notifications: true,
        analytics: true,
        aiPredictions: !!process.env.OPENROUTER_API_KEY
      },
      defaults: {
        defaultRole: 'member',
        defaultWorkloadCapacity: 40
      }
    };

    res.json({
      success: true,
      config
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update system configuration
// @route   PUT /api/admin/config
// @access  Private (Admin only)
exports.updateSystemConfig = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized. Admin access required.' });
    }

    // Note: In production, you'd want to store this in a database
    // For now, we'll just return success (actual config should be in .env)
    const { features, defaults } = req.body;

    res.json({
      success: true,
      message: 'Configuration updated (Note: Some settings require environment variable changes)',
      config: {
        features: features || {},
        defaults: defaults || {}
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get audit logs
// @route   GET /api/admin/logs
// @access  Private (Admin only)
exports.getAuditLogs = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized. Admin access required.' });
    }

    const { limit = 100, type } = req.query;

    // Get recent activities from tasks, projects, teams
    const recentTasks = await Task.find({})
      .populate('createdBy', 'name email')
      .populate('assignedTo', 'name email')
      .sort({ updatedAt: -1 })
      .limit(parseInt(limit));

    const recentProjects = await Project.find({})
      .populate('manager', 'name email')
      .sort({ updatedAt: -1 })
      .limit(parseInt(limit));

    const logs = [
      ...recentTasks.map(t => ({
        type: 'task',
        action: 'created',
        entityId: t._id,
        entityName: t.title,
        user: t.createdBy?.name || 'Unknown',
        userId: t.createdBy?._id || t.createdBy,
        timestamp: t.createdAt
      })),
      ...recentProjects.map(p => ({
        type: 'project',
        action: 'created',
        entityId: p._id,
        entityName: p.name,
        user: p.manager?.name || 'Unknown',
        userId: p.manager?._id || p.manager,
        timestamp: p.createdAt
      }))
    ].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)).slice(0, parseInt(limit));

    res.json({
      success: true,
      logs
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get all notifications (Admin view)
// @route   GET /api/admin/notifications
// @access  Private (Admin only)
exports.getAllNotifications = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized. Admin access required.' });
    }

    const { limit = 50 } = req.query;

    const notifications = await Notification.find({})
      .populate('user', 'name email')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit));

    res.json({
      success: true,
      notifications
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};




