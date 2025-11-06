const Task = require('../models/Task');
const Project = require('../models/Project');
const User = require('../models/User');
const Team = require('../models/Team');

// @desc    Get project analytics
// @route   GET /api/analytics/project/:projectId
// @access  Private
exports.getProjectAnalytics = async (req, res) => {
  try {
    const project = await Project.findById(req.params.projectId);

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    const tasks = await Task.find({ project: project._id });
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(t => t.status === 'done').length;
    const inProgressTasks = tasks.filter(t => t.status === 'in-progress').length;
    const todoTasks = tasks.filter(t => t.status === 'todo').length;

    // Status distribution
    const statusDistribution = {
      todo: todoTasks,
      'in-progress': inProgressTasks,
      'in-review': tasks.filter(t => t.status === 'in-review').length,
      done: completedTasks
    };

    // Priority distribution
    const priorityDistribution = {
      low: tasks.filter(t => t.priority === 'low').length,
      medium: tasks.filter(t => t.priority === 'medium').length,
      high: tasks.filter(t => t.priority === 'high').length,
      urgent: tasks.filter(t => t.priority === 'urgent').length
    };

    // Tasks by assignee
    const tasksByAssignee = {};
    tasks.forEach(task => {
      if (task.assignedTo) {
        const assigneeId = task.assignedTo.toString();
        if (!tasksByAssignee[assigneeId]) {
          tasksByAssignee[assigneeId] = { total: 0, completed: 0 };
        }
        tasksByAssignee[assigneeId].total++;
        if (task.status === 'done') {
          tasksByAssignee[assigneeId].completed++;
        }
      }
    });

    // Time estimates vs actual
    const timeAnalysis = {
      totalEstimated: tasks.reduce((sum, t) => sum + (t.estimatedHours || 0), 0),
      totalActual: tasks.reduce((sum, t) => sum + (t.actualHours || 0), 0),
      completedWithTime: tasks.filter(t => t.status === 'done' && t.actualHours).length
    };

    // Velocity (tasks completed per week)
    const now = new Date();
    const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const completedThisWeek = tasks.filter(t => 
      t.status === 'done' && t.updatedAt >= oneWeekAgo
    ).length;

    // Delay analysis
    const overdueTasks = tasks.filter(t => {
      if (!t.dueDate || t.status === 'done') return false;
      return new Date(t.dueDate) < new Date();
    }).length;

    const analytics = {
      project: {
        id: project._id,
        name: project.name,
        progress: project.progress,
        startDate: project.startDate,
        endDate: project.endDate,
        predictedEndDate: project.predictedEndDate
      },
      tasks: {
        total: totalTasks,
        completed: completedTasks,
        inProgress: inProgressTasks,
        todo: todoTasks,
        overdue: overdueTasks
      },
      statusDistribution,
      priorityDistribution,
      timeAnalysis,
      velocity: {
        thisWeek: completedThisWeek,
        average: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 7) : 0
      },
      tasksByAssignee
    };

    res.json({
      success: true,
      analytics
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get team analytics
// @route   GET /api/analytics/team/:teamId
// @access  Private
exports.getTeamAnalytics = async (req, res) => {
  try {
    const team = await Team.findById(req.params.teamId);

    if (!team) {
      return res.status(404).json({ message: 'Team not found' });
    }

    const projects = await Project.find({ team: team._id });
    const allTasks = await Task.find({ team: team._id });

    // Workload distribution
    const workloadDistribution = {};
    for (const member of team.members) {
      const user = await User.findById(member.user);
      const userTasks = allTasks.filter(t => t.assignedTo?.toString() === member.user.toString());
      workloadDistribution[member.user.toString()] = {
        name: user.name,
        currentTasks: userTasks.length,
        completedTasks: userTasks.filter(t => t.status === 'done').length,
        workload: user.workload.current,
        capacity: user.workload.capacity
      };
    }

    // Project progress
    const projectProgress = projects.map(p => ({
      id: p._id,
      name: p.name,
      progress: p.progress,
      status: p.status,
      taskCount: allTasks.filter(t => t.project.toString() === p._id.toString()).length
    }));

    const analytics = {
      team: {
        id: team._id,
        name: team.name,
        memberCount: team.members.length,
        projectCount: projects.length
      },
      workloadDistribution,
      projectProgress,
      totalTasks: allTasks.length,
      completedTasks: allTasks.filter(t => t.status === 'done').length
    };

    res.json({
      success: true,
      analytics
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get user analytics
// @route   GET /api/analytics/user
// @access  Private
exports.getUserAnalytics = async (req, res) => {
  try {
    const userId = req.user.id;
    const tasks = await Task.find({
      $or: [
        { assignedTo: userId },
        { createdBy: userId }
      ]
    });

    const assignedTasks = tasks.filter(t => t.assignedTo?.toString() === userId);
    const createdTasks = tasks.filter(t => t.createdBy.toString() === userId);

    // Completion rate
    const completedTasks = assignedTasks.filter(t => t.status === 'done').length;
    const completionRate = assignedTasks.length > 0
      ? (completedTasks / assignedTasks.length) * 100
      : 0;

    // Time accuracy - calculates how close actual is to estimated (0-1 scale, where 1 = perfect match)
    const tasksWithTime = assignedTasks.filter(t => t.estimatedHours && t.actualHours && t.estimatedHours > 0);
    const avgTimeAccuracy = tasksWithTime.length > 0
      ? tasksWithTime.reduce((sum, t) => {
          // Use ratio of min to max to get accuracy (0-1 scale)
          // Perfect match = 1.0, larger differences = lower values
          const ratio = Math.min(t.actualHours, t.estimatedHours) / Math.max(t.actualHours, t.estimatedHours);
          return sum + ratio;
        }, 0) / tasksWithTime.length
      : 0;

    // Tasks by status
    const statusBreakdown = {
      todo: assignedTasks.filter(t => t.status === 'todo').length,
      'in-progress': assignedTasks.filter(t => t.status === 'in-progress').length,
      'in-review': assignedTasks.filter(t => t.status === 'in-review').length,
      done: completedTasks
    };

    // Velocity (tasks per week)
    const now = new Date();
    const weeks = [];
    for (let i = 3; i >= 0; i--) {
      const weekStart = new Date(now.getTime() - i * 7 * 24 * 60 * 60 * 1000);
      const weekEnd = new Date(weekStart.getTime() + 7 * 24 * 60 * 60 * 1000);
      const weekTasks = assignedTasks.filter(t =>
        t.status === 'done' &&
        t.updatedAt >= weekStart &&
        t.updatedAt < weekEnd
      );
      weeks.push({
        week: weekStart.toISOString().split('T')[0],
        completed: weekTasks.length
      });
    }

    const analytics = {
      totalTasks: assignedTasks.length,
      createdTasks: createdTasks.length,
      completedTasks,
      completionRate: Math.round(completionRate * 100) / 100,
      avgTimeAccuracy: Math.round(avgTimeAccuracy * 100) / 100,
      statusBreakdown,
      velocity: weeks,
      workload: req.user.workload
    };

    res.json({
      success: true,
      analytics
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get workload analytics
// @route   GET /api/analytics/workload
// @access  Private
exports.getWorkloadAnalytics = async (req, res) => {
  try {
    const { teamId } = req.query;
    let users;

    if (teamId) {
      const team = await Team.findById(teamId);
      if (!team) {
        return res.status(404).json({ message: 'Team not found' });
      }
      const userIds = team.members.map(m => m.user);
      users = await User.find({ _id: { $in: userIds } });
    } else {
      users = await User.find({});
    }

    const workloadData = await Promise.all(
      users.map(async (user) => {
        const tasks = await Task.find({
          assignedTo: user._id,
          status: { $ne: 'done' }
        });

        return {
          id: user._id,
          name: user.name,
          email: user.email,
          avatar: user.avatar,
          currentTasks: tasks.length,
          workload: user.workload.current,
          capacity: user.workload.capacity,
          utilization: user.workload.capacity > 0
            ? (user.workload.current / user.workload.capacity) * 100
            : 0
        };
      })
    );

    // Sort by utilization
    workloadData.sort((a, b) => b.utilization - a.utilization);

    res.json({
      success: true,
      workload: workloadData
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get individual member analytics
// @route   GET /api/analytics/member/:userId
// @access  Private (Admin or Manager only)
exports.getMemberAnalytics = async (req, res) => {
  try {
    const currentUser = req.user;
    const targetUserId = req.params.userId;

    // Check if current user is admin or manager
    const isAdmin = currentUser.role === 'admin';
    
    // Check if current user is a manager in any team that contains the target user
    let isManager = false;
    if (!isAdmin) {
      const teams = await Team.find({
        $or: [
          { owner: currentUser.id },
          { 'members.user': currentUser.id, 'members.role': 'manager' }
        ]
      }).populate('members.user', '_id');
      
      for (const team of teams) {
        const hasTargetUser = team.members.some(m => {
          const memberUserId = m.user._id ? m.user._id.toString() : m.user.toString();
          return memberUserId === targetUserId;
        });
        
        if (hasTargetUser) {
          const isCurrentUserManager = team.owner.toString() === currentUser.id ||
            team.members.some(m => {
              const memberUserId = m.user._id ? m.user._id.toString() : m.user.toString();
              return memberUserId === currentUser.id && m.role === 'manager';
            });
          
          if (isCurrentUserManager) {
            isManager = true;
            break;
          }
        }
      }
    }

    if (!isAdmin && !isManager) {
      return res.status(403).json({ message: 'Not authorized to view member analytics' });
    }

    // Get target user
    const targetUser = await User.findById(targetUserId);
    if (!targetUser) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Get all tasks for the target user
    const tasks = await Task.find({
      $or: [
        { assignedTo: targetUserId },
        { createdBy: targetUserId }
      ]
    });

    const assignedTasks = tasks.filter(t => {
      const assignedToId = t.assignedTo?._id ? t.assignedTo._id.toString() : t.assignedTo?.toString();
      return assignedToId === targetUserId;
    });
    
    const createdTasks = tasks.filter(t => {
      const createdById = t.createdBy?._id ? t.createdBy._id.toString() : t.createdBy?.toString();
      return createdById === targetUserId;
    });

    // Completion rate
    const completedTasks = assignedTasks.filter(t => t.status === 'done').length;
    const completionRate = assignedTasks.length > 0
      ? (completedTasks / assignedTasks.length) * 100
      : 0;

    // Time accuracy - calculates how close actual is to estimated (0-1 scale, where 1 = perfect match)
    const tasksWithTime = assignedTasks.filter(t => t.estimatedHours && t.actualHours && t.estimatedHours > 0);
    const avgTimeAccuracy = tasksWithTime.length > 0
      ? tasksWithTime.reduce((sum, t) => {
          // Use ratio of min to max to get accuracy (0-1 scale)
          // Perfect match = 1.0, larger differences = lower values
          const ratio = Math.min(t.actualHours, t.estimatedHours) / Math.max(t.actualHours, t.estimatedHours);
          return sum + ratio;
        }, 0) / tasksWithTime.length
      : 0;

    // Tasks by status
    const statusBreakdown = {
      todo: assignedTasks.filter(t => t.status === 'todo').length,
      'in-progress': assignedTasks.filter(t => t.status === 'in-progress').length,
      'in-review': assignedTasks.filter(t => t.status === 'in-review').length,
      done: completedTasks
    };

    // Velocity (tasks per week)
    const now = new Date();
    const weeks = [];
    for (let i = 3; i >= 0; i--) {
      const weekStart = new Date(now.getTime() - i * 7 * 24 * 60 * 60 * 1000);
      const weekEnd = new Date(weekStart.getTime() + 7 * 24 * 60 * 60 * 1000);
      const weekTasks = assignedTasks.filter(t =>
        t.status === 'done' &&
        t.updatedAt >= weekStart &&
        t.updatedAt < weekEnd
      );
      weeks.push({
        week: weekStart.toISOString().split('T')[0],
        completed: weekTasks.length
      });
    }

    // Performance by complexity
    const complexityPerformance = {};
    assignedTasks.filter(t => t.status === 'done' && t.actualHours && t.complexity).forEach(task => {
      if (!complexityPerformance[task.complexity]) {
        complexityPerformance[task.complexity] = {
          total: 0,
          count: 0,
          avgHours: 0
        };
      }
      complexityPerformance[task.complexity].total += task.actualHours;
      complexityPerformance[task.complexity].count += 1;
    });

    Object.keys(complexityPerformance).forEach(complexity => {
      const perf = complexityPerformance[complexity];
      perf.avgHours = perf.total / perf.count;
    });

    const analytics = {
      user: {
        id: targetUser._id,
        name: targetUser.name,
        email: targetUser.email,
        avatar: targetUser.avatar,
        role: targetUser.role
      },
      totalTasks: assignedTasks.length,
      createdTasks: createdTasks.length,
      completedTasks,
      completionRate: Math.round(completionRate * 100) / 100,
      avgTimeAccuracy: Math.round(avgTimeAccuracy * 100) / 100,
      statusBreakdown,
      velocity: weeks,
      workload: targetUser.workload,
      complexityPerformance
    };

    res.json({
      success: true,
      analytics
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get team members for analytics (for admins/managers)
// @route   GET /api/analytics/team-members
// @access  Private
exports.getTeamMembers = async (req, res) => {
  try {
    const currentUser = req.user;
    const isAdmin = currentUser.role === 'admin';

    let members = [];

    if (isAdmin) {
      // Admins can see all users
      const users = await User.find({})
        .select('name email avatar role')
        .populate('teams', 'name');
      members = users.map(user => ({
        id: user._id,
        name: user.name,
        email: user.email,
        avatar: user.avatar,
        role: user.role,
        teams: user.teams
      }));
    } else {
      // Managers can see members of teams they manage
      const teams = await Team.find({
        $or: [
          { owner: currentUser.id },
          { 'members.user': currentUser.id, 'members.role': 'manager' }
        ]
      })
        .populate('members.user', 'name email avatar role')
        .populate('owner', 'name email avatar role');

      const memberIds = new Set();
      
      teams.forEach(team => {
        // Add owner
        if (team.owner) {
          const ownerId = team.owner._id ? team.owner._id.toString() : team.owner.toString();
          if (ownerId !== currentUser.id) {
            memberIds.add(ownerId);
          }
        }
        
        // Add members
        team.members.forEach(member => {
          if (member.user) {
            const memberId = member.user._id ? member.user._id.toString() : member.user.toString();
            if (memberId !== currentUser.id) {
              memberIds.add(memberId);
            }
          }
        });
      });

      // Get all unique members
      const userIds = Array.from(memberIds);
      const users = await User.find({ _id: { $in: userIds } })
        .select('name email avatar role')
        .populate('teams', 'name');

      members = users.map(user => ({
        id: user._id,
        name: user.name,
        email: user.email,
        avatar: user.avatar,
        role: user.role,
        teams: user.teams
      }));
    }

    res.json({
      success: true,
      members
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

