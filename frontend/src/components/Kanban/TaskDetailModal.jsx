import { FiX, FiFile, FiDownload, FiUser, FiCalendar, FiCheckCircle, FiCheck, FiXCircle } from 'react-icons/fi'
import { format } from 'date-fns'
import { useState } from 'react'
import { useDispatch } from 'react-redux'
import { fetchTasks, updateTaskStatus } from '../../store/slices/taskSlice'
import api from '../../utils/api'
import toast from 'react-hot-toast'

const TaskDetailModal = ({ task, isOpen, onClose, onSuccess }) => {
  const dispatch = useDispatch()
  const [loading, setLoading] = useState(false)
  const [showRequestChanges, setShowRequestChanges] = useState(false)
  const [remarks, setRemarks] = useState('')
  
  if (!isOpen || !task) return null

  // Check if current user is team owner
  const currentUserId = task.currentUser?._id?.toString() || task.currentUser?.id?.toString()
  const teamOwnerId = task.team?.owner?._id?.toString() || 
                      task.team?.owner?.toString() || 
                      task.team?.owner?._id?.toString() ||
                      task.team?.owner?.id?.toString()

  const isTeamOwner = currentUserId && teamOwnerId && currentUserId === teamOwnerId
  const hasCompletionProof = task.completionProof && task.completionProof.files && task.completionProof.files.length > 0

  const handleDownload = (file) => {
    if (file.url) {
      // If it's a base64 data URL, create a download link
      if (file.url.startsWith('data:')) {
        const link = document.createElement('a')
        link.href = file.url
        link.download = file.fileName || 'proof-file'
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
      } else {
        // If it's a regular URL, open in new tab
        window.open(file.url, '_blank')
      }
    }
  }

  const formatFileSize = (bytes) => {
    if (!bytes) return 'Unknown size'
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i]
  }

  const handleCompleteTask = async () => {
    if (!window.confirm('Are you sure you want to mark this task as completed?')) {
      return
    }

    setLoading(true)
    try {
      await dispatch(updateTaskStatus({
        taskId: task._id,
        status: 'done'
      })).unwrap()

      // Refresh tasks
      if (task.project) {
        dispatch(fetchTasks({ projectId: task.project._id || task.project }))
      }

      toast.success('Task marked as completed!')
      if (onSuccess) onSuccess()
      onClose()
    } catch (error) {
      console.error('Failed to complete task:', error)
      toast.error(error || 'Failed to complete task')
    } finally {
      setLoading(false)
    }
  }

  const handleRequestChanges = async () => {
    if (!remarks.trim()) {
      toast.error('Please provide remarks for the requested changes')
      return
    }

    setLoading(true)
    try {
      const response = await api.post(`/tasks/${task._id}/request-changes`, {
        remarks: remarks.trim()
      })

      // Refresh tasks
      if (task.project) {
        dispatch(fetchTasks({ projectId: task.project._id || task.project }))
      }

      toast.success('Changes requested. Task moved back to in-progress.')
      setShowRequestChanges(false)
      setRemarks('')
      if (onSuccess) onSuccess()
      onClose()
    } catch (error) {
      console.error('Failed to request changes:', error)
      toast.error(error.response?.data?.message || 'Failed to request changes')
    } finally {
      setLoading(false)
    }
  }

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget) {
      onClose()
    }
  }

  return (
    <div 
      className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
      onClick={handleBackdropClick}
    >
      <div 
        className="bg-white rounded-lg shadow-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 bg-white border-b px-6 py-4 flex items-center justify-between z-10">
          <h2 className="text-2xl font-bold text-gray-800">Task Details</h2>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onClose()
            }}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <FiX className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Task Basic Info */}
          <div>
            <h3 className="text-xl font-semibold text-gray-800 mb-2">{task.title}</h3>
            {task.description && (
              <p className="text-gray-600">{task.description}</p>
            )}
          </div>

          {/* Task Metadata */}
          <div className="grid grid-cols-2 gap-4">
            <div className="flex items-center space-x-2 text-sm text-gray-600">
              <FiUser />
              <span>
                <strong>Assigned to:</strong> {task.assignedTo?.name || 'Unassigned'}
              </span>
            </div>
            {task.dueDate && (
              <div className="flex items-center space-x-2 text-sm text-gray-600">
                <FiCalendar />
                <span>
                  <strong>Due:</strong> {format(new Date(task.dueDate), 'MMM d, yyyy')}
                </span>
              </div>
            )}
            <div className="flex items-center space-x-2 text-sm text-gray-600">
              <span>
                <strong>Status:</strong> <span className="capitalize">{task.status}</span>
              </span>
            </div>
            <div className="flex items-center space-x-2 text-sm text-gray-600">
              <span>
                <strong>Priority:</strong> <span className="capitalize">{task.priority}</span>
              </span>
            </div>
          </div>

          {/* Completion Proof Section - Only visible to team owner */}
          {isTeamOwner && hasCompletionProof && (
            <div className="border-t pt-6">
              <div className="flex items-center space-x-2 mb-4">
                <FiCheckCircle className="text-green-600 text-xl" />
                <h3 className="text-lg font-semibold text-gray-800">Completion Proof</h3>
              </div>

              {task.completionProof.submittedBy && (
                <div className="mb-4 p-3 bg-blue-50 rounded-lg">
                  <p className="text-sm text-gray-700">
                    <strong>Submitted by:</strong> {task.completionProof.submittedBy?.name || 'Unknown'} on{' '}
                    {task.completionProof.submittedAt
                      ? format(new Date(task.completionProof.submittedAt), 'MMM d, yyyy h:mm a')
                      : 'Unknown date'}
                  </p>
                </div>
              )}

              {task.completionProof.notes && (
                <div className="mb-4 p-3 bg-gray-50 rounded-lg">
                  <p className="text-sm font-medium text-gray-700 mb-1">Notes:</p>
                  <p className="text-sm text-gray-600">{task.completionProof.notes}</p>
                </div>
              )}

              {task.completionProof.reviewRemarks && (
                <div className="mb-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                  <p className="text-sm font-medium text-yellow-800 mb-1">
                    Review Remarks (from {task.completionProof.reviewedBy?.name || 'Team Owner'}):
                  </p>
                  <p className="text-sm text-yellow-700">{task.completionProof.reviewRemarks}</p>
                  {task.completionProof.reviewedAt && (
                    <p className="text-xs text-yellow-600 mt-1">
                      Reviewed on: {format(new Date(task.completionProof.reviewedAt), 'MMM d, yyyy h:mm a')}
                    </p>
                  )}
                </div>
              )}

              {task.completionProof.files && task.completionProof.files.length > 0 && (
                <div>
                  <p className="text-sm font-medium text-gray-700 mb-3">Proof Files:</p>
                  <div className="space-y-2">
                    {task.completionProof.files.map((file, index) => (
                      <div
                        key={index}
                        className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                      >
                        <div className="flex items-center space-x-3 flex-1">
                          <FiFile className="text-gray-400 text-xl" />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-gray-800 truncate">
                              {file.fileName || `File ${index + 1}`}
                            </p>
                            {file.fileSize && (
                              <p className="text-xs text-gray-500">
                                {formatFileSize(file.fileSize)}
                              </p>
                            )}
                            {file.fileType && (
                              <p className="text-xs text-gray-500">
                                {file.fileType}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center space-x-2">
                          {file.url && (
                            <>
                              {file.url.startsWith('data:image/') && (
                                <img
                                  src={file.url}
                                  alt={file.fileName}
                                  className="w-16 h-16 object-cover rounded cursor-pointer hover:opacity-75"
                                  onClick={() => window.open(file.url, '_blank')}
                                />
                              )}
                              <button
                                onClick={() => handleDownload(file)}
                                className="p-2 text-primary-600 hover:text-primary-700 hover:bg-primary-50 rounded transition-colors"
                                title="Download file"
                              >
                                <FiDownload className="w-5 h-5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Show message if no completion proof yet */}
          {isTeamOwner && task.status === 'in-review' && !hasCompletionProof && (
            <div className="border-t pt-6">
              <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                <p className="text-sm text-yellow-800">
                  This task is in review but no completion proof has been submitted yet.
                </p>
              </div>
            </div>
          )}

          {/* Request Changes Form - Only visible when team owner clicks "Request Changes" */}
          {isTeamOwner && task.status === 'in-review' && showRequestChanges && (
            <div className="border-t pt-6">
              <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                <h4 className="text-sm font-semibold text-gray-800 mb-2">Request Changes</h4>
                <textarea
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  rows={4}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 mb-3"
                  placeholder="Please provide remarks about what changes are needed..."
                />
                <div className="flex items-center space-x-2">
                  <button
                    onClick={handleRequestChanges}
                    disabled={loading || !remarks.trim()}
                    className="px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {loading ? 'Submitting...' : 'Submit Request'}
                  </button>
                  <button
                    onClick={() => {
                      setShowRequestChanges(false)
                      setRemarks('')
                    }}
                    className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="sticky bottom-0 bg-white border-t px-6 py-4 flex justify-between items-center">
          <div>
            {isTeamOwner && task.status === 'in-review' && !showRequestChanges && (
              <button
                type="button"
                onClick={() => setShowRequestChanges(true)}
                className="px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 transition-colors flex items-center space-x-2"
              >
                <FiXCircle className="w-4 h-4" />
                <span>Request Changes</span>
              </button>
            )}
          </div>
          <div className="flex items-center space-x-3">
            {isTeamOwner && task.status === 'in-review' && !showRequestChanges && (
              <button
                type="button"
                onClick={handleCompleteTask}
                disabled={loading}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
              >
                <FiCheck className="w-4 h-4" />
                <span>{loading ? 'Processing...' : 'Complete Task'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onClose()
              }}
              className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default TaskDetailModal

