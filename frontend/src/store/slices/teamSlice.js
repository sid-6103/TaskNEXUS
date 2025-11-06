import { createSlice, createAsyncThunk } from '@reduxjs/toolkit'
import api from '../../utils/api'

export const fetchTeams = createAsyncThunk(
  'teams/fetchTeams',
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get('/teams')
      return response.data.teams
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch teams')
    }
  }
)

export const fetchTeam = createAsyncThunk(
  'teams/fetchTeam',
  async (id, { rejectWithValue }) => {
    try {
      const response = await api.get(`/teams/${id}`)
      return response.data.team
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch team')
    }
  }
)

export const createTeam = createAsyncThunk(
  'teams/createTeam',
  async (teamData, { rejectWithValue }) => {
    try {
      const response = await api.post('/teams', teamData)
      return response.data.team
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to create team')
    }
  }
)

export const inviteMember = createAsyncThunk(
  'teams/inviteMember',
  async ({ teamId, email, role }, { rejectWithValue }) => {
    try {
      const response = await api.post(`/teams/${teamId}/invite`, { email, role })
      return response.data.team
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to invite member')
    }
  }
)

export const updateMemberRole = createAsyncThunk(
  'teams/updateMemberRole',
  async ({ teamId, userId, role }, { rejectWithValue }) => {
    try {
      const response = await api.put(`/teams/${teamId}/members/${userId}`, { role })
      return response.data.team
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to update member role')
    }
  }
)

export const removeMember = createAsyncThunk(
  'teams/removeMember',
  async ({ teamId, userId }, { rejectWithValue }) => {
    try {
      const response = await api.delete(`/teams/${teamId}/members/${userId}`)
      return response.data.team
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to remove member')
    }
  }
)

const teamSlice = createSlice({
  name: 'teams',
  initialState: {
    teams: [],
    currentTeam: null,
    loading: false,
    error: null,
  },
  reducers: {
    clearCurrentTeam: (state) => {
      state.currentTeam = null
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchTeams.pending, (state) => {
        state.loading = true
      })
      .addCase(fetchTeams.fulfilled, (state, action) => {
        state.loading = false
        state.teams = action.payload
      })
      .addCase(fetchTeams.rejected, (state, action) => {
        state.loading = false
        state.error = action.payload
      })
      .addCase(fetchTeam.pending, (state) => {
        state.loading = true
      })
      .addCase(fetchTeam.fulfilled, (state, action) => {
        state.loading = false
        state.currentTeam = action.payload
      })
      .addCase(fetchTeam.rejected, (state, action) => {
        state.loading = false
        state.error = action.payload
      })
      .addCase(createTeam.fulfilled, (state, action) => {
        state.teams.push(action.payload)
      })
      .addCase(inviteMember.fulfilled, (state, action) => {
        if (state.currentTeam && state.currentTeam._id === action.payload._id) {
          state.currentTeam = action.payload
        }
        const index = state.teams.findIndex(t => t._id === action.payload._id)
        if (index !== -1) {
          state.teams[index] = action.payload
        }
      })
      .addCase(updateMemberRole.fulfilled, (state, action) => {
        if (state.currentTeam && state.currentTeam._id === action.payload._id) {
          state.currentTeam = action.payload
        }
        const index = state.teams.findIndex(t => t._id === action.payload._id)
        if (index !== -1) {
          state.teams[index] = action.payload
        }
      })
      .addCase(removeMember.fulfilled, (state, action) => {
        if (state.currentTeam && state.currentTeam._id === action.payload._id) {
          state.currentTeam = action.payload
        }
        const index = state.teams.findIndex(t => t._id === action.payload._id)
        if (index !== -1) {
          state.teams[index] = action.payload
        }
      })
  },
})

export const { clearCurrentTeam } = teamSlice.actions
export default teamSlice.reducer

