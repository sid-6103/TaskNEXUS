const Project = require('../models/Project');
const Team = require('../models/Team');
const User = require('../models/User');
const Task = require('../models/Task');
const Notification = require('../models/Notification');
const aiService = require('../services/aiService');

// @desc    Get all projects
// @route   GET /api/projects
// @access  Private
exports.getProjects = async (req, res) => {
  try {
    const projects = await Project.find({
      $or: [
        { manager: req.user.id },
        { members: req.user.id }
      ]
    })
      .populate('team', 'name')
      .populate('manager', 'name email avatar')
      .populate('members', 'name email avatar')
      .populate('tasks', 'title status priority');

    res.json({
      success: true,
      projects
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get single project
// @route   GET /api/projects/:id
// @access  Private
exports.getProject = async (req, res) => {
  try {
    const project = await Project.findById(req.params.id)
      .populate('team', 'name description')
      .populate('manager', 'name email avatar')
      .populate('members', 'name email avatar')
      .populate({
        path: 'tasks',
        populate: {
          path: 'assignedTo createdBy',
          select: 'name email avatar'
        }
      });

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Check if user is member or manager
    // Handle both populated (object) and non-populated (ObjectId) cases
    const userId = req.user._id ? req.user._id.toString() : req.user.id;
    const managerId = project.manager._id ? project.manager._id.toString() : project.manager.toString();
    const isManager = managerId === userId;
    
    const isMember = isManager || project.members.some(m => {
      const memberId = m._id ? m._id.toString() : m.toString();
      return memberId === userId;
    });

    if (!isMember) {
      return res.status(403).json({ message: 'Not authorized to access this project' });
    }

    res.json({
      success: true,
      project
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create project
// @route   POST /api/projects
// @access  Private
exports.createProject = async (req, res) => {
  try {
    const { name, description, teamId, startDate, endDate, priority, tags } = req.body;

    const team = await Team.findById(teamId);
    if (!team) {
      return res.status(404).json({ message: 'Team not found' });
    }

    // Check if user is team member
    const isMember = team.owner.toString() === req.user.id ||
      team.members.some(m => m.user.toString() === req.user.id);

    if (!isMember) {
      return res.status(403).json({ message: 'Not authorized to create project in this team' });
    }

    const project = await Project.create({
      name,
      description,
      team: teamId,
      manager: req.user.id,
      members: [req.user.id],
      startDate,
      endDate,
      priority,
      tags
    });

    // Add project to team
    team.projects.push(project._id);
    await team.save();

    // Predict end date using AI
    if (project.settings.enableAI) {
      try {
        const predictedDate = await aiService.predictProjectEndDate(project);
        project.predictedEndDate = predictedDate;
        await project.save();
      } catch (error) {
        console.error('AI prediction error:', error);
      }
    }

    const populatedProject = await Project.findById(project._id)
      .populate('team', 'name')
      .populate('manager', 'name email avatar')
      .populate('members', 'name email avatar');

    res.status(201).json({
      success: true,
      project: populatedProject
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update project
// @route   PUT /api/projects/:id
// @access  Private
exports.updateProject = async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Check if user is manager
    if (project.manager.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to update this project' });
    }

    const updatedProject = await Project.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    )
      .populate('team', 'name')
      .populate('manager', 'name email avatar')
      .populate('members', 'name email avatar');

    // Update predicted end date if AI is enabled
    if (updatedProject.settings.enableAI && req.body.status !== 'completed') {
      try {
        const predictedDate = await aiService.predictProjectEndDate(updatedProject);
        updatedProject.predictedEndDate = predictedDate;
        await updatedProject.save();
      } catch (error) {
        console.error('AI prediction error:', error);
      }
    }

    // Emit socket event
    const io = require('../server').io;
    io.to(project._id.toString()).emit('project-updated', updatedProject);

    res.json({
      success: true,
      project: updatedProject
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete project
// @route   DELETE /api/projects/:id
// @access  Private
exports.deleteProject = async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Check if user is manager
    if (project.manager.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to delete this project' });
    }

    // Delete all tasks
    await Task.deleteMany({ project: project._id });

    // Remove project from team
    await Team.findByIdAndUpdate(project.team, {
      $pull: { projects: project._id }
    });

    await Project.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: 'Project deleted successfully'
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Add member to project
// @route   POST /api/projects/:id/members
// @access  Private
exports.addMember = async (req, res) => {
  try {
    const { userId } = req.body;
    const project = await Project.findById(req.params.id);

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Check if user is manager
    if (project.manager.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to add members' });
    }

    // Check if already a member
    if (project.members.includes(userId)) {
      return res.status(400).json({ message: 'User is already a member' });
    }

    project.members.push(userId);
    await project.save();

    // Create notification
    await Notification.create({
      user: userId,
      type: 'project-update',
      title: 'Project Invitation',
      message: `You have been added to project ${project.name}`,
      relatedEntity: {
        entityType: 'project',
        entityId: project._id
      }
    });

    const updatedProject = await Project.findById(project._id)
      .populate('team', 'name')
      .populate('manager', 'name email avatar')
      .populate('members', 'name email avatar');

    // Emit socket event
    const { io } = require('../server');
    io.to(userId.toString()).emit('notification', {
      type: 'project-update',
      title: 'Project Invitation',
      message: `You have been added to project ${project.name}`
    });

    res.json({
      success: true,
      project: updatedProject
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Remove member from project
// @route   DELETE /api/projects/:id/members/:userId
// @access  Private
exports.removeMember = async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Check if user is manager
    if (project.manager.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to remove members' });
    }

    // Can't remove manager
    if (project.manager.toString() === req.params.userId) {
      return res.status(400).json({ message: 'Cannot remove project manager' });
    }

    project.members = project.members.filter(
      m => m.toString() !== req.params.userId
    );
    await project.save();

    const updatedProject = await Project.findById(project._id)
      .populate('team', 'name')
      .populate('manager', 'name email avatar')
      .populate('members', 'name email avatar');

    res.json({
      success: true,
      project: updatedProject
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

