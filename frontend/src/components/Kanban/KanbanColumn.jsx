import KanbanTask from './KanbanTask'

const KanbanColumn = ({ columnId, title, color, tasks, onMoveTask }) => {
  const colorClasses = {
    gray: 'bg-gray-100 border-gray-300',
    blue: 'bg-blue-50 border-blue-300',
    yellow: 'bg-yellow-50 border-yellow-300',
    green: 'bg-green-50 border-green-300'
  }

  return (
    <div className="flex-shrink-0 w-80">
      <div className={`rounded-lg border-2 ${colorClasses[color]} p-4`}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-gray-800">{title}</h3>
          <span className="bg-white px-2 py-1 rounded-full text-sm font-medium text-gray-600">
            {tasks.length}
          </span>
        </div>

        <div className="min-h-[400px] space-y-3">
          {tasks
            .filter(task => task && (task._id || task.id))
            .map((task) => {
              const taskId = task._id || task.id
              if (!taskId) return null
              
              return (
                <KanbanTask
                  key={String(taskId)}
                  task={task}
                  columnId={columnId}
                  currentStatus={columnId}
                  onMoveTask={onMoveTask}
                />
              )
            })
            .filter(Boolean)
          }
          
          {tasks.length === 0 && (
            <div className="text-center py-8 text-gray-400 text-sm">
              No tasks in this column
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default KanbanColumn

