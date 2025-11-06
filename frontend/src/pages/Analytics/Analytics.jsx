import { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts'
import api from '../../utils/api'
import { FiBarChart2, FiUser, FiUsers, FiChevronDown } from 'react-icons/fi'

const Analytics = () => {
  const { user } = useSelector((state) => state.auth)
  const [analytics, setAnalytics] = useState(null)
  const [loading, setLoading] = useState(true)
  const [teamMembers, setTeamMembers] = useState([])
  const [selectedMember, setSelectedMember] = useState(null)
  const [showMemberSelector, setShowMemberSelector] = useState(false)
  const [loadingMembers, setLoadingMembers] = useState(false)

  const isAdmin = user?.role === 'admin'
  const isManager = user?.role === 'manager' || user?.role === 'admin'
  const canViewMemberAnalytics = isAdmin || isManager

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        const userId = selectedMember?.id || user?.id
        const endpoint = selectedMember ? `/analytics/member/${userId}` : '/analytics/user'
        const response = await api.get(endpoint)
        setAnalytics(response.data.analytics)
      } catch (error) {
        console.error('Failed to fetch analytics:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchAnalytics()
  }, [selectedMember, user?.id])

  useEffect(() => {
    const fetchTeamMembers = async () => {
      if (!canViewMemberAnalytics) return

      setLoadingMembers(true)
      try {
        const response = await api.get('/analytics/team-members')
        setTeamMembers(response.data.members || [])
      } catch (error) {
        console.error('Failed to fetch team members:', error)
      } finally {
        setLoadingMembers(false)
      }
    }

    fetchTeamMembers()
  }, [canViewMemberAnalytics])

  // Close member selector when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (showMemberSelector && !event.target.closest('.member-selector-container')) {
        setShowMemberSelector(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [showMemberSelector])

  if (loading) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">Loading analytics...</p>
      </div>
    )
  }

  if (!analytics) {
    return (
      <div className="card text-center py-12">
        <FiBarChart2 className="text-4xl text-gray-400 mx-auto mb-4" />
        <p className="text-gray-500">No analytics data available</p>
      </div>
    )
  }

  const statusData = [
    { name: 'Todo', value: analytics.statusBreakdown.todo },
    { name: 'In Progress', value: analytics.statusBreakdown['in-progress'] },
    { name: 'In Review', value: analytics.statusBreakdown['in-review'] },
    { name: 'Done', value: analytics.statusBreakdown.done }
  ]

  const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444']

  const handleMemberSelect = (member) => {
    setSelectedMember(member)
    setShowMemberSelector(false)
    setLoading(true)
  }

  const handleViewMyAnalytics = () => {
    setSelectedMember(null)
    setShowMemberSelector(false)
    setLoading(true)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-800">
            {selectedMember ? `${selectedMember.name}'s Analytics` : 'Analytics Dashboard'}
          </h1>
          <p className="text-gray-600 mt-2">
            {selectedMember 
              ? `Insights into ${selectedMember.name}'s productivity and performance`
              : 'Insights into your productivity and performance'
            }
          </p>
        </div>

        {/* Member Selector for Admins/Managers */}
        {canViewMemberAnalytics && (
          <div className="relative member-selector-container">
            <button
              onClick={() => setShowMemberSelector(!showMemberSelector)}
              className="btn-secondary flex items-center space-x-2"
            >
              <FiUsers />
              <span>{selectedMember ? selectedMember.name : 'View Team Member'}</span>
              <FiChevronDown className={`transition-transform ${showMemberSelector ? 'rotate-180' : ''}`} />
            </button>

            {showMemberSelector && (
              <div className="absolute right-0 mt-2 w-64 bg-white rounded-lg shadow-lg border border-gray-200 z-50 max-h-96 overflow-y-auto">
                <div className="py-1">
                  <button
                    onClick={handleViewMyAnalytics}
                    className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 flex items-center space-x-2"
                  >
                    <FiUser />
                    <span>My Analytics</span>
                  </button>
                  <div className="border-t border-gray-100 my-1"></div>
                  <div className="px-3 py-2 text-xs font-semibold text-gray-500 uppercase">
                    Team Members
                  </div>
                  {loadingMembers ? (
                    <div className="px-4 py-2 text-sm text-gray-500">Loading members...</div>
                  ) : teamMembers.length === 0 ? (
                    <div className="px-4 py-2 text-sm text-gray-500">No team members found</div>
                  ) : (
                    teamMembers.map((member) => (
                      <button
                        key={member.id}
                        onClick={() => handleMemberSelect(member)}
                        className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 flex items-center space-x-2"
                      >
                        {member.avatar ? (
                          <img
                            src={member.avatar}
                            alt={member.name}
                            className="w-6 h-6 rounded-full"
                          />
                        ) : (
                          <div className="w-6 h-6 rounded-full bg-primary-600 flex items-center justify-center text-white text-xs">
                            {member.name?.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div className="flex-1">
                          <div className="font-medium">{member.name}</div>
                          <div className="text-xs text-gray-500">{member.email}</div>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="card">
          <p className="text-sm text-gray-600">Total Tasks</p>
          <p className="text-2xl font-bold text-gray-800 mt-1">{analytics.totalTasks}</p>
        </div>
        <div className="card">
          <p className="text-sm text-gray-600">Completed</p>
          <p className="text-2xl font-bold text-green-600 mt-1">{analytics.completedTasks}</p>
        </div>
        <div className="card">
          <p className="text-sm text-gray-600">Completion Rate</p>
          <p className="text-2xl font-bold text-primary-600 mt-1">
            {analytics.completionRate.toFixed(1)}%
          </p>
        </div>
        <div className="card">
          <p className="text-sm text-gray-600">Time Accuracy</p>
          <p className="text-2xl font-bold text-blue-600 mt-1">
            {(analytics.avgTimeAccuracy * 100).toFixed(1)}%
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h2 className="text-xl font-bold text-gray-800 mb-4">Task Status Distribution</h2>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={statusData}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                outerRadius={80}
                fill="#8884d8"
                dataKey="value"
              >
                {statusData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <h2 className="text-xl font-bold text-gray-800 mb-4">Weekly Velocity</h2>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={analytics.velocity}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="week" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="completed" stroke="#3B82F6" name="Completed Tasks" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Complexity Performance (only for member analytics) */}
      {selectedMember && analytics.complexityPerformance && Object.keys(analytics.complexityPerformance).length > 0 && (
        <div className="card">
          <h2 className="text-xl font-bold text-gray-800 mb-4">Performance by Complexity</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {Object.entries(analytics.complexityPerformance).map(([complexity, perf]) => (
              <div key={complexity} className="p-4 bg-gray-50 rounded-lg">
                <div className="text-sm text-gray-600 capitalize">{complexity}</div>
                <div className="text-2xl font-bold text-gray-800 mt-1">
                  {perf.avgHours.toFixed(1)}h
                </div>
                <div className="text-xs text-gray-500 mt-1">
                  {perf.count} completed tasks
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default Analytics

