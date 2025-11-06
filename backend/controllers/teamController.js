const Team = require('../models/Team');
const User = require('../models/User');
const Notification = require('../models/Notification');

// @desc    Get all teams
// @route   GET /api/teams
// @access  Private
exports.getTeams = async (req, res) => {
  try {
    const teams = await Team.find({
      $or: [
        { owner: req.user.id },
        { 'members.user': req.user.id }
      ]
    })
      .populate('owner', 'name email avatar')
      .populate('members.user', 'name email avatar')
      .populate('projects', 'name status progress');

    res.json({
      success: true,
      teams
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get single team
// @route   GET /api/teams/:id
// @access  Private
exports.getTeam = async (req, res) => {
  try {
    const team = await Team.findById(req.params.id)
      .populate('owner', 'name email avatar')
      .populate('members.user', 'name email avatar role')
      .populate('projects', 'name status progress startDate endDate');

    if (!team) {
      return res.status(404).json({ message: 'Team not found' });
    }

    // Check if user is member or owner
    const userId = req.user._id ? req.user._id.toString() : req.user.id;
    const ownerId = team.owner._id ? team.owner._id.toString() : team.owner.toString();
    const isOwner = ownerId === userId;
    
    const isMember = isOwner || team.members.some(m => {
      const memberUserId = m.user._id ? m.user._id.toString() : m.user.toString();
      return memberUserId === userId;
    });

    if (!isMember) {
      return res.status(403).json({ message: 'Not authorized to access this team' });
    }

    res.json({
      success: true,
      team
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create team
// @route   POST /api/teams
// @access  Private
exports.createTeam = async (req, res) => {
  try {
    const { name, description } = req.body;

    const team = await Team.create({
      name,
      description,
      owner: req.user.id,
      members: [{
        user: req.user.id,
        role: 'manager'
      }]
    });

    // Add team to user's teams
    await User.findByIdAndUpdate(req.user.id, {
      $push: { teams: team._id }
    });

    const populatedTeam = await Team.findById(team._id)
      .populate('owner', 'name email avatar')
      .populate('members.user', 'name email avatar');

    res.status(201).json({
      success: true,
      team: populatedTeam
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update team
// @route   PUT /api/teams/:id
// @access  Private
exports.updateTeam = async (req, res) => {
  try {
    const team = await Team.findById(req.params.id);

    if (!team) {
      return res.status(404).json({ message: 'Team not found' });
    }

    // Check if user is owner or manager
    const isOwner = team.owner.toString() === req.user.id;
    const isManager = team.members.some(
      m => m.user.toString() === req.user.id && m.role === 'manager'
    );

    if (!isOwner && !isManager) {
      return res.status(403).json({ message: 'Not authorized to update this team' });
    }

    const updatedTeam = await Team.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    ).populate('owner', 'name email avatar')
      .populate('members.user', 'name email avatar');

    res.json({
      success: true,
      team: updatedTeam
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete team
// @route   DELETE /api/teams/:id
// @access  Private
exports.deleteTeam = async (req, res) => {
  try {
    const team = await Team.findById(req.params.id);

    if (!team) {
      return res.status(404).json({ message: 'Team not found' });
    }

    // Check if user is owner
    if (team.owner.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to delete this team' });
    }

    await Team.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: 'Team deleted successfully'
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Invite member to team
// @route   POST /api/teams/:id/invite
// @access  Private
exports.inviteMember = async (req, res) => {
  try {
    const { email, role } = req.body;
    const team = await Team.findById(req.params.id);

    if (!team) {
      return res.status(404).json({ message: 'Team not found' });
    }

    // Check if user is owner or manager
    const isOwner = team.owner.toString() === req.user.id;
    const isManager = team.members.some(
      m => m.user.toString() === req.user.id && m.role === 'manager'
    );

    if (!isOwner && !isManager) {
      return res.status(403).json({ message: 'Not authorized to invite members' });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Check if already a member
    const isMember = team.members.some(m => m.user.toString() === user._id.toString());
    if (isMember) {
      return res.status(400).json({ message: 'User is already a member' });
    }

    // Add member
    team.members.push({
      user: user._id,
      role: role || 'member'
    });
    await team.save();

    // Add team to user's teams
    await User.findByIdAndUpdate(user._id, {
      $push: { teams: team._id }
    });

    // Create notification
    await Notification.create({
      user: user._id,
      type: 'team-invite',
      title: 'Team Invitation',
      message: `You have been invited to join ${team.name}`,
      relatedEntity: {
        entityType: 'team',
        entityId: team._id
      }
    });

    const updatedTeam = await Team.findById(team._id)
      .populate('owner', 'name email avatar')
      .populate('members.user', 'name email avatar');

    // Emit socket event
    const io = require('../server').io;
    io.to(user._id.toString()).emit('notification', {
      type: 'team-invite',
      title: 'Team Invitation',
      message: `You have been invited to join ${team.name}`
    });

    res.json({
      success: true,
      team: updatedTeam
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update member role
// @route   PUT /api/teams/:id/members/:userId
// @access  Private
exports.updateMemberRole = async (req, res) => {
  try {
    const { role } = req.body;
    const team = await Team.findById(req.params.id);

    if (!team) {
      return res.status(404).json({ message: 'Team not found' });
    }

    // Check if user is owner
    const userId = req.user._id ? req.user._id.toString() : req.user.id;
    const ownerId = team.owner._id ? team.owner._id.toString() : team.owner.toString();
    
    if (ownerId !== userId) {
      return res.status(403).json({ message: 'Not authorized to update member roles' });
    }

    // Find and update member role
    const member = team.members.find(
      m => {
        const memberUserId = m.user._id ? m.user._id.toString() : m.user.toString();
        return memberUserId === req.params.userId;
      }
    );

    if (!member) {
      return res.status(404).json({ message: 'Member not found in team' });
    }

    member.role = role || 'member';
    await team.save();

    const updatedTeam = await Team.findById(team._id)
      .populate('owner', 'name email avatar')
      .populate('members.user', 'name email avatar');

    res.json({
      success: true,
      team: updatedTeam
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Remove member from team
// @route   DELETE /api/teams/:id/members/:userId
// @access  Private
exports.removeMember = async (req, res) => {
  try {
    const team = await Team.findById(req.params.id);

    if (!team) {
      return res.status(404).json({ message: 'Team not found' });
    }

    // Check if user is owner
    const userId = req.user._id ? req.user._id.toString() : req.user.id;
    const ownerId = team.owner._id ? team.owner._id.toString() : team.owner.toString();
    
    if (ownerId !== userId) {
      return res.status(403).json({ message: 'Not authorized to remove members' });
    }

    // Remove member
    team.members = team.members.filter(m => {
      const memberUserId = m.user._id ? m.user._id.toString() : m.user.toString();
      return memberUserId !== req.params.userId;
    });
    await team.save();

    // Remove team from user's teams
    await User.findByIdAndUpdate(req.params.userId, {
      $pull: { teams: team._id }
    });

    const updatedTeam = await Team.findById(team._id)
      .populate('owner', 'name email avatar')
      .populate('members.user', 'name email avatar');

    res.json({
      success: true,
      team: updatedTeam
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

