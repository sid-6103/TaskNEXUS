const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const {
  getProjectAnalytics,
  getTeamAnalytics,
  getUserAnalytics,
  getWorkloadAnalytics,
  getMemberAnalytics,
  getTeamMembers
} = require('../controllers/analyticsController');

router.use(protect);

router.get('/project/:projectId', getProjectAnalytics);
router.get('/team/:teamId', getTeamAnalytics);
router.get('/user', getUserAnalytics);
router.get('/workload', getWorkloadAnalytics);
router.get('/member/:userId', getMemberAnalytics);
router.get('/team-members', getTeamMembers);

module.exports = router;

