import { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import api from '../../utils/api'
import toast from 'react-hot-toast'
import {
  FiUsers, FiBriefcase, FiBarChart2, FiSettings, FiBell, FiFileText,
  FiUserPlus, FiEdit2, FiTrash2, FiCheckCircle, FiXCircle, FiRefreshCw,
  FiShield, FiAlertCircle, FiClock, FiTrendingUp, FiArchive
} from 'react-icons/fi'
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from 'recharts'

const AdminDashboard = () => {
  const navigate = useNavigate()
  const { user } = useSelector((state) => state.auth)
  const [activeTab, setActiveTab] = useState('overview')
  const [loading, setLoading] = useState(true)
  
  // Overview data
  const [overview, setOverview] = useState(null)
  
  // User Management
  const [users, setUsers] = useState([])
  const [showUserModal, setShowUserModal] = useState(false)
  const [editingUser, setEditingUser] = useState(null)
  const [userForm, setUserForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'member',
    isActive: true,
    workload: { current: 0, capacity: 40 }
  })
  
  // Teams & Projects
  const [teams, setTeams] = useState([])
  const [projects, setProjects] = useState([])
  
  // Analytics
  const [analytics, setAnalytics] = useState(null)
  
  // System Config
  const [config, setConfig] = useState(null)
  
  // Notifications & Logs
  const [notifications, setNotifications] = useState([])
  const [logs, setLogs] = useState([])

  useEffect(() => {
    const checkAdminAccess = async () => {
      const token = localStorage.getItem('token')
      if (!token) {
        navigate('/admin/login', { replace: true })
        return
      }

      // Only allow admin@tasknexus.com to access admin panel
      const ADMIN_EMAIL = 'admin@tasknexus.com';
      
      // Wait a bit for user to be loaded from Redux (in case we just logged in)
      if (!user) {
        // Give it a moment for Redux state to update after login
        await new Promise(resolve => setTimeout(resolve, 500))
        
        // Try to load user from API if still not in Redux
        try {
          const response = await api.get('/users/me')
          const currentUser = response.data.user
          
          // Check if user has email field
          if (!currentUser || !currentUser.email) {
            console.error('User email not found in response')
            navigate('/admin/login', { replace: true })
            return
          }
          
          // Check if user is the default admin
          if (currentUser.email.toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
            toast.error('Access denied. Only the default admin account can access the admin panel.')
            navigate('/dashboard', { replace: true })
            return
          }
          
          if (currentUser.role !== 'admin') {
            toast.error('Access denied. Admin privileges required.')
            navigate('/dashboard', { replace: true })
            return
          }
          
          // User is valid, load data
          loadData()
          return
        } catch (error) {
          console.error('Error checking admin access:', error)
          navigate('/admin/login', { replace: true })
          return
        }
      }
      
      // Check if user is the default admin
      if (user && user.email && user.email.toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
        toast.error('Access denied. Only the default admin account can access the admin panel.')
        navigate('/dashboard', { replace: true })
        return
      }
      
      // Check if user is admin
      if (user && user.role !== 'admin') {
        toast.error('Access denied. Admin privileges required.')
        navigate('/dashboard', { replace: true })
        return
      }
      
      // Load data if user is the default admin
      if (user && user.role === 'admin' && user.email && user.email.toLowerCase() === ADMIN_EMAIL.toLowerCase()) {
        loadData()
      }
    }

    checkAdminAccess()
  }, [user, navigate, activeTab])

  const loadData = async () => {
    setLoading(true)
    try {
      switch (activeTab) {
        case 'overview':
          await Promise.all([
            loadOverview(),
            loadAnalytics()
          ])
          break
        case 'users':
          await loadUsers()
          break
        case 'teams':
          await Promise.all([loadTeams(), loadProjects()])
          break
        case 'analytics':
          await loadAnalytics()
          break
        case 'config':
          await loadConfig()
          break
        case 'logs':
          await Promise.all([loadNotifications(), loadLogs()])
          break
      }
    } catch (error) {
      console.error('Error loading data:', error)
      toast.error('Failed to load data')
    } finally {
      setLoading(false)
    }
  }

  const loadOverview = async () => {
    const response = await api.get('/admin/analytics')
    setOverview(response.data.analytics)
  }

  const loadUsers = async () => {
    const response = await api.get('/admin/users')
    setUsers(response.data.users)
  }

  const loadTeams = async () => {
    const response = await api.get('/admin/teams')
    setTeams(response.data.teams)
  }

  const loadProjects = async () => {
    const response = await api.get('/admin/projects')
    setProjects(response.data.projects)
  }

  const loadAnalytics = async () => {
    const response = await api.get('/admin/analytics')
    setAnalytics(response.data.analytics)
  }

  const loadConfig = async () => {
    const response = await api.get('/admin/config')
    setConfig(response.data.config)
  }

  const loadNotifications = async () => {
    const response = await api.get('/admin/notifications')
    setNotifications(response.data.notifications)
  }

  const loadLogs = async () => {
    const response = await api.get('/admin/logs')
    setLogs(response.data.logs)
  }

  const handleCreateUser = async (e) => {
    e.preventDefault()
    try {
      if (editingUser) {
        await api.put(`/admin/users/${editingUser.id}`, userForm)
        toast.success('User updated successfully')
      } else {
        await api.post('/admin/users', userForm)
        toast.success('User created successfully')
      }
      setShowUserModal(false)
      setEditingUser(null)
      setUserForm({
        name: '',
        email: '',
        password: '',
        role: 'member',
        isActive: true,
        workload: { current: 0, capacity: 40 }
      })
      loadUsers()
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to save user')
    }
  }

  const handleDeleteUser = async (userId) => {
    if (!window.confirm('Are you sure you want to delete this user?')) return
    
    try {
      await api.delete(`/admin/users/${userId}`)
      toast.success('User deleted successfully')
      loadUsers()
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to delete user')
    }
  }

  const handleToggleUserStatus = async (user) => {
    try {
      await api.put(`/admin/users/${user.id}`, {
        isActive: !user.isActive
      })
      toast.success(`User ${user.isActive ? 'suspended' : 'activated'}`)
      loadUsers()
    } catch (error) {
      toast.error('Failed to update user status')
    }
  }

  const handleArchiveProject = async (projectId) => {
    try {
      await api.put(`/admin/projects/${projectId}/archive`)
      toast.success('Project archived successfully')
      loadProjects()
    } catch (error) {
      toast.error('Failed to archive project')
    }
  }

  const handleRebalanceWorkload = async () => {
    try {
      setLoading(true)
      const response = await api.post('/admin/rebalance-workload')
      toast.success(`Found ${response.data.recommendations.length} recommendations`)
      // You can show recommendations in a modal
      console.log('Recommendations:', response.data.recommendations)
    } catch (error) {
      toast.error('Failed to rebalance workload')
    } finally {
      setLoading(false)
    }
  }

  const tabs = [
    { id: 'overview', label: 'Overview', icon: FiBarChart2 },
    { id: 'users', label: 'Users', icon: FiUsers },
    { id: 'teams', label: 'Teams & Projects', icon: FiBriefcase },
    { id: 'analytics', label: 'AI Analytics', icon: FiTrendingUp },
    { id: 'config', label: 'Settings', icon: FiSettings },
    { id: 'logs', label: 'Logs', icon: FiFileText }
  ]

  if (user?.role !== 'admin') {
    return null
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-4">
              <FiShield className="text-primary-600 text-2xl" />
              <h1 className="text-2xl font-bold text-gray-800">Admin Panel</h1>
            </div>
            <div className="flex items-center space-x-4">
              <span className="text-sm text-gray-600">Welcome, {user.name}</span>
              <button
                onClick={() => {
                  localStorage.removeItem('token')
                  navigate('/login')
                }}
                className="btn-secondary text-sm"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex space-x-8 overflow-x-auto">
            {tabs.map((tab) => {
              const Icon = tab.icon
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center space-x-2 py-4 px-2 border-b-2 font-medium text-sm transition-colors ${
                    activeTab === tab.id
                      ? 'border-primary-600 text-primary-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  <Icon />
                  <span>{tab.label}</span>
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {loading && activeTab === 'overview' ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
            <p className="text-gray-500 mt-4">Loading...</p>
          </div>
        ) : (
          <>
            {/* Overview Tab */}
            {activeTab === 'overview' && overview && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="card">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-gray-600">Total Users</p>
                        <p className="text-2xl font-bold text-gray-800 mt-1">{overview.overview.totalUsers}</p>
                      </div>
                      <FiUsers className="text-3xl text-primary-600" />
                    </div>
                  </div>
                  <div className="card">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-gray-600">Total Teams</p>
                        <p className="text-2xl font-bold text-gray-800 mt-1">{overview.overview.totalTeams}</p>
                      </div>
                      <FiBriefcase className="text-3xl text-blue-600" />
                    </div>
                  </div>
                  <div className="card">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-gray-600">Active Projects</p>
                        <p className="text-2xl font-bold text-gray-800 mt-1">{overview.overview.activeProjects}</p>
                      </div>
                      <FiTrendingUp className="text-3xl text-green-600" />
                    </div>
                  </div>
                  <div className="card">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-gray-600">Total Tasks</p>
                        <p className="text-2xl font-bold text-gray-800 mt-1">{overview.overview.totalTasks}</p>
                      </div>
                      <FiFileText className="text-3xl text-yellow-600" />
                    </div>
                  </div>
                </div>

                {/* Overloaded Members Alert */}
                {overview.overloadedMembers && overview.overloadedMembers.length > 0 && (
                  <div className="card bg-red-50 border-red-200">
                    <div className="flex items-center space-x-3">
                      <FiAlertCircle className="text-red-600 text-2xl" />
                      <div className="flex-1">
                        <h3 className="font-semibold text-red-800">Overloaded Team Members</h3>
                        <p className="text-sm text-red-600 mt-1">
                          {overview.overloadedMembers.length} member(s) are over 90% capacity
                        </p>
                      </div>
                      <button
                        onClick={handleRebalanceWorkload}
                        className="btn-primary text-sm"
                      >
                        <FiRefreshCw className="inline mr-2" />
                        Rebalance
                      </button>
                    </div>
                  </div>
                )}

                {/* Delayed Tasks */}
                {overview.delayedTasks && overview.delayedTasks.length > 0 && (
                  <div className="card">
                    <h2 className="text-xl font-bold text-gray-800 mb-4">Delayed Tasks</h2>
                    <div className="space-y-2">
                      {overview.delayedTasks.slice(0, 5).map((task) => (
                        <div key={task.id} className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                          <p className="font-medium text-gray-800">{task.title}</p>
                          <p className="text-sm text-gray-600">Due: {new Date(task.dueDate).toLocaleDateString()}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Users Tab */}
            {activeTab === 'users' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-2xl font-bold text-gray-800">User Management</h2>
                  <button
                    onClick={() => {
                      setEditingUser(null)
                      setUserForm({
                        name: '',
                        email: '',
                        password: '',
                        role: 'member',
                        isActive: true,
                        workload: { current: 0, capacity: 40 }
                      })
                      setShowUserModal(true)
                    }}
                    className="btn-primary flex items-center space-x-2"
                  >
                    <FiUserPlus />
                    <span>Create User</span>
                  </button>
                </div>

                <div className="card">
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">User</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Role</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Workload</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {users.map((user) => (
                          <tr key={user.id}>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="flex items-center">
                                {user.avatar ? (
                                  <img src={user.avatar} alt={user.name} className="w-10 h-10 rounded-full mr-3" />
                                ) : (
                                  <div className="w-10 h-10 rounded-full bg-primary-600 flex items-center justify-center text-white font-semibold mr-3">
                                    {user.name?.charAt(0).toUpperCase()}
                                  </div>
                                )}
                                <div>
                                  <div className="text-sm font-medium text-gray-900">{user.name}</div>
                                  <div className="text-sm text-gray-500">{user.email}</div>
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <span className={`px-2 py-1 text-xs font-medium rounded ${
                                user.role === 'admin' ? 'bg-purple-100 text-purple-700' :
                                user.role === 'manager' ? 'bg-blue-100 text-blue-700' :
                                'bg-gray-100 text-gray-700'
                              }`}>
                                {user.role}
                              </span>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                              {user.workload?.current || 0} / {user.workload?.capacity || 40}h
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              {user.isActive ? (
                                <span className="px-2 py-1 text-xs font-medium bg-green-100 text-green-700 rounded">
                                  Active
                                </span>
                              ) : (
                                <span className="px-2 py-1 text-xs font-medium bg-red-100 text-red-700 rounded">
                                  Suspended
                                </span>
                              )}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                              <div className="flex items-center space-x-2">
                                <button
                                  onClick={() => {
                                    setEditingUser(user)
                                    setUserForm({
                                      name: user.name,
                                      email: user.email,
                                      password: '',
                                      role: user.role,
                                      isActive: user.isActive,
                                      workload: user.workload || { current: 0, capacity: 40 }
                                    })
                                    setShowUserModal(true)
                                  }}
                                  className="text-primary-600 hover:text-primary-900"
                                >
                                  <FiEdit2 />
                                </button>
                                <button
                                  onClick={() => handleToggleUserStatus(user)}
                                  className={user.isActive ? "text-red-600 hover:text-red-900" : "text-green-600 hover:text-green-900"}
                                >
                                  {user.isActive ? <FiXCircle /> : <FiCheckCircle />}
                                </button>
                                <button
                                  onClick={() => handleDeleteUser(user.id)}
                                  className="text-red-600 hover:text-red-900"
                                >
                                  <FiTrash2 />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* Teams & Projects Tab */}
            {activeTab === 'teams' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="card">
                  <h2 className="text-xl font-bold text-gray-800 mb-4">Teams</h2>
                  <div className="space-y-3">
                    {teams.map((team) => (
                      <div key={team._id} className="p-4 border border-gray-200 rounded-lg">
                        <h3 className="font-semibold text-gray-800">{team.name}</h3>
                        <p className="text-sm text-gray-600 mt-1">{team.description}</p>
                        <div className="flex items-center justify-between mt-2 text-sm text-gray-500">
                          <span>{team.members?.length || 0} members</span>
                          <span>{team.projects?.length || 0} projects</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="card">
                  <h2 className="text-xl font-bold text-gray-800 mb-4">Projects</h2>
                  <div className="space-y-3">
                    {projects.map((project) => (
                      <div key={project._id} className="p-4 border border-gray-200 rounded-lg">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <h3 className="font-semibold text-gray-800">{project.name}</h3>
                            <p className="text-sm text-gray-600 mt-1">{project.description}</p>
                            <div className="flex items-center mt-2">
                              <div className="flex-1 bg-gray-200 rounded-full h-2 mr-2">
                                <div
                                  className="bg-primary-600 h-2 rounded-full"
                                  style={{ width: `${project.progress || 0}%` }}
                                ></div>
                              </div>
                              <span className="text-sm text-gray-600">{project.progress || 0}%</span>
                            </div>
                          </div>
                          {project.status !== 'archived' && (
                            <button
                              onClick={() => handleArchiveProject(project._id)}
                              className="ml-2 text-gray-400 hover:text-gray-600"
                              title="Archive project"
                            >
                              <FiArchive />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Analytics Tab */}
            {activeTab === 'analytics' && analytics && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-2xl font-bold text-gray-800">AI Analytics Dashboard</h2>
                  <button
                    onClick={handleRebalanceWorkload}
                    className="btn-primary flex items-center space-x-2"
                  >
                    <FiRefreshCw />
                    <span>Rebalance Workload</span>
                  </button>
                </div>

                {/* Workload Distribution */}
                <div className="card">
                  <h3 className="text-xl font-bold text-gray-800 mb-4">Workload Distribution</h3>
                  <div className="space-y-3">
                    {analytics.workloadDistribution.map((member) => (
                      <div key={member.id} className="p-3 border border-gray-200 rounded-lg">
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-medium text-gray-800">{member.name}</span>
                          <span className={`text-sm font-medium ${
                            member.utilization > 90 ? 'text-red-600' :
                            member.utilization > 70 ? 'text-yellow-600' :
                            'text-green-600'
                          }`}>
                            {member.utilization.toFixed(1)}%
                          </span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2">
                          <div
                            className={`h-2 rounded-full ${
                              member.utilization > 90 ? 'bg-red-600' :
                              member.utilization > 70 ? 'bg-yellow-600' :
                              'bg-green-600'
                            }`}
                            style={{ width: `${Math.min(member.utilization, 100)}%` }}
                          ></div>
                        </div>
                        <div className="text-xs text-gray-500 mt-1">
                          {member.currentWorkload}h / {member.capacity}h ({member.activeTasks} active tasks)
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* AI Predictions */}
                {analytics.projectsWithPredictions && analytics.projectsWithPredictions.length > 0 && (
                  <div className="card">
                    <h3 className="text-xl font-bold text-gray-800 mb-4">AI Predicted Deadlines</h3>
                    <div className="space-y-3">
                      {analytics.projectsWithPredictions.map((project) => (
                        <div key={project.id} className="p-3 border border-gray-200 rounded-lg">
                          <h4 className="font-semibold text-gray-800">{project.name}</h4>
                          <div className="flex items-center justify-between mt-2 text-sm">
                            <span className="text-gray-600">
                              Current: {project.currentEndDate ? new Date(project.currentEndDate).toLocaleDateString() : 'Not set'}
                            </span>
                            <span className="text-primary-600 font-medium">
                              AI: {project.predictedEndDate ? new Date(project.predictedEndDate).toLocaleDateString() : 'N/A'}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Config Tab */}
            {activeTab === 'config' && config && (
              <div className="space-y-6">
                <h2 className="text-2xl font-bold text-gray-800">System Configuration</h2>
                
                <div className="card">
                  <h3 className="text-xl font-bold text-gray-800 mb-4">AI Settings</h3>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-gray-800">AI Enabled</p>
                        <p className="text-sm text-gray-600">{config.ai.enabled ? 'Yes' : 'No'}</p>
                      </div>
                      <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                        config.ai.enabled ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                      }`}>
                        {config.ai.enabled ? 'Enabled' : 'Disabled'}
                      </span>
                    </div>
                    <div>
                      <p className="font-medium text-gray-800">Provider</p>
                      <p className="text-sm text-gray-600">{config.ai.provider}</p>
                    </div>
                    <div>
                      <p className="font-medium text-gray-800">Model</p>
                      <p className="text-sm text-gray-600">{config.ai.model}</p>
                    </div>
                  </div>
                </div>

                <div className="card">
                  <h3 className="text-xl font-bold text-gray-800 mb-4">Feature Toggles</h3>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-gray-800">Notifications</span>
                      <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                        config.features.notifications ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'
                      }`}>
                        {config.features.notifications ? 'Enabled' : 'Disabled'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-gray-800">Analytics</span>
                      <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                        config.features.analytics ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'
                      }`}>
                        {config.features.analytics ? 'Enabled' : 'Disabled'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-gray-800">AI Predictions</span>
                      <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                        config.features.aiPredictions ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'
                      }`}>
                        {config.features.aiPredictions ? 'Enabled' : 'Disabled'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Logs Tab */}
            {activeTab === 'logs' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="card">
                  <h2 className="text-xl font-bold text-gray-800 mb-4">Recent Notifications</h2>
                  <div className="space-y-3 max-h-96 overflow-y-auto">
                    {notifications.map((notif) => (
                      <div key={notif._id} className="p-3 border border-gray-200 rounded-lg">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <p className="font-medium text-gray-800">{notif.title}</p>
                            <p className="text-sm text-gray-600 mt-1">{notif.message}</p>
                            <p className="text-xs text-gray-500 mt-1">
                              {notif.user?.name || 'System'} • {new Date(notif.createdAt).toLocaleString()}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="card">
                  <h2 className="text-xl font-bold text-gray-800 mb-4">Audit Logs</h2>
                  <div className="space-y-3 max-h-96 overflow-y-auto">
                    {logs.map((log, index) => (
                      <div key={index} className="p-3 border border-gray-200 rounded-lg">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center space-x-2">
                              <span className={`px-2 py-1 text-xs font-medium rounded ${
                                log.type === 'task' ? 'bg-blue-100 text-blue-700' :
                                log.type === 'project' ? 'bg-green-100 text-green-700' :
                                'bg-gray-100 text-gray-700'
                              }`}>
                                {log.type}
                              </span>
                              <span className="text-xs text-gray-500">{log.action}</span>
                            </div>
                            <p className="font-medium text-gray-800 mt-1">{log.entityName}</p>
                            <p className="text-xs text-gray-500 mt-1">
                              {log.user} • {new Date(log.timestamp).toLocaleString()}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* User Modal */}
      {showUserModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl p-6 w-full max-w-md">
            <h2 className="text-2xl font-bold text-gray-800 mb-4">
              {editingUser ? 'Edit User' : 'Create User'}
            </h2>
            <form onSubmit={handleCreateUser} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Name</label>
                <input
                  type="text"
                  value={userForm.name}
                  onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
                  required
                  className="input"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Email</label>
                <input
                  type="email"
                  value={userForm.email}
                  onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                  required
                  className="input"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Password {editingUser && '(leave empty to keep current)'}
                </label>
                <input
                  type="password"
                  value={userForm.password}
                  onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                  required={!editingUser}
                  className="input"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Role</label>
                <select
                  value={userForm.role}
                  onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}
                  className="input"
                >
                  <option value="member">Member</option>
                  <option value="manager">Manager</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div className="flex items-center">
                <input
                  type="checkbox"
                  checked={userForm.isActive}
                  onChange={(e) => setUserForm({ ...userForm, isActive: e.target.checked })}
                  className="mr-2"
                />
                <label className="text-sm text-gray-700">Active</label>
              </div>
              <div className="flex space-x-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowUserModal(false)
                    setEditingUser(null)
                  }}
                  className="btn-secondary flex-1"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary flex-1">
                  {editingUser ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default AdminDashboard

