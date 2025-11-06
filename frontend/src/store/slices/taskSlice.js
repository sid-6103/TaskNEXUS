import { createSlice, createAsyncThunk } from '@reduxjs/toolkit'
import api from '../../utils/api'

export const fetchTasks = createAsyncThunk(
  'tasks/fetchTasks',
  async ({ projectId, status }, { rejectWithValue }) => {
    try {
      const params = {}
      if (projectId) params.projectId = projectId
      if (status) params.status = status
      const response = await api.get('/tasks', { params })
      return response.data.tasks
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch tasks')
    }
  }
)

export const createTask = createAsyncThunk(
  'tasks/createTask',
  async (taskData, { rejectWithValue }) => {
    try {
      const response = await api.post('/tasks', taskData)
      return response.data.task
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to create task')
    }
  }
)

export const updateTaskStatus = createAsyncThunk(
  'tasks/updateTaskStatus',
  async ({ taskId, status }, { rejectWithValue }) => {
    try {
      const response = await api.put(`/tasks/${taskId}/status`, { status })
      return response.data.task
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to update task')
    }
  }
)

export const submitTaskCompletion = createAsyncThunk(
  'tasks/submitTaskCompletion',
  async ({ taskId, files, notes }, { rejectWithValue }) => {
    try {
      const response = await api.post(`/tasks/${taskId}/complete`, { files, notes })
      return response.data.task
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to submit task completion')
    }
  }
)

const taskSlice = createSlice({
  name: 'tasks',
  initialState: {
    tasks: [],
    loading: false,
    error: null,
  },
  reducers: {
    updateTaskInState: (state, action) => {
      const index = state.tasks.findIndex(t => t._id === action.payload._id)
      if (index !== -1) {
        state.tasks[index] = action.payload
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchTasks.pending, (state) => {
        state.loading = true
      })
      .addCase(fetchTasks.fulfilled, (state, action) => {
        state.loading = false
        state.tasks = action.payload
      })
      .addCase(fetchTasks.rejected, (state, action) => {
        state.loading = false
        state.error = action.payload
      })
      .addCase(createTask.fulfilled, (state, action) => {
        state.tasks.push(action.payload)
      })
      .addCase(updateTaskStatus.fulfilled, (state, action) => {
        const index = state.tasks.findIndex(t => t._id === action.payload._id)
        if (index !== -1) {
          state.tasks[index] = action.payload
        }
      })
      .addCase(submitTaskCompletion.fulfilled, (state, action) => {
        const index = state.tasks.findIndex(t => t._id === action.payload._id)
        if (index !== -1) {
          state.tasks[index] = action.payload
        } else {
          state.tasks.push(action.payload)
        }
      })
  },
})

export const { updateTaskInState } = taskSlice.actions
export default taskSlice.reducer

