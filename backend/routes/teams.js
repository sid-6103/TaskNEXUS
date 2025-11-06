const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { getTeams, getTeam, createTeam, updateTeam, deleteTeam, inviteMember, removeMember, updateMemberRole } = require('../controllers/teamController');

router.use(protect);

router.route('/')
  .get(getTeams)
  .post(createTeam);

router.route('/:id')
  .get(getTeam)
  .put(updateTeam)
  .delete(deleteTeam);

router.post('/:id/invite', inviteMember);
router.put('/:id/members/:userId', updateMemberRole);
router.delete('/:id/members/:userId', removeMember);

module.exports = router;

