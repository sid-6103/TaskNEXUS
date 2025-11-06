import { useState } from 'react'
import { FiX, FiUpload, FiFile, FiTrash2 } from 'react-icons/fi'
import api from '../../utils/api'
import toast from 'react-hot-toast'

const TaskCompletionModal = ({ task, isOpen, onClose, onSuccess }) => {
  const [files, setFiles] = useState([])
  const [uploadedFiles, setUploadedFiles] = useState([])
  const [notes, setNotes] = useState('')
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)

  if (!isOpen) return null

  const handleFileSelect = (e) => {
    const selectedFiles = Array.from(e.target.files)
    setFiles([...files, ...selectedFiles])
  }

  const removeFile = (index) => {
    setFiles(files.filter((_, i) => i !== index))
  }

  const removeUploadedFile = (index) => {
    setUploadedFiles(uploadedFiles.filter((_, i) => i !== index))
  }

  const uploadFiles = async () => {
    if (files.length === 0) return []

    setUploading(true)
    const uploaded = []

    try {
      // Convert files to base64 format
      for (const file of files) {
        const reader = new FileReader()
        const promise = new Promise((resolve, reject) => {
          reader.onload = () => {
            uploaded.push({
              url: reader.result, // Base64 data URL
              fileName: file.name,
              fileType: file.type,
              fileSize: file.size
            })
            resolve()
          }
          reader.onerror = reject
          reader.readAsDataURL(file)
        })
        await promise
      }

      setUploadedFiles([...uploadedFiles, ...uploaded])
      setFiles([])
      toast.success('Files prepared successfully')
    } catch (error) {
      console.error('File processing error:', error)
      toast.error('Failed to process files')
    } finally {
      setUploading(false)
    }

    return uploaded
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    
    // Validate that at least one file is uploaded
    if (files.length === 0 && uploadedFiles.length === 0) {
      toast.error('Please upload at least one file as proof of completion')
      return
    }

    // Validate task ID
    if (!task || !task._id) {
      toast.error('Task information is missing. Please refresh and try again.')
      return
    }

    setLoading(true)

    try {
      // Upload files if any
      let allUploadedFiles = [...uploadedFiles]
      if (files.length > 0) {
        const newUploaded = await uploadFiles()
        allUploadedFiles = [...allUploadedFiles, ...newUploaded]
      }

      // Ensure we have at least one file after processing
      if (allUploadedFiles.length === 0) {
        toast.error('Please upload at least one file as proof of completion')
        setLoading(false)
        return
      }

      console.log('Submitting task completion:', {
        taskId: task._id,
        taskStatus: task.status,
        filesCount: allUploadedFiles.length,
        notesLength: notes?.length || 0
      })

      // Validate task ID format
      if (!task._id || typeof task._id !== 'string') {
        toast.error('Invalid task ID. Please refresh and try again.')
        setLoading(false)
        return
      }

      // Submit task completion (files are already in base64 format)
      const payload = {
        files: allUploadedFiles,
        notes: notes || ''
      }
      
      console.log('Request payload:', {
        filesCount: payload.files.length,
        firstFileSize: payload.files[0]?.url?.length || 0,
        notesLength: payload.notes.length
      })

      const response = await api.post(`/tasks/${task._id}/complete`, payload, {
        timeout: 60000, // 60 second timeout for large file uploads
        headers: {
          'Content-Type': 'application/json'
        }
      })

      toast.success(response.data.message || 'Task completion submitted successfully!')
      onSuccess(response.data.task)
      onClose()
      
      // Reset form
      setFiles([])
      setUploadedFiles([])
      setNotes('')
    } catch (error) {
      console.error('Submit completion error:', error)
      console.error('Error response:', error.response?.data)
      console.error('Error status:', error.response?.status)
      console.error('Error config:', error.config)
      
      let errorMessage = 'Failed to submit task completion'
      
      if (error.response) {
        // Server responded with error status
        const status = error.response.status
        const data = error.response.data || {}
        
        // Try multiple ways to extract error message
        errorMessage = data.message || 
                      data.error || 
                      data.msg ||
                      (typeof data === 'string' ? data : null) ||
                      `Request failed with status ${status}`
        
        // Status-specific default messages
        if (!data.message && !data.error && !data.msg) {
          switch (status) {
            case 400:
              errorMessage = 'Invalid request. Please check your input.'
              break
            case 401:
              errorMessage = 'You are not authorized. Please log in again.'
              break
            case 403:
              errorMessage = 'You are not authorized to perform this action.'
              break
            case 404:
              errorMessage = 'Task not found.'
              break
            case 413:
              errorMessage = 'File size too large. Please use smaller files.'
              break
            case 500:
              errorMessage = 'Server error. Please try again later.'
              break
            default:
              errorMessage = `Request failed with status ${status}`
          }
        }
        
        console.error('Error details:', {
          status,
          data,
          extractedMessage: errorMessage
        })
      } else if (error.request) {
        // Request was made but no response received
        errorMessage = 'No response from server. Please check your connection.'
        console.error('Network error:', error.request)
      } else {
        // Error setting up the request
        errorMessage = error.message || 'An error occurred while submitting.'
        console.error('Request setup error:', error)
      }
      
      toast.error(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i]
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
        className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 bg-white border-b px-6 py-4 flex items-center justify-between z-10">
          <h2 className="text-2xl font-bold text-gray-800">Submit Task Completion</h2>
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

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          <div>
            <h3 className="text-lg font-semibold text-gray-800 mb-2">{task.title}</h3>
            {task.description && (
              <p className="text-gray-600 text-sm">{task.description}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Upload Proof of Completion
            </label>
            <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
              <input
                type="file"
                id="file-upload"
                multiple
                onChange={handleFileSelect}
                className="hidden"
                accept="image/*,application/pdf,.doc,.docx,.txt"
              />
              <label
                htmlFor="file-upload"
                className="cursor-pointer flex flex-col items-center"
              >
                <FiUpload className="w-8 h-8 text-gray-400 mb-2" />
                <span className="text-sm text-gray-600">
                  Click to upload files or drag and drop
                </span>
                <span className="text-xs text-gray-500 mt-1">
                  Images, PDF, DOC, DOCX, TXT (Max 10MB per file)
                </span>
              </label>
            </div>

            {/* Selected files (not yet uploaded) */}
            {files.length > 0 && (
              <div className="mt-4 space-y-2">
                <p className="text-sm font-medium text-gray-700">Selected Files:</p>
                {files.map((file, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between bg-gray-50 p-3 rounded-lg"
                  >
                    <div className="flex items-center space-x-2">
                      <FiFile className="text-gray-400" />
                      <span className="text-sm text-gray-700">{file.name}</span>
                      <span className="text-xs text-gray-500">
                        ({formatFileSize(file.size)})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFile(index)}
                      className="text-red-500 hover:text-red-700"
                    >
                      <FiTrash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Uploaded files */}
            {uploadedFiles.length > 0 && (
              <div className="mt-4 space-y-2">
                <p className="text-sm font-medium text-gray-700">Uploaded Files:</p>
                {uploadedFiles.map((file, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between bg-green-50 p-3 rounded-lg"
                  >
                    <div className="flex items-center space-x-2">
                      <FiFile className="text-green-600" />
                      <span className="text-sm text-gray-700">{file.fileName}</span>
                      {file.fileSize && (
                        <span className="text-xs text-gray-500">
                          ({formatFileSize(file.fileSize)})
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeUploadedFile(index)}
                      className="text-red-500 hover:text-red-700"
                    >
                      <FiTrash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Additional Notes (Optional)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={4}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              placeholder="Add any additional notes about the task completion..."
            />
          </div>

          <div className="flex items-center justify-end space-x-3 pt-4 border-t">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onClose()
              }}
              className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || uploading || (files.length === 0 && uploadedFiles.length === 0)}
              className="px-6 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
            >
              {loading ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  <span>Submitting...</span>
                </>
              ) : uploading ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  <span>Uploading...</span>
                </>
              ) : (
                <span>Submit Completion</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default TaskCompletionModal

