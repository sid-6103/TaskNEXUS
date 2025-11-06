const Task = require('../models/Task');
const Project = require('../models/Project');
const User = require('../models/User');
const Notification = require('../models/Notification');
const aiService = require('../services/aiService');

// @desc    Get all tasks
// @route   GET /api/tasks
// @access  Private
exports.getTasks = async (req, res) => {
  try {
    const { projectId, status, assignedTo } = req.query;
    const query = {};

    if (projectId) query.project = projectId;
    if (status) query.status = status;
    if (assignedTo) query.assignedTo = assignedTo;

    // Get tasks user is involved in
    if (!projectId && !assignedTo) {
      query.$or = [
        { assignedTo: req.user.id },
        { createdBy: req.user.id }
      ];
    }

    const tasks = await Task.find(query)
      .populate('project', 'name status')
      .populate('team', 'name owner')
      .populate('team.owner', 'name email avatar')
      .populate('assignedTo', 'name email avatar')
      .populate('createdBy', 'name email avatar')
      .populate('comments.user', 'name email avatar')
      .populate('completionProof.submittedBy', 'name email avatar')
      .populate('completionProof.reviewedBy', 'name email avatar')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      tasks
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get single task
// @route   GET /api/tasks/:id
// @access  Private
exports.getTask = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id)
      .populate('project', 'name status progress')
      .populate('team', 'name owner')
      .populate('team.owner', 'name email avatar')
      .populate('assignedTo', 'name email avatar')
      .populate('createdBy', 'name email avatar')
      .populate('comments.user', 'name email avatar')
      .populate('comments.mentions', 'name email avatar')
      .populate('activity.user', 'name email avatar')
      .populate('completionProof.submittedBy', 'name email avatar')
      .populate('completionProof.reviewedBy', 'name email avatar');

    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    // Check if user has access to the project
    const project = await Project.findById(task.project);
    const hasAccess = project.manager.toString() === req.user.id ||
      project.members.some(m => m.toString() === req.user.id);

    if (!hasAccess) {
      return res.status(403).json({ message: 'Not authorized to view this task' });
    }

    res.json({
      success: true,
      task
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create task
// @route   POST /api/tasks
// @access  Private
exports.createTask = async (req, res) => {
  try {
    const { title, description, projectId, priority, dueDate, tags, assignedTo } = req.body;

    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Check if user has access
    const hasAccess = project.manager.toString() === req.user.id ||
      project.members.some(m => m.toString() === req.user.id);

    if (!hasAccess) {
      return res.status(403).json({ message: 'Not authorized to create tasks in this project' });
    }

    // Analyze complexity
    const complexity = aiService.analyzeTaskComplexity(title, description);
    const estimatedHours = aiService.calculateEstimatedHours(complexity, description);

    const task = await Task.create({
      title,
      description,
      project: projectId,
      team: project.team,
      assignedTo,
      createdBy: req.user.id,
      priority: priority || 'medium',
      dueDate,
      tags,
      complexity,
      estimatedHours
    });

    // Predict completion date
    if (assignedTo && project.settings.enableAI) {
      try {
        const predictedDate = await aiService.predictTaskCompletion(task, assignedTo);
        task.predictedCompletionDate = predictedDate;
        await task.save();
      } catch (error) {
        console.error('AI prediction error:', error);
      }
    }

    // Get AI suggestions for assignment if not assigned
    if (!assignedTo && project.settings.enableAI) {
      try {
        const suggestedAssignee = await aiService.suggestOptimalAssignment(task, project.members);
        task.aiSuggestions = {
          recommendedAssignee: suggestedAssignee,
          predictedCompletionDate: await aiService.predictTaskCompletion(task, suggestedAssignee),
          workloadImpact: 10
        };
        await task.save();
      } catch (error) {
        console.error('AI suggestion error:', error);
      }
    }

    // Add task to project
    project.tasks.push(task._id);
    await project.save();

    // Update user workload if task is assigned
    if (assignedTo) {
      const assignedUser = await User.findById(assignedTo);
      if (assignedUser) {
        assignedUser.workload.current = Math.min(
          assignedUser.workload.capacity,
          assignedUser.workload.current + estimatedHours
        );
        await assignedUser.save();
      }
    }

    // Create notification if assigned
    if (assignedTo && assignedTo.toString() !== req.user.id.toString()) {
      await Notification.create({
        user: assignedTo,
        type: 'task-assigned',
        title: 'New Task Assignment',
        message: `You have been assigned to task: ${title}`,
        relatedEntity: {
          entityType: 'task',
          entityId: task._id
        }
      });

      // Emit socket event
      const { io } = require('../server');
      io.to(assignedTo.toString()).emit('notification', {
        type: 'task-assigned',
        title: 'New Task Assignment',
        message: `You have been assigned to task: ${title}`
      });
    }

    const populatedTask = await Task.findById(task._id)
      .populate('project', 'name status')
      .populate('assignedTo', 'name email avatar')
      .populate('createdBy', 'name email avatar');

    // Emit socket event
    const io = require('../server').io;
    io.to(project._id.toString()).emit('task-created', populatedTask);

    res.status(201).json({
      success: true,
      task: populatedTask
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update task
// @route   PUT /api/tasks/:id
// @access  Private
exports.updateTask = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);

    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    const project = await Project.findById(task.project);
    const hasAccess = project.manager.toString() === req.user.id ||
      project.members.some(m => m.toString() === req.user.id) ||
      task.assignedTo?.toString() === req.user.id;

    if (!hasAccess) {
      return res.status(403).json({ message: 'Not authorized to update this task' });
    }

    // Update task
    const updatedTask = await Task.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    )
      .populate('project', 'name status')
      .populate('assignedTo', 'name email avatar')
      .populate('createdBy', 'name email avatar');

    // Log activity
    await updatedTask.addActivity(req.user.id, 'updated', 'Task details updated');

    // Create notification if status changed
    if (req.body.status && req.body.status !== task.status) {
      const notificationTypes = {
        'in-progress': 'task-updated',
        'done': 'task-completed'
      };

      const notificationType = notificationTypes[req.body.status] || 'task-updated';

      if (updatedTask.assignedTo && updatedTask.assignedTo.toString() !== req.user.id.toString()) {
        await Notification.create({
          user: updatedTask.assignedTo,
          type: notificationType,
          title: 'Task Updated',
          message: `Task "${updatedTask.title}" status changed to ${req.body.status}`,
          relatedEntity: {
            entityType: 'task',
            entityId: updatedTask._id
          }
        });

        const io = require('../server').io;
        io.to(updatedTask.assignedTo.toString()).emit('notification', {
          type: notificationType,
          title: 'Task Updated',
          message: `Task "${updatedTask.title}" status changed to ${req.body.status}`
        });
      }
    }

    // Emit socket event
    const io = require('../server').io;
    io.to(project._id.toString()).emit('task-updated', updatedTask);

    res.json({
      success: true,
      task: updatedTask
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update task status (for Kanban drag-and-drop)
// @route   PUT /api/tasks/:id/status
// @access  Private
exports.updateTaskStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const task = await Task.findById(req.params.id);

    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    const project = await Project.findById(task.project);
    const hasAccess = project.manager.toString() === req.user.id ||
      project.members.some(m => m.toString() === req.user.id) ||
      task.assignedTo?.toString() === req.user.id;

    if (!hasAccess) {
      return res.status(403).json({ message: 'Not authorized to update this task' });
    }

    task.status = status;
    
    // Update actual hours if completed
    if (status === 'done' && !task.actualHours && task.estimatedHours) {
      task.actualHours = task.estimatedHours;
    }

    await task.save();

    // Save to user's task history for AI analysis when task is completed
    if (status === 'done' && task.assignedTo) {
      const user = await User.findById(task.assignedTo);
      if (user) {
        // Analyze complexity if not set
        const complexity = task.complexity || aiService.analyzeTaskComplexity(
          task.title,
          task.description
        );

        // Add to task history
        user.taskHistory.push({
          taskId: task._id,
          completedAt: new Date(),
          estimatedTime: task.estimatedHours || 0,
          actualTime: task.actualHours || 0,
          complexity: complexity
        });

        // Update user workload (reduce by estimated hours)
        if (task.estimatedHours) {
          user.workload.current = Math.max(0, user.workload.current - task.estimatedHours);
        }

        await user.save();
      }
    }
    await task.addActivity(req.user.id, 'status-changed', `Status changed to ${status}`);

    // Create notification
    if (task.assignedTo && task.assignedTo.toString() !== req.user.id.toString()) {
      await Notification.create({
        user: task.assignedTo,
        type: status === 'done' ? 'task-completed' : 'task-updated',
        title: 'Task Status Updated',
        message: `Task "${task.title}" status changed to ${status}`,
        relatedEntity: {
          entityType: 'task',
          entityId: task._id
        }
      });

      const io = require('../server').io;
      io.to(task.assignedTo.toString()).emit('notification', {
        type: status === 'done' ? 'task-completed' : 'task-updated',
        title: 'Task Status Updated',
        message: `Task "${task.title}" status changed to ${status}`
      });
    }

    const updatedTask = await Task.findById(task._id)
      .populate('project', 'name status')
      .populate('assignedTo', 'name email avatar')
      .populate('createdBy', 'name email avatar');

    // Emit socket event
    const io = require('../server').io;
    io.to(project._id.toString()).emit('task-status-updated', updatedTask);

    res.json({
      success: true,
      task: updatedTask
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete task
// @route   DELETE /api/tasks/:id
// @access  Private
exports.deleteTask = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);

    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    const project = await Project.findById(task.project);
    
    // Only manager or creator can delete
    if (project.manager.toString() !== req.user.id && 
        task.createdBy.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to delete this task' });
    }

    // Remove task from project
    project.tasks = project.tasks.filter(t => t.toString() !== task._id.toString());
    await project.save();

    await Task.findByIdAndDelete(req.params.id);

    // Emit socket event
    const io = require('../server').io;
    io.to(project._id.toString()).emit('task-deleted', { taskId: task._id });

    res.json({
      success: true,
      message: 'Task deleted successfully'
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Add comment to task
// @route   POST /api/tasks/:id/comments
// @access  Private
exports.addComment = async (req, res) => {
  try {
    const { text } = req.body;
    const task = await Task.findById(req.params.id);

    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    // Extract mentions from text (@username)
    const mentionRegex = /@(\w+)/g;
    const mentions = [];
    const matches = text.match(mentionRegex);

    if (matches) {
      for (const match of matches) {
        const username = match.substring(1);
        const user = await User.findOne({ name: { $regex: new RegExp(username, 'i') } });
        if (user) mentions.push(user._id);
      }
    }

    task.comments.push({
      user: req.user.id,
      text,
      mentions
    });

    await task.save();
    await task.addActivity(req.user.id, 'commented', 'Added a comment');

    // Create notifications for mentions
    for (const mentionId of mentions) {
      await Notification.create({
        user: mentionId,
        type: 'mention',
        title: 'You were mentioned',
        message: `${req.user.name} mentioned you in a comment on task "${task.title}"`,
        relatedEntity: {
          entityType: 'task',
          entityId: task._id
        }
      });

      const io = require('../server').io;
      io.to(mentionId.toString()).emit('notification', {
        type: 'mention',
        title: 'You were mentioned',
        message: `${req.user.name} mentioned you in a comment on task "${task.title}"`
      });
    }

    const updatedTask = await Task.findById(task._id)
      .populate('comments.user', 'name email avatar')
      .populate('comments.mentions', 'name email avatar');

    // Emit socket event
    const io = require('../server').io;
    const project = await Project.findById(task.project);
    io.to(project._id.toString()).emit('task-comment-added', updatedTask);

    res.json({
      success: true,
      task: updatedTask
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Assign task
// @route   PUT /api/tasks/:id/assign
// @access  Private
exports.assignTask = async (req, res) => {
  try {
    const { userId } = req.body;
    const task = await Task.findById(req.params.id);

    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    const project = await Project.findById(task.project);
    const hasAccess = project.manager.toString() === req.user.id ||
      project.members.some(m => m.toString() === req.user.id);

    if (!hasAccess) {
      return res.status(403).json({ message: 'Not authorized to assign this task' });
    }

    const oldAssignee = task.assignedTo;
    task.assignedTo = userId;

    // Predict completion date if AI is enabled
    if (userId && project.settings.enableAI) {
      try {
        const predictedDate = await aiService.predictTaskCompletion(task, userId);
        task.predictedCompletionDate = predictedDate;
      } catch (error) {
        console.error('AI prediction error:', error);
      }
    }

    await task.save();
    await task.addActivity(req.user.id, 'assigned', `Task assigned to user`);

    // Create notification for new assignee
    if (userId && userId.toString() !== req.user.id.toString()) {
      await Notification.create({
        user: userId,
        type: 'task-assigned',
        title: 'Task Assigned',
        message: `You have been assigned to task "${task.title}"`,
        relatedEntity: {
          entityType: 'task',
          entityId: task._id
        }
      });

      const io = require('../server').io;
      io.to(userId.toString()).emit('notification', {
        type: 'task-assigned',
        title: 'Task Assigned',
        message: `You have been assigned to task "${task.title}"`
      });
    }

    const updatedTask = await Task.findById(task._id)
      .populate('assignedTo', 'name email avatar')
      .populate('createdBy', 'name email avatar');

    // Emit socket event
    const io = require('../server').io;
    io.to(project._id.toString()).emit('task-assigned', updatedTask);

    res.json({
      success: true,
      task: updatedTask
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Submit task completion with proof
// @route   POST /api/tasks/:id/complete
// @access  Private
exports.submitTaskCompletion = async (req, res) => {
  try {
    console.log('Submit completion endpoint called:', {
      taskId: req.params.id,
      userId: req.user?.id,
      bodyKeys: Object.keys(req.body || {}),
      filesCount: req.body?.files?.length || 0,
      hasNotes: !!req.body?.notes
    });

    if (!req.params.id) {
      return res.status(400).json({ message: 'Task ID is required' });
    }

    const task = await Task.findById(req.params.id)
      .populate('team', 'owner')
      .populate('assignedTo', 'name email');

    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    console.log('Submit completion request:', {
      taskId: task._id,
      taskStatus: task.status,
      assignedTo: task.assignedTo?._id?.toString() || task.assignedTo?.toString(),
      userId: req.user.id,
      filesCount: req.body.files?.length || 0
    });

    // Check if user is assigned to this task
    const assignedToId = task.assignedTo?._id?.toString() || task.assignedTo?.toString();
    if (assignedToId !== req.user.id.toString()) {
      return res.status(403).json({ 
        message: 'Only the assigned user can submit task completion',
        details: `Task is assigned to ${assignedToId}, but you are ${req.user.id}`
      });
    }

    // Check if task is in in-progress status
    if (task.status !== 'in-progress') {
      return res.status(400).json({ 
        message: `Task must be in in-progress status to submit completion. Current status: ${task.status}` 
      });
    }

    // Check if files are provided
    const { files, notes } = req.body;
    if (!files || files.length === 0) {
      return res.status(400).json({ message: 'At least one file is required as proof of completion' });
    }

    // Update task with completion proof
    task.completionProof = {
      files: files || [],
      notes: notes || '',
      submittedAt: new Date(),
      submittedBy: req.user.id
    };

    // Change status to in-review
    task.status = 'in-review';

    // Add activity log
    await task.addActivity(
      req.user.id,
      'Task completion submitted',
      `Submitted completion proof with ${files?.length || 0} file(s)`
    );

    await task.save();

    // Get team owner
    try {
      const Team = require('../models/Team');
      const teamId = task.team?._id || task.team;
      
      if (teamId) {
        const team = await Team.findById(teamId)
          .populate('owner', 'name email');

        if (team && team.owner) {
          // Create notification for team owner
          await Notification.create({
            user: team.owner._id,
            type: 'task-completed',
            title: 'Task Completion Submitted',
            message: `${req.user.name} has submitted completion proof for task: ${task.title}`,
            relatedEntity: {
              entityType: 'task',
              entityId: task._id
            }
          });

          // Emit socket notification if available
          try {
            const io = require('../server').io;
            if (io) {
              io.to(team.owner._id.toString()).emit('notification', {
                type: 'task-completed',
                title: 'Task Completion Submitted',
                message: `${req.user.name} has submitted completion proof for task: ${task.title}`,
                taskId: task._id
              });
            }
          } catch (ioError) {
            console.error('Socket.io error (non-critical):', ioError);
            // Don't fail the request if socket.io is not available
          }
        } else {
          console.warn('Team or team owner not found for task:', task._id);
        }
      } else {
        console.warn('Task has no team assigned:', task._id);
      }
    } catch (teamError) {
      console.error('Error creating notification for team owner (non-critical):', teamError);
      // Don't fail the request if notification creation fails
    }

    const updatedTask = await Task.findById(task._id)
      .populate('project', 'name status')
      .populate('team', 'name')
      .populate('assignedTo', 'name email avatar')
      .populate('createdBy', 'name email avatar')
      .populate('completionProof.submittedBy', 'name email avatar')
      .populate('completionProof.reviewedBy', 'name email avatar');

    res.json({
      success: true,
      message: 'Task completion submitted successfully. Team owner has been notified.',
      task: updatedTask
    });
  } catch (error) {
    console.error('Submit task completion error:', error);
    console.error('Error stack:', error.stack);
    
    // Provide more detailed error message
    let errorMessage = 'Failed to submit task completion';
    if (error.message) {
      errorMessage = error.message;
    } else if (error.name === 'ValidationError') {
      errorMessage = 'Validation error: ' + Object.values(error.errors).map(e => e.message).join(', ');
    } else if (error.name === 'CastError') {
      errorMessage = 'Invalid data format';
    }
    
    res.status(500).json({ 
      success: false,
      message: errorMessage,
      error: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
};

// @desc    Request changes for task in review
// @route   POST /api/tasks/:id/request-changes
// @access  Private
exports.requestTaskChanges = async (req, res) => {
  try {
    const { remarks } = req.body;
    const task = await Task.findById(req.params.id)
      .populate('team', 'owner')
      .populate('assignedTo', 'name email');

    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    // Get team owner
    const Team = require('../models/Team');
    const team = await Team.findById(task.team)
      .populate('owner', 'name email');

    if (!team || !team.owner) {
      return res.status(404).json({ message: 'Team or team owner not found' });
    }

    // Check if user is team owner
    if (team.owner._id.toString() !== req.user.id.toString()) {
      return res.status(403).json({ message: 'Only the team owner can request changes' });
    }

    // Check if task is in review status
    if (task.status !== 'in-review') {
      return res.status(400).json({ message: 'Task must be in review status to request changes' });
    }

    if (!remarks || !remarks.trim()) {
      return res.status(400).json({ message: 'Remarks are required' });
    }

    // Update completion proof with review remarks
    task.completionProof = {
      ...task.completionProof,
      reviewRemarks: remarks.trim(),
      reviewedBy: req.user.id,
      reviewedAt: new Date()
    };

    // Move task back to in-progress
    task.status = 'in-progress';

    // Add activity log
    await task.addActivity(
      req.user.id,
      'Changes requested',
      `Requested changes: ${remarks.trim()}`
    );

    await task.save();

    // Create notification for assigned user
    if (task.assignedTo) {
      await Notification.create({
        user: task.assignedTo._id,
        type: 'task-updated',
        title: 'Changes Requested',
        message: `Team owner has requested changes for task: ${task.title}`,
        relatedEntity: {
          entityType: 'task',
          entityId: task._id
        }
      });

      // Emit socket notification
      const io = require('../server').io;
      if (io) {
        io.to(task.assignedTo._id.toString()).emit('notification', {
          type: 'task-updated',
          title: 'Changes Requested',
          message: `Team owner has requested changes for task: ${task.title}`,
          taskId: task._id
        });
      }
    }

    const updatedTask = await Task.findById(task._id)
      .populate('project', 'name status')
      .populate('team', 'name')
      .populate('assignedTo', 'name email avatar')
      .populate('createdBy', 'name email avatar')
      .populate('completionProof.submittedBy', 'name email avatar')
      .populate('completionProof.reviewedBy', 'name email avatar');

    res.json({
      success: true,
      message: 'Changes requested successfully. Task moved back to in-progress.',
      task: updatedTask
    });
  } catch (error) {
    console.error('Request task changes error:', error);
    res.status(500).json({ message: error.message || 'Failed to request changes' });
  }
};

