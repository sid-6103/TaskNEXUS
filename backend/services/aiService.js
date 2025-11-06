const OpenAI = require('openai');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const Task = require('../models/Task');
const User = require('../models/User');
const Project = require('../models/Project');

// Lazy initialization of OpenAI client (only when needed and API key is available)
let openai = null;
const getOpenAIClient = () => {
  if (!openai) {
    const apiKey = process.env.OPENROUTER_API_KEY || process.env.OPENAI_API_KEY;
    if (apiKey) {
      openai = new OpenAI({
        apiKey: apiKey,
        baseURL: 'https://openrouter.ai/api/v1',
        defaultHeaders: {
          'HTTP-Referer': process.env.APP_URL || 'http://localhost:5000',
          'X-Title': 'Task Nexus'
        }
      });
    }
  }
  return openai;
};

// Gemini model to use
const GEMINI_MODEL = 'google/gemini-pro';

// Initialize Google Generative AI client
let geminiClient = null;
const getGeminiClient = () => {
  if (!geminiClient) {
    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY;
    if (apiKey) {
      console.log('[AI Assistant] Initializing Gemini client with API key');
      console.log('[AI Assistant] API key length:', apiKey.length);
      try {
        geminiClient = new GoogleGenerativeAI(apiKey);
        console.log('[AI Assistant] Gemini client initialized successfully');
      } catch (initError) {
        console.error('[AI Assistant] Failed to initialize Gemini client:', initError);
        throw initError;
      }
    } else {
      console.warn('[AI Assistant] No GEMINI_API_KEY found in environment variables');
    }
  }
  return geminiClient;
};

// Analyze task complexity from title and description
const analyzeTaskComplexity = (title, description) => {
  const complexityKeywords = {
    high: ['complex', 'difficult', 'challenging', 'critical', 'urgent', 'refactor', 'migration'],
    medium: ['implement', 'create', 'add', 'update', 'modify', 'fix'],
    low: ['simple', 'basic', 'quick', 'small', 'minor', 'update text']
  };

  const text = `${title} ${description}`.toLowerCase();
  let score = 0;

  complexityKeywords.high.forEach(keyword => {
    if (text.includes(keyword)) score += 3;
  });

  complexityKeywords.medium.forEach(keyword => {
    if (text.includes(keyword)) score += 2;
  });

  complexityKeywords.low.forEach(keyword => {
    if (text.includes(keyword)) score += 1;
  });

  if (score >= 6) return 'high';
  if (score >= 3) return 'medium';
  return 'low';
};

// Calculate estimated hours based on complexity
const calculateEstimatedHours = (complexity, description) => {
  const baseHours = {
    low: 2,
    medium: 8,
    high: 16
  };

  const descriptionLength = description.length;
  const lengthMultiplier = Math.min(descriptionLength / 500, 2); // Max 2x multiplier

  return Math.round(baseHours[complexity] * (1 + lengthMultiplier));
};

// Get comprehensive historical data for a user
const getUserHistoricalData = async (userId) => {
  const user = await User.findById(userId);
  if (!user || !user.taskHistory || user.taskHistory.length === 0) {
    return null;
  }

  const history = user.taskHistory;
  const completedTasks = await Task.find({
    assignedTo: userId,
    status: 'done'
  }).limit(20);

  // Calculate averages by complexity
  const byComplexity = { low: [], medium: [], high: [] };
  history.forEach(t => {
    if (t.complexity && t.actualTime) {
      byComplexity[t.complexity].push(t.actualTime);
    }
  });

  const avgByComplexity = {};
  Object.keys(byComplexity).forEach(comp => {
    if (byComplexity[comp].length > 0) {
      avgByComplexity[comp] = byComplexity[comp].reduce((a, b) => a + b, 0) / byComplexity[comp].length;
    }
  });

  // Calculate completion accuracy (actual vs estimated)
  const accuracyData = history.filter(t => t.estimatedTime && t.actualTime);
  const avgAccuracy = accuracyData.length > 0
    ? accuracyData.reduce((sum, t) => sum + (t.actualTime / t.estimatedTime), 0) / accuracyData.length
    : 1;

  // Recent performance trend (last 5 tasks)
  const recentTasks = completedTasks.slice(0, 5);
  const recentAvg = recentTasks.length > 0
    ? recentTasks.reduce((sum, t) => sum + (t.actualHours || 0), 0) / recentTasks.length
    : null;

  return {
    totalTasks: history.length,
    avgCompletionTime: history.reduce((sum, t) => sum + (t.actualTime || 0), 0) / history.length,
    avgByComplexity,
    accuracyRatio: avgAccuracy,
    recentAvg,
    currentWorkload: user.workload.current,
    capacity: user.workload.capacity,
    workloadPercentage: (user.workload.current / user.workload.capacity) * 100
  };
};

// Get project workload trends
const getProjectWorkloadTrends = async (projectId) => {
  const tasks = await Task.find({ project: projectId });
  const completedTasks = tasks.filter(t => t.status === 'done');
  const activeTasks = tasks.filter(t => t.status !== 'done');

  // Calculate average completion time for the project
  const avgCompletionTime = completedTasks.length > 0
    ? completedTasks.reduce((sum, t) => sum + (t.actualHours || 0), 0) / completedTasks.length
    : 0;

  // Calculate workload distribution
  const workloadByMember = {};
  activeTasks.forEach(task => {
    if (task.assignedTo) {
      const memberId = task.assignedTo.toString();
      if (!workloadByMember[memberId]) {
        workloadByMember[memberId] = { tasks: 0, totalHours: 0 };
      }
      workloadByMember[memberId].tasks++;
      workloadByMember[memberId].totalHours += (task.estimatedHours || 0);
    }
  });

  // Calculate completion rate trend (tasks completed per week)
  const now = new Date();
  const weeks = [];
  for (let i = 3; i >= 0; i--) {
    const weekStart = new Date(now);
    weekStart.setDate(weekStart.getDate() - (i + 1) * 7);
    const weekEnd = new Date(now);
    weekEnd.setDate(weekEnd.getDate() - i * 7);
    
    const weekTasks = completedTasks.filter(t => {
      const completed = t.updatedAt || t.createdAt;
      return completed >= weekStart && completed < weekEnd;
    });
    weeks.push(weekTasks.length);
  }

  return {
    totalTasks: tasks.length,
    completedCount: completedTasks.length,
    activeCount: activeTasks.length,
    avgCompletionTime,
    workloadByMember,
    completionTrend: weeks,
    completionRate: completedTasks.length > 0 ? (completedTasks.length / tasks.length) * 100 : 0
  };
};

// Predict task completion date using AI with enhanced analysis
exports.predictTaskCompletion = async (task, assignedUserId = null) => {
  try {
    if (!process.env.OPENROUTER_API_KEY && !process.env.OPENAI_API_KEY) {
      // Fallback to heuristic-based prediction
      return predictTaskCompletionHeuristic(task, assignedUserId);
    }

    const complexity = analyzeTaskComplexity(task.title, task.description);
    const estimatedHours = calculateEstimatedHours(complexity, task.description);

    // Gather comprehensive historical data
    let userContext = '';
    let projectContext = '';
    
    if (assignedUserId) {
      const userData = await getUserHistoricalData(assignedUserId);
      if (userData) {
        userContext = `ASSIGNED MEMBER HISTORICAL DATA:
- Total completed tasks: ${userData.totalTasks}
- Average completion time: ${userData.avgCompletionTime.toFixed(1)} hours
- Completion accuracy ratio: ${userData.accuracyRatio.toFixed(2)} (actual vs estimated)
- Current workload: ${userData.workloadPercentage.toFixed(1)}% of capacity
- Average time by complexity: ${JSON.stringify(userData.avgByComplexity)}
${userData.recentAvg ? `- Recent average (last 5 tasks): ${userData.recentAvg.toFixed(1)} hours` : ''}

This member has ${userData.workloadPercentage.toFixed(1)}% current workload, which may affect completion time.`;
      } else {
        userContext = 'No historical data available for this member.';
      }
    }

    // Get project workload trends
    if (task.project) {
      const projectData = await getProjectWorkloadTrends(task.project._id || task.project);
      projectContext = `PROJECT WORKLOAD TRENDS:
- Project completion rate: ${projectData.completionRate.toFixed(1)}%
- Average task completion time: ${projectData.avgCompletionTime.toFixed(1)} hours
- Completion trend (last 4 weeks): ${projectData.completionTrend.join(', ')} tasks per week
- Active tasks in project: ${projectData.activeCount}
- Workload distribution: ${Object.keys(projectData.workloadByMember).length} members have active tasks`;
    }

    const prompt = `You are an AI project management assistant. Analyze the following task and predict when it will be completed.

TASK INFORMATION:
Title: ${task.title}
Description: ${task.description}
Complexity: ${complexity} (calculated from keywords)
Estimated Hours: ${estimatedHours} hours
Priority: ${task.priority || 'medium'}
Current Date: ${new Date().toISOString().split('T')[0]}
${task.dueDate ? `Due Date: ${task.dueDate.toISOString().split('T')[0]}` : 'No due date set'}

${userContext}

${projectContext}

Based on this comprehensive analysis, predict the most probable completion date. Consider:
1. Task complexity and estimated hours
2. Assigned member's historical performance and current workload
3. Project completion trends and workload distribution
4. Task priority level

Respond with ONLY the date in ISO format (YYYY-MM-DD), no additional text.`;

    const client = getOpenAIClient();
    if (!client) {
      // Fallback to heuristic if no API key
      return predictTaskCompletionHeuristic(task, assignedUserId);
    }
    
    const response = await client.chat.completions.create({
      model: GEMINI_MODEL,
      messages: [
        {
          role: 'system',
          content: 'You are a project management AI expert that predicts task completion dates. Always respond with only a date in YYYY-MM-DD format.'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      max_tokens: 50,
      temperature: 0.2
    });

    const prediction = response.choices[0].message.content.trim();
    // Extract date from response (handle various formats)
    const dateMatch = prediction.match(/\d{4}-\d{2}-\d{2}/);
    if (dateMatch) {
      const predictedDate = new Date(dateMatch[0]);
      return predictedDate;
    }
    
    // Fallback if date parsing fails
    return predictTaskCompletionHeuristic(task, assignedUserId);
  } catch (error) {
    console.error('AI prediction error:', error);
    // Fallback to heuristic
    return predictTaskCompletionHeuristic(task, assignedUserId);
  }
};

// Heuristic-based prediction (fallback)
const predictTaskCompletionHeuristic = async (task, assignedUserId = null) => {
  const complexity = analyzeTaskComplexity(task.title, task.description);
  const estimatedHours = calculateEstimatedHours(complexity, task.description);

  let baseDays = 0;
  if (complexity === 'low') baseDays = 1;
  else if (complexity === 'medium') baseDays = 3;
  else if (complexity === 'high') baseDays = 7;

  // Adjust based on user's historical performance
  if (assignedUserId) {
    const user = await User.findById(assignedUserId);
    if (user && user.taskHistory.length > 0) {
      const avgRatio = user.taskHistory.reduce((sum, t) => {
        if (t.estimatedTime && t.actualTime) {
          return sum + (t.actualTime / t.estimatedTime);
        }
        return sum;
      }, 0) / user.taskHistory.length;

      baseDays = Math.round(baseDays * avgRatio);
    }
  }

  // Adjust based on priority
  const priorityMultiplier = {
    low: 1.5,
    medium: 1,
    high: 0.7,
    urgent: 0.5
  };

  baseDays = Math.round(baseDays * (priorityMultiplier[task.priority] || 1));

  const predictedDate = new Date();
  predictedDate.setDate(predictedDate.getDate() + baseDays);

  return predictedDate;
};

// Predict project end date
exports.predictProjectEndDate = async (project) => {
  try {
    const tasks = await Task.find({ project: project._id });

    if (tasks.length === 0) {
      // If no tasks, estimate based on project description
      const complexity = analyzeTaskComplexity(project.name, project.description);
      const baseDays = complexity === 'high' ? 30 : complexity === 'medium' ? 14 : 7;
      const predictedDate = new Date();
      predictedDate.setDate(predictedDate.getDate() + baseDays);
      return predictedDate;
    }

    // Calculate average completion time for completed tasks
    const completedTasks = tasks.filter(t => t.status === 'done');
    let avgCompletionDays = 7; // Default

    if (completedTasks.length > 0) {
      const totalDays = completedTasks.reduce((sum, task) => {
        if (task.actualHours) {
          return sum + (task.actualHours / 8); // Assuming 8 hours per day
        }
        return sum + 2; // Default 2 days
      }, 0);
      avgCompletionDays = totalDays / completedTasks.length;
    }

    // Calculate remaining work
    const remainingTasks = tasks.filter(t => t.status !== 'done');
    const totalRemainingDays = remainingTasks.reduce((sum, task) => {
      const complexity = analyzeTaskComplexity(task.title, task.description);
      const estimatedHours = calculateEstimatedHours(complexity, task.description);
      return sum + (estimatedHours / 8);
    }, 0);

    const predictedDate = new Date();
    predictedDate.setDate(predictedDate.getDate() + Math.ceil(totalRemainingDays));

    return predictedDate;
  } catch (error) {
    console.error('Project prediction error:', error);
    const predictedDate = new Date();
    predictedDate.setDate(predictedDate.getDate() + 14); // Default 2 weeks
    return predictedDate;
  }
};

// Suggest optimal task assignment with comprehensive analysis
exports.suggestOptimalAssignment = async (task, teamMembers) => {
  try {
    if (!process.env.OPENROUTER_API_KEY && !process.env.OPENAI_API_KEY) {
      return suggestOptimalAssignmentHeuristic(task, teamMembers);
    }

    const complexity = analyzeTaskComplexity(task.title, task.description);
    const estimatedHours = calculateEstimatedHours(complexity, task.description);

    // Get comprehensive data for each member
    const membersData = await Promise.all(
      teamMembers.map(async (memberId) => {
        const user = await User.findById(memberId);
        const activeTasks = await Task.find({ assignedTo: memberId, status: { $ne: 'done' } });
        const historicalData = await getUserHistoricalData(memberId);
        
        // Calculate workload impact if this task is assigned
        const currentWorkloadPct = (user.workload.current / user.workload.capacity) * 100;
        const newWorkloadPct = ((user.workload.current + estimatedHours) / user.workload.capacity) * 100;
        
        // Get performance for this complexity level
        const complexityPerformance = historicalData?.avgByComplexity?.[complexity] || null;
        
        return {
          id: memberId.toString(),
          name: user.name,
          currentWorkload: user.workload.current,
          capacity: user.workload.capacity,
          workloadPercentage: currentWorkloadPct,
          newWorkloadPercentage: newWorkloadPct,
          activeTasks: activeTasks.length,
          totalActiveHours: activeTasks.reduce((sum, t) => sum + (t.estimatedHours || 0), 0),
          avgCompletionTime: historicalData?.avgCompletionTime || 8,
          complexityPerformance,
          accuracyRatio: historicalData?.accuracyRatio || 1,
          totalCompletedTasks: historicalData?.totalTasks || 0,
          recentPerformance: historicalData?.recentAvg || null
        };
      })
    );

    // Get project workload trends
    let projectContext = '';
    if (task.project) {
      const projectData = await getProjectWorkloadTrends(task.project._id || task.project);
      projectContext = `PROJECT CONTEXT:
- Current active tasks: ${projectData.activeCount}
- Project completion rate: ${projectData.completionRate.toFixed(1)}%
- Average completion time: ${projectData.avgCompletionTime.toFixed(1)} hours
- Workload distribution: ${Object.keys(projectData.workloadByMember).length} members currently have tasks`;
    }

    const prompt = `You are an AI project management assistant. Analyze task distribution and recommend the optimal team member for this task.

TASK TO ASSIGN:
Title: ${task.title}
Description: ${task.description}
Complexity: ${complexity}
Estimated Hours: ${estimatedHours} hours
Priority: ${task.priority || 'medium'}

${projectContext}

TEAM MEMBER ANALYSIS:
${membersData.map(m => `
${m.name} (ID: ${m.id}):
- Current workload: ${m.workloadPercentage.toFixed(1)}% (${m.currentWorkload}/${m.capacity} hours)
- If assigned: ${m.newWorkloadPercentage.toFixed(1)}% workload
- Active tasks: ${m.activeTasks} (${m.totalActiveHours} total hours)
- Total completed: ${m.totalCompletedTasks} tasks
- Average completion time: ${m.avgCompletionTime.toFixed(1)} hours
- Completion accuracy: ${(m.accuracyRatio * 100).toFixed(1)}% (actual vs estimated)
${m.complexityPerformance ? `- Performance on ${complexity} tasks: ${m.complexityPerformance.toFixed(1)} hours` : '- No history for this complexity'}
${m.recentPerformance ? `- Recent performance (last 5 tasks): ${m.recentPerformance.toFixed(1)} hours` : ''}
`).join('\n')}

OPTIMAL DISTRIBUTION ANALYSIS:
Consider:
1. Workload balance (avoid overloading any member)
2. Historical performance on similar complexity tasks
3. Current active task count and hours
4. Completion accuracy and reliability
5. Recent performance trends

Provide the member ID of the best person to assign this task to. Respond with ONLY the ID, no additional text.`;

    const client = getOpenAIClient();
    if (!client) {
      // Fallback to heuristic if no API key
      return suggestOptimalAssignmentHeuristic(task, teamMembers);
    }
    
    const response = await client.chat.completions.create({
      model: GEMINI_MODEL,
      messages: [
        {
          role: 'system',
          content: 'You are an expert project manager AI that optimizes task distribution. Always respond with only a member ID.'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      max_tokens: 50,
      temperature: 0.2
    });

    const suggestion = response.choices[0].message.content.trim();
    // Try to find member by ID or name
    let suggestedMember = membersData.find(m => 
      m.id === suggestion || 
      m.id.includes(suggestion) ||
      m.name.toLowerCase() === suggestion.toLowerCase()
    );

    // If not found, use heuristic as fallback
    if (!suggestedMember) {
      console.log('AI suggestion not found, using heuristic fallback');
      const heuristicId = await suggestOptimalAssignmentHeuristic(task, teamMembers);
      suggestedMember = membersData.find(m => m.id === heuristicId.toString());
    }

    return suggestedMember ? suggestedMember.id : membersData[0].id;
  } catch (error) {
    console.error('AI suggestion error:', error);
    return suggestOptimalAssignmentHeuristic(task, teamMembers);
  }
};

// Heuristic-based assignment suggestion
const suggestOptimalAssignmentHeuristic = async (task, teamMembers) => {
  const complexity = analyzeTaskComplexity(task.title, task.description);
  const estimatedHours = calculateEstimatedHours(complexity, task.description);

  let bestMember = null;
  let bestScore = -1;

  for (const memberId of teamMembers) {
    const user = await User.findById(memberId);
    const activeTasks = await Task.find({ assignedTo: memberId, status: { $ne: 'done' } });

    const workloadRatio = user.workload.current / user.workload.capacity;
    const availableCapacity = 1 - workloadRatio;
    const taskCount = activeTasks.length;

    // Score: higher is better
    // Prefer members with lower workload and fewer active tasks
    const score = availableCapacity * 100 - taskCount * 10;

    if (score > bestScore) {
      bestScore = score;
      bestMember = memberId;
    }
  }

  return bestMember || teamMembers[0];
};

// Get comprehensive AI analysis for a task
exports.getTaskAnalysis = async (task, assignedUserId = null) => {
  const complexity = analyzeTaskComplexity(task.title, task.description);
  const estimatedHours = calculateEstimatedHours(complexity, task.description);
  
  let userAnalysis = null;
  let projectTrends = null;
  
  if (assignedUserId) {
    userAnalysis = await getUserHistoricalData(assignedUserId);
  }
  
  if (task.project) {
    projectTrends = await getProjectWorkloadTrends(task.project._id || task.project);
  }
  
  return {
    complexity,
    estimatedHours,
    userAnalysis,
    projectTrends
  };
};

// AI Assistant Chat - Answer user questions about tasks
exports.chatAssistant = async (question, userId) => {
  try {
    const client = getGeminiClient();
    if (!client) {
      // Fallback if no Gemini API key
      return {
        answer: "I'm sorry, but the AI assistant is not configured. Please add GEMINI_API_KEY to your environment variables.",
        error: true
      };
    }

    // Get user's tasks and projects for context
    const user = await User.findById(userId);
    if (!user) {
      return {
        answer: "I couldn't find your user information. Please try again.",
        error: true
      };
    }

    const tasks = await Task.find({
      $or: [
        { assignedTo: userId },
        { createdBy: userId }
      ]
    })
      .populate('project', 'name description')
      .populate('assignedTo', 'name')
      .populate('createdBy', 'name')
      .limit(50)
      .sort({ updatedAt: -1 });

    const projects = await Project.find({
      $or: [
        { manager: userId },
        { members: userId }
      ]
    })
      .populate('team', 'name')
      .limit(20);

    // Build context about user's tasks and projects
    let context = `You are a helpful AI assistant for TaskNexus, a task management system. The user is asking questions about their tasks and projects.\n\n`;

    if (tasks.length > 0) {
      context += `USER'S TASKS (${tasks.length} total):\n`;
      tasks.slice(0, 20).forEach((task, index) => {
        context += `${index + 1}. "${task.title}" - Status: ${task.status}, Priority: ${task.priority || 'medium'}, `;
        if (task.assignedTo) {
          context += `Assigned to: ${task.assignedTo.name || 'Unknown'}, `;
        }
        if (task.project) {
          context += `Project: ${task.project.name}, `;
        }
        if (task.estimatedHours) {
          context += `Estimated: ${task.estimatedHours}h, `;
        }
        if (task.actualHours) {
          context += `Actual: ${task.actualHours}h, `;
        }
        if (task.dueDate) {
          context += `Due: ${new Date(task.dueDate).toLocaleDateString()}, `;
        }
        context += `\n   Description: ${task.description || 'No description'}\n\n`;
      });
    } else {
      context += `The user has no tasks yet.\n\n`;
    }

    if (projects.length > 0) {
      context += `USER'S PROJECTS (${projects.length} total):\n`;
      projects.forEach((project, index) => {
        context += `${index + 1}. "${project.name}" - Progress: ${project.progress || 0}%, `;
        if (project.status) {
          context += `Status: ${project.status}, `;
        }
        if (project.startDate) {
          context += `Started: ${new Date(project.startDate).toLocaleDateString()}, `;
        }
        if (project.endDate) {
          context += `End: ${new Date(project.endDate).toLocaleDateString()}, `;
        }
        context += `\n   Description: ${project.description || 'No description'}\n\n`;
      });
    }

    context += `\nUSER'S QUESTION: ${question}\n\n`;
    context += `Please provide a helpful, concise answer based on the user's tasks and projects. If the question is about specific tasks or projects, reference them by name. Be friendly and professional.`;

    // Use gemini-2.5-flash (latest and fastest) with models/ prefix
    const modelName = 'models/gemini-2.5-flash'; // Use the correct model name format
    const model = client.getGenerativeModel({ model: modelName });
    console.log(`[AI Assistant] Using model: ${modelName}`);

    console.log(`[AI Assistant] Context length: ${context.length} characters`);
    console.log(`[AI Assistant] Sending request to Gemini API...`);

    const result = await model.generateContent(context);
    
    if (!result) {
      throw new Error('No result from Gemini API');
    }
    
    if (!result.response) {
      throw new Error('No response object in result from Gemini API');
    }
    
    const response = result.response;
    
    if (!response || typeof response.text !== 'function') {
      console.error('[AI Assistant] Unexpected response structure:', response);
      throw new Error('Unexpected response format from Gemini API - text() method not found');
    }
    
    const answer = response.text();

    if (!answer || (typeof answer === 'string' && answer.trim().length === 0)) {
      throw new Error('Empty response from Gemini API');
    }

    console.log(`[AI Assistant] Successfully got response (${answer.length} characters)`);

    return {
      answer: answer.trim(),
      error: false
    };
  } catch (error) {
    console.error('AI Assistant error:', error);
    console.error('Error details:', {
      message: error.message,
      stack: error.stack,
      name: error.name,
      code: error.code,
      status: error.status,
      statusText: error.statusText
    });
    
    // Provide more specific error messages
    let errorMessage = "I'm sorry, I encountered an error while processing your question. Please try again or rephrase your question.";
    
    const errorMsg = error.message?.toLowerCase() || '';
    const errorCode = error.code || '';
    
    if (errorMsg.includes('api_key') || errorMsg.includes('api key') || errorCode === '401' || errorCode === '403') {
      errorMessage = "I'm sorry, the AI assistant is not properly configured. Please check that GEMINI_API_KEY is set correctly in the environment variables.";
    } else if (errorMsg.includes('quota') || errorMsg.includes('rate limit') || errorCode === '429') {
      errorMessage = "I'm sorry, the AI service is currently rate-limited. Please try again in a moment.";
    } else if (errorMsg.includes('safety') || errorMsg.includes('blocked')) {
      errorMessage = "I'm sorry, your question was blocked by content safety filters. Please try rephrasing your question.";
    } else if (errorMsg.includes('model') || errorMsg.includes('not found')) {
      errorMessage = "I'm sorry, there was an issue with the AI model. Please try again.";
    } else if (errorMsg.includes('network') || errorMsg.includes('timeout') || errorMsg.includes('connection')) {
      errorMessage = "I'm sorry, there was a network error connecting to the AI service. Please check your internet connection and try again.";
    }
    
    // Log the full error for debugging
    console.error('[AI Assistant] Full error object:', JSON.stringify(error, Object.getOwnPropertyNames(error)));
    
    return {
      answer: errorMessage,
      error: true
    };
  }
};

module.exports = {
  predictTaskCompletion: exports.predictTaskCompletion,
  predictProjectEndDate: exports.predictProjectEndDate,
  suggestOptimalAssignment: exports.suggestOptimalAssignment,
  getTaskAnalysis: exports.getTaskAnalysis,
  chatAssistant: exports.chatAssistant,
  analyzeTaskComplexity,
  calculateEstimatedHours
};


