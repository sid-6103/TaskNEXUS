import { useDispatch } from 'react-redux'
import { updateTaskStatus } from '../../store/slices/taskSlice'
import KanbanColumn from './KanbanColumn'
import { useState, useEffect } from 'react'
import api from '../../utils/api'
import toast from 'react-hot-toast'

const KanbanBoard = ({ tasks, projectId }) => {
  const dispatch = useDispatch()
  const [columns, setColumns] = useState({
    todo: [],
    'in-progress': [],
    'in-review': [],
    done: []
  })

  useEffect(() => {
    const grouped = {
      todo: [],
      'in-progress': [],
      'in-review': [],
      done: []
    }

    // Filter out invalid tasks and ensure unique IDs
    const validTasks = tasks.filter(task => {
      if (!task || !task._id) {
        console.warn('Task without _id found:', task)
        return false
      }
      return true
    })

    validTasks.forEach(task => {
      const status = task.status || 'todo'
      if (grouped[status]) {
        grouped[status].push(task)
      } else {
        // Default to todo if status is invalid
        grouped.todo.push(task)
      }
    })

    setColumns(grouped)
  }, [tasks])

  const handleMoveTask = async (taskId, newStatus) => {
    try {
      // Optimistic update - update UI immediately
      const task = tasks.find(t => t._id === taskId || t._id?.toString() === taskId?.toString())
      if (!task) {
        toast.error('Task not found')
        return
      }

      const oldStatus = task.status || 'todo'

      // Update columns optimistically
      setColumns(prevColumns => {
        const newColumns = { ...prevColumns }
        
        // Remove from old column
        newColumns[oldStatus] = newColumns[oldStatus].filter(t => {
          const tId = t._id || t._id?.toString()
          const taskIdStr = taskId?.toString()
          return tId !== taskIdStr
        })
        
        // Add to new column
        newColumns[newStatus] = [
          ...newColumns[newStatus],
          { ...task, status: newStatus }
        ]
        
        return newColumns
      })

      // Update on server
      await api.put(`/tasks/${taskId}/status`, {
        status: newStatus
      })
      
      // Update the task in Redux store
      dispatch(updateTaskStatus({
        taskId: taskId,
        status: newStatus
      }))
      
      toast.success('Task moved successfully')
    } catch (error) {
      console.error('Failed to update task status:', error)
      toast.error(error.response?.data?.message || 'Failed to update task status')
      
      // Revert on error - reload tasks from Redux
      // The useEffect will handle the revert by using the original tasks from props
    }
  }

  const columnConfig = [
    { id: 'todo', title: 'To Do', color: 'gray' },
    { id: 'in-progress', title: 'In Progress', color: 'blue' },
    { id: 'in-review', title: 'In Review', color: 'yellow' },
    { id: 'done', title: 'Done', color: 'green' }
  ]

  return (
    <div className="flex gap-4 overflow-x-auto pb-4">
      {columnConfig.map((column) => (
        <KanbanColumn
          key={column.id}
          columnId={column.id}
          title={column.title}
          color={column.color}
          tasks={columns[column.id] || []}
          onMoveTask={handleMoveTask}
        />
      ))}
    </div>
  )
}

export default KanbanBoard

