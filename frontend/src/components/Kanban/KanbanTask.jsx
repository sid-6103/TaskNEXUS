import { format } from 'date-fns'
import { FiCalendar, FiUser, FiFlag, FiPlay } from 'react-icons/fi'
import { useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { useSelector } from 'react-redux'
import TaskCompletionModal from './TaskCompletionModal'
import TaskDetailModal from './TaskDetailModal'
import { useDispatch } from 'react-redux'
import { fetchTasks, updateTaskStatus } from '../../store/slices/taskSlice'
import toast from 'react-hot-toast'

const KanbanTask = ({ task, columnId }) => {
  const navigate = useNavigate()
  const dispatch = useDispatch()
  const { user } = useSelector((state) => state.auth)
  const [showCompletionModal, setShowCompletionModal] = useState(false)
  const [showDetailModal, setShowDetailModal] = useState(false)

  const priorityColors = {
    low: 'bg-gray-100 text-gray-600',
    medium: 'bg-blue-100 text-blue-600',
    high: 'bg-orange-100 text-orange-600',
    urgent: 'bg-red-100 text-red-600'
  }

  // Check if user is assigned to this task
  const isAssigned = task.assignedTo && (
    task.assignedTo._id?.toString() === user?._id?.toString() || 
    task.assignedTo.toString() === user?._id?.toString() ||
    task.assignedTo._id?.toString() === user?.id?.toString() ||
    task.assignedTo.toString() === user?.id?.toString()
  )

  // Check if user is team owner
  const userId = user?._id?.toString() || user?.id?.toString()
  const teamOwnerId = task.team?.owner?._id?.toString() || 
                      task.team?.owner?.toString() || 
                      task.team?.owner?._id?.toString() ||
                      task.team?.owner?.id?.toString()
  
  const isTeamOwner = userId && teamOwnerId && userId === teamOwnerId

  const handleClick = () => {
    // If task is in in-progress column and user is assigned to it, show completion modal
    if (columnId === 'in-progress' && isAssigned) {
      setShowCompletionModal(true)
    } else if (isTeamOwner && task.status === 'in-review') {
      // If team owner and task is in review, show detail modal with action buttons
      setShowDetailModal(true)
    } else if (isTeamOwner && task.status === 'done' && task.completionProof) {
      // If team owner and task is done with proof, show detail modal
      setShowDetailModal(true)
    } else {
      // Otherwise, navigate to task detail
      navigate(`/projects/${task.project?._id || task.project}/tasks/${task._id}`)
    }
  }

  const handleCompletionSuccess = (updatedTask) => {
    // Refresh tasks after successful submission
    if (task.project) {
      dispatch(fetchTasks({ projectId: task.project._id || task.project }))
    }
  }

  const handleStartTask = async (e) => {
    e.stopPropagation() // Prevent opening the modal
    
    if (task.status === 'in-progress') {
      toast.info('Task is already in progress')
      return
    }

    try {
      // Update task status to in-progress
      await dispatch(updateTaskStatus({
        taskId: task._id,
        status: 'in-progress'
      })).unwrap()
      
      // Refresh tasks to reflect the change
      if (task.project) {
        dispatch(fetchTasks({ projectId: task.project._id || task.project }))
      }
      
      toast.success('Task started!')
    } catch (error) {
      console.error('Failed to start task:', error)
      toast.error(error || 'Failed to start task')
    }
  }

  // Show "Start Task" button if task is in "todo" and user is assigned
  const showStartButton = columnId === 'todo' && isAssigned && task.status !== 'in-progress'
  
  // Show "Submit Completion" button if task is in "in-progress" and user is assigned
  const showSubmitButton = columnId === 'in-progress' && isAssigned && task.status === 'in-progress'

  return (
    <div
      onClick={handleClick}
      className="bg-white rounded-lg shadow-md p-4 cursor-pointer hover:shadow-lg transition-shadow border-l-4 border-primary-500 relative group"
    >
      {showStartButton && (
        <button
          onClick={handleStartTask}
          className="absolute top-2 right-2 bg-primary-600 text-white px-3 py-1.5 rounded-md text-xs font-medium hover:bg-primary-700 transition-colors flex items-center space-x-1 opacity-0 group-hover:opacity-100 z-10"
          title="Start Task"
        >
          <FiPlay className="w-3 h-3" />
          <span>Start</span>
        </button>
      )}
      
      <div className="flex items-start justify-between mb-2">
        <h4 className="font-semibold text-gray-800 text-sm flex-1 line-clamp-2">
          {task.title}
        </h4>
        <span className={`ml-2 px-2 py-1 rounded text-xs font-medium ${priorityColors[task.priority]}`}>
          <FiFlag className="inline mr-1" />
          {task.priority}
        </span>
      </div>

      {task.description && (
        <p className="text-xs text-gray-600 mb-3 line-clamp-2">
          {task.description}
        </p>
      )}

      <div className="flex items-center justify-between text-xs text-gray-500">
        <div className="flex items-center space-x-3">
          {task.assignedTo && (
            <div className="flex items-center">
              {task.assignedTo.avatar ? (
                <img
                  src={task.assignedTo.avatar}
                  alt={task.assignedTo.name}
                  className="w-5 h-5 rounded-full mr-1"
                />
              ) : (
                <div className="w-5 h-5 rounded-full bg-primary-600 flex items-center justify-center text-white text-xs mr-1">
                  {task.assignedTo.name?.charAt(0).toUpperCase()}
                </div>
              )}
              <span>{task.assignedTo.name}</span>
            </div>
          )}

          {task.dueDate && (
            <div className="flex items-center">
              <FiCalendar className="mr-1" />
              <span>{format(new Date(task.dueDate), 'MMM d')}</span>
            </div>
          )}
        </div>

        {task.tags && task.tags.length > 0 && (
          <div className="flex space-x-1">
            {task.tags.slice(0, 2).map((tag, index) => (
              <span
                key={index}
                className="px-2 py-0.5 bg-gray-100 text-gray-600 rounded text-xs"
              >
                {tag}
              </span>
            ))}
          </div>
        )}
      </div>

      <TaskCompletionModal
        task={task}
        isOpen={showCompletionModal}
        onClose={() => setShowCompletionModal(false)}
        onSuccess={handleCompletionSuccess}
      />

      <TaskDetailModal
        task={{ ...task, currentUser: user }}
        isOpen={showDetailModal}
        onClose={() => setShowDetailModal(false)}
        onSuccess={handleCompletionSuccess}
      />
    </div>
  )
}

export default KanbanTask

