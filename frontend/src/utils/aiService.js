import api from './api'

// Predict task completion date
export const predictTaskCompletion = async (taskId, userId = null) => {
  try {
    const response = await api.post('/ai/predict-task', {
      taskId,
      userId
    })
    return response.data
  } catch (error) {
    throw new Error(error.response?.data?.message || 'Failed to predict task completion')
  }
}

// Suggest optimal task assignment
export const suggestTaskAssignment = async (taskId, projectId) => {
  try {
    const response = await api.post('/ai/suggest-assignment', {
      taskId,
      projectId
    })
    return response.data
  } catch (error) {
    throw new Error(error.response?.data?.message || 'Failed to suggest assignment')
  }
}

// Predict project end date
export const predictProjectEndDate = async (projectId) => {
  try {
    const response = await api.post('/ai/predict-project', {
      projectId
    })
    return response.data
  } catch (error) {
    throw new Error(error.response?.data?.message || 'Failed to predict project completion')
  }
}

