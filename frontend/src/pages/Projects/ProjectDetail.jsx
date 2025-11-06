import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useParams } from 'react-router-dom'
import { fetchProject, clearCurrentProject } from '../../store/slices/projectSlice'
import { fetchTasks, createTask } from '../../store/slices/taskSlice'
import KanbanBoard from '../../components/Kanban/KanbanBoard'
import { FiPlus, FiZap, FiCalendar, FiUser } from 'react-icons/fi'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import { joinProject } from '../../utils/socket'
import { predictTaskCompletion, suggestTaskAssignment, predictProjectEndDate } from '../../utils/aiService'

const ProjectDetail = () => {
  const { id } = useParams()
  const dispatch = useDispatch()
  const { currentProject, loading: projectLoading, error: projectError } = useSelector((state) => state.projects)
  const { tasks, loading: tasksLoading } = useSelector((state) => state.tasks)
  const { user } = useSelector((state) => state.auth)
  const [showCreateTaskModal, setShowCreateTaskModal] = useState(false)
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    priority: 'medium',
    dueDate: '',
    assignedTo: ''
  })
  const [aiLoading, setAiLoading] = useState(false)
  const [predictedDate, setPredictedDate] = useState(null)
  const [projectPrediction, setProjectPrediction] = useState(null)
  const [showProjectPrediction, setShowProjectPrediction] = useState(false)

  useEffect(() => {
    // Clear current project when navigating to a new one
    dispatch(clearCurrentProject())
    
    // Fetch project and tasks
    const loadProject = async () => {
      try {
        await dispatch(fetchProject(id)).unwrap()
        await dispatch(fetchTasks({ projectId: id })).unwrap()
        joinProject(id)
      } catch (error) {
        console.error('Error loading project:', error)
        toast.error(error || 'Failed to load project')
      }
    }
    
    loadProject()
  }, [id, dispatch])

  const handleCreateTask = async (e) => {
    e.preventDefault()
    try {
      await dispatch(createTask({
        ...formData,
        projectId: id
      })).unwrap()
      toast.success('Task created successfully!')
      setShowCreateTaskModal(false)
      setFormData({
        title: '',
        description: '',
        priority: 'medium',
        dueDate: '',
        assignedTo: ''
      })
      setPredictedDate(null)
    } catch (error) {
      toast.error(error || 'Failed to create task')
    }
  }

  const handleAIPrediction = async () => {
    if (!formData.title || !formData.description) {
      toast.error('Please enter task title and description first')
      return
    }

    setAiLoading(true)
    try {
      // Create a temporary task object for prediction
      const tempTask = {
        _id: 'temp',
        title: formData.title,
        description: formData.description,
        priority: formData.priority,
        dueDate: formData.dueDate || null
      }
      
      // For now, we'll use the AI service after creating the task
      // For prediction before creation, we'd need to modify the backend
      toast.success('AI Prediction: Task complexity and estimated hours will be calculated after creation')
      setAiLoading(false)
    } catch (error) {
      toast.error(error.message || 'Failed to get AI prediction')
      setAiLoading(false)
    }
  }

  const handleAIAssignment = async () => {
    if (!formData.title || !formData.description) {
      toast.error('Please enter task title and description first')
      return
    }

    setAiLoading(true)
    try {
      // Create a temporary task to get AI suggestion
      const tempTaskResult = await dispatch(createTask({
        ...formData,
        projectId: id,
        assignedTo: '' // Leave unassigned for AI to suggest
      })).unwrap()

      // Get AI suggestion for the created task
      const suggestion = await suggestTaskAssignment(tempTaskResult._id, id)
      
      if (suggestion.suggestedUserId) {
        // Find the suggested user name
        const suggestedUser = currentProject.members?.find(
          m => (m._id || m) === suggestion.suggestedUserId
        )
        const userName = suggestedUser?.name || 'Selected user'
        
        // Update the form with suggested assignment
        setFormData({ ...formData, assignedTo: suggestion.suggestedUserId })
        toast.success(`AI suggests assigning to: ${userName}`)
        
        // Delete the temporary task since we're just getting a suggestion
        try {
          await api.delete(`/tasks/${tempTaskResult._id}`)
        } catch (deleteError) {
          // Ignore delete errors
        }
      }
      setAiLoading(false)
    } catch (error) {
      toast.error(error.message || 'Failed to get AI assignment suggestion')
      setAiLoading(false)
    }
  }

  const handleProjectPrediction = async () => {
    setAiLoading(true)
    setShowProjectPrediction(true)
    try {
      const result = await predictProjectEndDate(id)
      setProjectPrediction(result.predictedDate)
      toast.success('Project completion date predicted!')
    } catch (error) {
      toast.error(error.message || 'Failed to predict project completion')
    } finally {
      setAiLoading(false)
    }
  }

  if (projectLoading) {
    return (
      <div className="text-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
        <p className="text-gray-500 mt-4">Loading project...</p>
      </div>
    )
  }

  if (projectError) {
    return (
      <div className="text-center py-12">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6 max-w-md mx-auto">
          <p className="text-red-800 font-semibold">Error loading project</p>
          <p className="text-red-600 mt-2">{projectError}</p>
          <button
            onClick={() => {
              dispatch(fetchProject(id))
              dispatch(fetchTasks({ projectId: id }))
            }}
            className="mt-4 btn-primary"
          >
            Retry
          </button>
        </div>
      </div>
    )
  }

  if (!currentProject) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">Project not found</p>
        <button
          onClick={() => window.history.back()}
          className="mt-4 btn-secondary"
        >
          Go Back
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-800">{currentProject.name || 'Untitled Project'}</h1>
          <p className="text-gray-600 mt-2">{currentProject.description || 'No description provided'}</p>
        </div>
        <div className="flex items-center space-x-3">
          <button
            onClick={handleProjectPrediction}
            disabled={aiLoading}
            className="btn-secondary flex items-center space-x-2 disabled:opacity-50"
            title="AI Predict Project Completion"
          >
            <FiZap className={aiLoading ? 'animate-pulse' : ''} />
            <span>AI Predict</span>
          </button>
          <button
            onClick={() => setShowCreateTaskModal(true)}
            className="btn-primary flex items-center space-x-2"
          >
            <FiPlus />
            <span>Create Task</span>
          </button>
        </div>
      </div>

      {/* AI Project Prediction Display */}
      {showProjectPrediction && projectPrediction && (
        <div className="card bg-gradient-to-r from-purple-50 to-blue-50 border-purple-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <FiZap className="text-purple-600 text-2xl" />
              <div>
                <h3 className="font-semibold text-gray-800">AI Predicted Completion Date</h3>
                <p className="text-gray-600 text-sm mt-1">
                  {new Date(projectPrediction).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric'
                  })}
                </p>
              </div>
            </div>
            <button
              onClick={() => setShowProjectPrediction(false)}
              className="text-gray-400 hover:text-gray-600"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* Project Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="card">
          <p className="text-sm text-gray-600">Total Tasks</p>
          <p className="text-2xl font-bold text-gray-800 mt-1">{tasks.length}</p>
        </div>
        <div className="card">
          <p className="text-sm text-gray-600">Completed</p>
          <p className="text-2xl font-bold text-green-600 mt-1">
            {tasks.filter(t => t.status === 'done').length}
          </p>
        </div>
        <div className="card">
          <p className="text-sm text-gray-600">In Progress</p>
          <p className="text-2xl font-bold text-blue-600 mt-1">
            {tasks.filter(t => t.status === 'in-progress').length}
          </p>
        </div>
        <div className="card">
          <p className="text-sm text-gray-600">Progress</p>
          <p className="text-2xl font-bold text-primary-600 mt-1">
            {currentProject.progress || 0}%
          </p>
        </div>
      </div>

      {/* Kanban Board */}
      <div className="card">
        <h2 className="text-xl font-bold text-gray-800 mb-4">Kanban Board</h2>
        {tasksLoading ? (
          <div className="text-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mx-auto"></div>
            <p className="text-gray-500 mt-2">Loading tasks...</p>
          </div>
        ) : tasks.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-gray-500 mb-4">No tasks yet. Create your first task to get started!</p>
            <button
              onClick={() => setShowCreateTaskModal(true)}
              className="btn-primary"
            >
              Create First Task
            </button>
          </div>
        ) : (
          <KanbanBoard tasks={tasks} projectId={id} />
        )}
      </div>

      {/* Create Task Modal */}
      {showCreateTaskModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl p-6 w-full max-w-md">
            <h2 className="text-2xl font-bold text-gray-800 mb-4">Create New Task</h2>
            <form onSubmit={handleCreateTask} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Task Title
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  required
                  className="input"
                  placeholder="Enter task title"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Description
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="input"
                  rows="3"
                  placeholder="Enter task description"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Priority
                  </label>
                  <select
                    value={formData.priority}
                    onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                    className="input"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Due Date
                  </label>
                  <input
                    type="date"
                    value={formData.dueDate}
                    onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                    className="input"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-sm font-medium text-gray-700">
                    Assign To
                  </label>
                  <button
                    type="button"
                    onClick={handleAIAssignment}
                    disabled={aiLoading || !formData.title || !formData.description}
                    className="text-xs text-primary-600 hover:text-primary-700 flex items-center space-x-1 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <FiZap className={aiLoading ? 'animate-pulse' : ''} />
                    <span>AI Suggest</span>
                  </button>
                </div>
                <select
                  value={formData.assignedTo}
                  onChange={(e) => setFormData({ ...formData, assignedTo: e.target.value })}
                  className="input"
                >
                  <option value="">Unassigned</option>
                  {currentProject.members?.map((member) => (
                    <option key={member._id || member} value={member._id || member}>
                      {member.name || member}
                    </option>
                  ))}
                </select>
              </div>

              {predictedDate && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                  <div className="flex items-center space-x-2 text-blue-800">
                    <FiCalendar />
                    <span className="text-sm font-medium">AI Predicted Completion:</span>
                  </div>
                  <p className="text-blue-700 text-sm mt-1">
                    {new Date(predictedDate).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric'
                    })}
                  </p>
                </div>
              )}

              <div className="flex space-x-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowCreateTaskModal(false)}
                  className="btn-secondary flex-1"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary flex-1">
                  Create Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default ProjectDetail

