const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const {
  getTasks,
  getTask,
  createTask,
  updateTask,
  deleteTask,
  updateTaskStatus,
  addComment,
  assignTask,
  submitTaskCompletion,
  requestTaskChanges
} = require('../controllers/taskController');

router.use(protect);

router.route('/')
  .get(getTasks)
  .post(createTask);

router.route('/:id')
  .get(getTask)
  .put(updateTask)
  .delete(deleteTask);

router.put('/:id/status', updateTaskStatus);
router.post('/:id/comments', addComment);
router.put('/:id/assign', assignTask);
router.post('/:id/complete', submitTaskCompletion);
router.post('/:id/request-changes', requestTaskChanges);

module.exports = router;

