const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { predictTaskCompletion, suggestAssignment, predictProjectEndDate, getTaskAnalysis, chatAssistant } = require('../controllers/aiController');

router.use(protect);

router.post('/predict-task', predictTaskCompletion);
router.post('/suggest-assignment', suggestAssignment);
router.post('/predict-project', predictProjectEndDate);
router.get('/analyze-task/:taskId', getTaskAnalysis);
router.post('/chat', chatAssistant);

module.exports = router;

