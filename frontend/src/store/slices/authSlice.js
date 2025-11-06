import { createSlice, createAsyncThunk } from '@reduxjs/toolkit'
import api from '../../utils/api'

// Async thunks
export const login = createAsyncThunk(
  'auth/login',
  async ({ email, password }, { rejectWithValue }) => {
    try {
      const response = await api.post('/auth/login', { email, password })
      localStorage.setItem('token', response.data.token)
      return response.data
    } catch (error) {
      console.error('Login error:', error)
      let errorMessage = 'Login failed'
      
      if (error.code === 'ECONNREFUSED' || error.message?.includes('Network Error') || error.message?.includes('Failed to fetch')) {
        errorMessage = 'Cannot connect to server. Please ensure the backend server is running.'
      } else if (error.response?.status === 503) {
        errorMessage = error.response?.data?.message || 'Database connection not available. Please wait a moment and try again.'
      } else if (error.response?.data?.message) {
        errorMessage = error.response.data.message
      } else if (error.message) {
        errorMessage = error.message
      }
      
      return rejectWithValue(errorMessage)
    }
  }
)

export const register = createAsyncThunk(
  'auth/register',
  async ({ name, email, password, role }, { rejectWithValue }) => {
    try {
      const response = await api.post('/auth/register', { name, email, password, role })
      localStorage.setItem('token', response.data.token)
      return response.data
    } catch (error) {
      console.error('Register error:', error)
      let errorMessage = 'Registration failed'
      
      if (error.code === 'ECONNREFUSED' || error.message?.includes('Network Error') || error.message?.includes('Failed to fetch')) {
        errorMessage = 'Cannot connect to server. Please ensure the backend server is running.'
      } else if (error.response?.status === 503) {
        errorMessage = error.response?.data?.message || 'Database connection not available. Please wait a moment and try again.'
      } else if (error.response?.data?.message) {
        errorMessage = error.response.data.message
      } else if (error.message) {
        errorMessage = error.message
      }
      
      return rejectWithValue(errorMessage)
    }
  }
)

export const loadUser = createAsyncThunk(
  'auth/loadUser',
  async (_, { rejectWithValue }) => {
    try {
      const token = localStorage.getItem('token')
      if (!token) {
        console.error('loadUser - No token found')
        throw new Error('No token found')
      }
      console.log('loadUser - Fetching user data with token')
      const response = await api.get('/users/me')
      console.log('loadUser - Response received:', response.data)
      const user = response.data.user
      console.log('loadUser - User data:', { email: user?.email, role: user?.role })
      return user
    } catch (error) {
      console.error('loadUser - Error:', error.response?.data || error.message)
      localStorage.removeItem('token')
      return rejectWithValue(error.response?.data?.message || 'Failed to load user')
    }
  }
)

const authSlice = createSlice({
  name: 'auth',
  initialState: {
    user: null,
    token: localStorage.getItem('token'),
    loading: false,
    error: null,
  },
  reducers: {
    logout: (state) => {
      state.user = null
      state.token = null
      localStorage.removeItem('token')
    },
    clearError: (state) => {
      state.error = null
    },
    updateUser: (state, action) => {
      if (state.user) {
        state.user = { ...state.user, ...action.payload.user }
      }
    },
    setUser: (state, action) => {
      state.user = action.payload.user
      state.token = action.payload.token || state.token
      // Ensure token is stored in localStorage
      if (action.payload.token) {
        localStorage.setItem('token', action.payload.token)
      }
      state.loading = false
      state.error = null
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(login.pending, (state) => {
        state.loading = true
        state.error = null
      })
      .addCase(login.fulfilled, (state, action) => {
        state.loading = false
        state.user = action.payload.user
        state.token = action.payload.token
      })
      .addCase(login.rejected, (state, action) => {
        state.loading = false
        state.error = action.payload
      })
      .addCase(register.pending, (state) => {
        state.loading = true
        state.error = null
      })
      .addCase(register.fulfilled, (state, action) => {
        state.loading = false
        state.user = action.payload.user
        state.token = action.payload.token
      })
      .addCase(register.rejected, (state, action) => {
        state.loading = false
        state.error = action.payload
      })
      .addCase(loadUser.pending, (state) => {
        state.loading = true
      })
      .addCase(loadUser.fulfilled, (state, action) => {
        state.loading = false
        state.user = action.payload
        state.token = localStorage.getItem('token') // Ensure token is preserved
      })
      .addCase(loadUser.rejected, (state) => {
        state.loading = false
        state.user = null
        state.token = null
      })
  },
})

export const { logout, clearError, updateUser, setUser } = authSlice.actions
export default authSlice.reducer

