import { NavLink } from 'react-router-dom'
import { 
  FiHome, 
  FiBriefcase, 
  FiUsers, 
  FiBarChart2,
  FiUser 
} from 'react-icons/fi'

const Sidebar = () => {
  const navItems = [
    { path: '/dashboard', icon: FiHome, label: 'Dashboard' },
    { path: '/projects', icon: FiBriefcase, label: 'Projects' },
    { path: '/teams', icon: FiUsers, label: 'Teams' },
    { path: '/analytics', icon: FiBarChart2, label: 'Analytics' },
    { path: '/profile', icon: FiUser, label: 'Profile' },
  ]

  return (
    <aside className="w-64 bg-white shadow-lg">
      <div className="p-6">
        <h1 className="text-2xl font-bold text-primary-600">TaskNexus</h1>
        <p className="text-sm text-gray-500 mt-1">AI-Powered Task Management</p>
      </div>
      
      <nav className="mt-6">
        {navItems.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `flex items-center px-6 py-3 text-gray-700 hover:bg-primary-50 hover:text-primary-600 transition-colors ${
                  isActive ? 'bg-primary-50 text-primary-600 border-r-4 border-primary-600' : ''
                }`
              }
            >
              <Icon className="mr-3 text-xl" />
              <span>{item.label}</span>
            </NavLink>
          )
        })}
      </nav>
    </aside>
  )
}

export default Sidebar

