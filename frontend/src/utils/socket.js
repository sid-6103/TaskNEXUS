import { io } from 'socket.io-client'
import { addNotification } from '../store/slices/notificationSlice'
import { updateTaskInState } from '../store/slices/taskSlice'
import toast from 'react-hot-toast'

let socket = null

export const setupSocket = (dispatch) => {
  const token = localStorage.getItem('token')
  
  if (!token) return

  socket = io('http://localhost:5001', {
    auth: { token },
    transports: ['websocket', 'polling']
  })

  socket.on('connect', () => {
    console.log('Socket connected')
  })

  socket.on('disconnect', () => {
    console.log('Socket disconnected')
  })

  socket.on('notification', (notification) => {
    dispatch(addNotification(notification))
    toast.success(notification.message, {
      duration: 5000,
      icon: '🔔',
    })
  })

  socket.on('task-created', (task) => {
    dispatch(updateTaskInState(task))
    toast.success(`New task: ${task.title}`)
  })

  socket.on('task-updated', (task) => {
    dispatch(updateTaskInState(task))
  })

  socket.on('task-status-updated', (task) => {
    dispatch(updateTaskInState(task))
  })

  socket.on('project-updated', (project) => {
    toast.success(`Project "${project.name}" updated`)
  })

  return socket
}

export const joinProject = (projectId) => {
  if (socket) {
    socket.emit('join-project', projectId)
  }
}

export const leaveProject = (projectId) => {
  if (socket) {
    socket.emit('leave-project', projectId)
  }
}

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect()
    socket = null
  }
}

export default socket

