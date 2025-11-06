const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { getUsers, getUser, updateUser, getUserStats } = require('../controllers/userController');

router.use(protect);

router.get('/', getUsers);
router.get('/me', getUser);
router.get('/stats', getUserStats);
router.put('/me', updateUser);

module.exports = router;

