const aiService = require('../services/aiService');
const Task = require('../models/Task');
const Project = require('../models/Project');

// @desc    Predict task completion
// @route   POST /api/ai/predict-task
// @access  Private
exports.predictTaskCompletion = async (req, res) => {
  try {
    const { taskId, userId } = req.body;

    const task = await Task.findById(taskId);
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    const predictedDate = await aiService.predictTaskCompletion(task, userId || task.assignedTo);

    res.json({
      success: true,
      predictedDate,
      task: {
        id: task._id,
        title: task.title,
        complexity: aiService.analyzeTaskComplexity(task.title, task.description),
        estimatedHours: aiService.calculateEstimatedHours(
          aiService.analyzeTaskComplexity(task.title, task.description),
          task.description
        )
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Suggest optimal assignment
// @route   POST /api/ai/suggest-assignment
// @access  Private
exports.suggestAssignment = async (req, res) => {
  try {
    const { taskId, projectId } = req.body;

    const task = await Task.findById(taskId);
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    const project = await Project.findById(projectId || task.project);
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    const suggestedUserId = await aiService.suggestOptimalAssignment(task, project.members);

    res.json({
      success: true,
      suggestedUserId,
      task: {
        id: task._id,
        title: task.title
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Predict project end date
// @route   POST /api/ai/predict-project
// @access  Private
exports.predictProjectEndDate = async (req, res) => {
  try {
    const { projectId } = req.body;

    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    const predictedDate = await aiService.predictProjectEndDate(project);

    res.json({
      success: true,
      predictedDate,
      project: {
        id: project._id,
        name: project.name,
        currentEndDate: project.endDate,
        progress: project.progress
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get comprehensive AI analysis for a task
// @route   GET /api/ai/analyze-task/:taskId
// @access  Private
exports.getTaskAnalysis = async (req, res) => {
  try {
    const { taskId } = req.params;

    const task = await Task.findById(taskId);
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    const analysis = await aiService.getTaskAnalysis(task, task.assignedTo || null);

    res.json({
      success: true,
      analysis: {
        complexity: analysis.complexity,
        estimatedHours: analysis.estimatedHours,
        userAnalysis: analysis.userAnalysis,
        projectTrends: analysis.projectTrends,
        task: {
          id: task._id,
          title: task.title,
          description: task.description,
          priority: task.priority
        }
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    AI Assistant Chat - Answer user questions
// @route   POST /api/ai/chat
// @access  Private
exports.chatAssistant = async (req, res) => {
  try {
    const { question } = req.body;

    if (!question || question.trim().length === 0) {
      return res.status(400).json({ message: 'Please provide a question' });
    }

    const result = await aiService.chatAssistant(question.trim(), req.user.id);

    res.json({
      success: !result.error,
      answer: result.answer,
      error: result.error
    });
  } catch (error) {
    console.error('Chat assistant controller error:', error);
    console.error('Error stack:', error.stack);
    
    const errorMessage = error.message || "I'm sorry, I encountered an error. Please try again.";
    
    res.status(500).json({ 
      success: false,
      message: errorMessage,
      answer: errorMessage,
      error: true
    });
  }
};

