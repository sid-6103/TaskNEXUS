import { useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { fetchProjects } from '../../store/slices/projectSlice'
import { fetchTasks } from '../../store/slices/taskSlice'
import { fetchNotifications } from '../../store/slices/notificationSlice'
import { FiBriefcase, FiCheckCircle, FiClock, FiAlertCircle } from 'react-icons/fi'
import { Link } from 'react-router-dom'

const Dashboard = () => {
  const dispatch = useDispatch()
  const { projects } = useSelector((state) => state.projects)
  const { tasks } = useSelector((state) => state.tasks)
  const { notifications } = useSelector((state) => state.notifications)
  const { user } = useSelector((state) => state.auth)

  useEffect(() => {
    dispatch(fetchProjects())
    dispatch(fetchTasks({}))
    dispatch(fetchNotifications())
  }, [dispatch])

  const stats = {
    totalProjects: projects.length,
    activeProjects: projects.filter(p => p.status === 'active').length,
    totalTasks: tasks.length,
    completedTasks: tasks.filter(t => t.status === 'done').length,
    inProgressTasks: tasks.filter(t => t.status === 'in-progress').length,
    overdueTasks: tasks.filter(t => {
      if (!t.dueDate || t.status === 'done') return false
      return new Date(t.dueDate) < new Date()
    }).length
  }

  const recentTasks = tasks
    .filter(t => {
      if (!t.assignedTo || !user) return false
      
      // Handle different formats of assignedTo and user IDs
      // assignedTo can be: populated object with _id, or just an ID string
      // user can have: _id or id property
      const assignedToId = t.assignedTo?._id?.toString() || 
                          t.assignedTo?.id?.toString() || 
                          (typeof t.assignedTo === 'string' ? t.assignedTo : null) ||
                          t.assignedTo?.toString()
      
      const userId = user?._id?.toString() || 
                    user?.id?.toString() ||
                    (typeof user === 'string' ? user : null)
      
      // Normalize both IDs to strings for comparison
      const normalizedAssignedToId = assignedToId ? String(assignedToId) : null
      const normalizedUserId = userId ? String(userId) : null
      
      return normalizedAssignedToId && normalizedUserId && normalizedAssignedToId === normalizedUserId
    })
    .slice(0, 5)

  const recentProjects = projects.slice(0, 5)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-800">Welcome back, {user?.name}!</h1>
        <p className="text-gray-600 mt-2">Here's what's happening with your projects</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Total Projects</p>
              <p className="text-2xl font-bold text-gray-800 mt-1">{stats.totalProjects}</p>
            </div>
            <FiBriefcase className="text-3xl text-primary-600" />
          </div>
        </div>

        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Completed Tasks</p>
              <p className="text-2xl font-bold text-gray-800 mt-1">{stats.completedTasks}</p>
            </div>
            <FiCheckCircle className="text-3xl text-green-600" />
          </div>
        </div>

        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">In Progress</p>
              <p className="text-2xl font-bold text-gray-800 mt-1">{stats.inProgressTasks}</p>
            </div>
            <FiClock className="text-3xl text-blue-600" />
          </div>
        </div>

        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Overdue</p>
              <p className="text-2xl font-bold text-gray-800 mt-1">{stats.overdueTasks}</p>
            </div>
            <FiAlertCircle className="text-3xl text-red-600" />
          </div>
        </div>
      </div>

      {/* Recent Tasks & Projects */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-gray-800">My Tasks</h2>
            <Link to="/projects" className="text-sm text-primary-600 hover:text-primary-700">
              View all
            </Link>
          </div>
          <div className="space-y-3">
            {recentTasks.length === 0 ? (
              <p className="text-gray-500 text-center py-4">No tasks assigned</p>
            ) : (
              recentTasks.map((task) => (
                <div
                  key={task._id}
                  className="p-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h3 className="font-medium text-gray-800">{task.title}</h3>
                      <p className="text-sm text-gray-600 mt-1">
                        {task.project?.name || 'Project'}
                      </p>
                    </div>
                    <span className={`px-2 py-1 rounded text-xs font-medium ${
                      task.status === 'done' ? 'bg-green-100 text-green-600' :
                      task.status === 'in-progress' ? 'bg-blue-100 text-blue-600' :
                      'bg-gray-100 text-gray-600'
                    }`}>
                      {task.status}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-gray-800">Recent Projects</h2>
            <Link to="/projects" className="text-sm text-primary-600 hover:text-primary-700">
              View all
            </Link>
          </div>
          <div className="space-y-3">
            {recentProjects.length === 0 ? (
              <p className="text-gray-500 text-center py-4">No projects yet</p>
            ) : (
              recentProjects.map((project) => (
                <Link
                  key={project._id}
                  to={`/projects/${project._id}`}
                  className="block p-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h3 className="font-medium text-gray-800">{project.name}</h3>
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
                    <span className={`px-2 py-1 rounded text-xs font-medium ${
                      project.status === 'active' ? 'bg-green-100 text-green-600' :
                      project.status === 'completed' ? 'bg-blue-100 text-blue-600' :
                      'bg-gray-100 text-gray-600'
                    }`}>
                      {project.status}
                    </span>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default Dashboard

