const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const {
  getAllUsers,
  createUser,
  updateUser,
  deleteUser,
  getAllTeams,
  getAllProjects,
  archiveProject,
  getAdminAnalytics,
  rebalanceWorkload,
  getSystemConfig,
  updateSystemConfig,
  getAuditLogs,
  getAllNotifications
} = require('../controllers/adminController');

// All admin routes require authentication
router.use(protect);

// User Management
router.get('/users', getAllUsers);
router.post('/users', createUser);
router.put('/users/:userId', updateUser);
router.delete('/users/:userId', deleteUser);

// Team & Project Management
router.get('/teams', getAllTeams);
router.get('/projects', getAllProjects);
router.put('/projects/:projectId/archive', archiveProject);

// AI Analytics & Workload
router.get('/analytics', getAdminAnalytics);
router.post('/rebalance-workload', rebalanceWorkload);

// System Configuration
router.get('/config', getSystemConfig);
router.put('/config', updateSystemConfig);

// Notifications & Logs
router.get('/notifications', getAllNotifications);
router.get('/logs', getAuditLogs);

module.exports = router;




