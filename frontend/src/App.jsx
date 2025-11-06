import { useEffect } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useSelector, useDispatch } from 'react-redux'
import { loadUser } from './store/slices/authSlice'
import Layout from './components/Layout/Layout'
import Login from './pages/Auth/Login'
import Register from './pages/Auth/Register'
import Dashboard from './pages/Dashboard/Dashboard'
import Projects from './pages/Projects/Projects'
import ProjectDetail from './pages/Projects/ProjectDetail'
import Teams from './pages/Teams/Teams'
import TeamDetail from './pages/Teams/TeamDetail'
import Analytics from './pages/Analytics/Analytics'
import Profile from './pages/Profile/Profile'
import AdminLogin from './pages/Admin/AdminLogin'
import AdminDashboard from './pages/Admin/AdminDashboard'

function AppContent() {
  const dispatch = useDispatch()
  const location = useLocation()
  const { user, loading } = useSelector((state) => state.auth)

  useEffect(() => {
    // Load user from token on app initialization
    // Only load if we're not on the admin login page (to avoid conflicts)
    const token = localStorage.getItem('token')
    const isAdminLoginPage = location.pathname === '/admin/login'
    console.log('App.jsx - Token exists:', !!token, 'User exists:', !!user, 'Is admin login:', isAdminLoginPage)
    if (token && !user && !isAdminLoginPage) {
      console.log('App.jsx - Dispatching loadUser()')
      dispatch(loadUser())
    }
  }, [dispatch, user, location.pathname])
  
  // Debug logging
  useEffect(() => {
    console.log('App.jsx - User state changed:', { 
      user: user ? { email: user.email, role: user.role } : null, 
      loading 
    })
    if (user) {
      console.log('App.jsx - User email check:', user.email?.toLowerCase() === 'admin@tasknexus.com')
      console.log('App.jsx - User role check:', user.role === 'admin')
    }
  }, [user, loading])

  // Show loading spinner while checking authentication (but not for admin login page)
  const isAdminLoginPage = location.pathname === '/admin/login'
  
  if (loading && !user && !isAdminLoginPage) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
          <p className="text-gray-600 mt-4">Loading...</p>
        </div>
      </div>
    )
  }

  return (
    <Routes>
      <Route path="/login" element={!user ? <Login /> : <Navigate to="/dashboard" />} />
      <Route path="/register" element={!user ? <Register /> : <Navigate to="/dashboard" />} />
      
      {/* Admin Routes - Only accessible by admin@tasknexus.com */}
      <Route path="/admin/login" element={
        (() => {
          // Only redirect if we're done loading and user is the default admin
          const ADMIN_EMAIL = 'admin@tasknexus.com';
          if (!loading && user?.role === 'admin' && user?.email && user.email.toLowerCase() === ADMIN_EMAIL.toLowerCase()) {
            return <Navigate to="/admin/dashboard" replace />
          }
          // Always show AdminLogin if not default admin or still loading
          return <AdminLogin />
        })()
      } />
      <Route path="/admin/dashboard" element={
        loading && !user
          ? <div className="min-h-screen flex items-center justify-center bg-gray-50">
              <div className="text-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
                <p className="text-gray-600 mt-4">Loading...</p>
              </div>
            </div>
          : (() => {
              const ADMIN_EMAIL = 'admin@tasknexus.com';
              if (user && user.role === 'admin' && user.email && user.email.toLowerCase() === ADMIN_EMAIL.toLowerCase()) {
                return <AdminDashboard />
              } else {
                console.log('AdminDashboard route - Redirecting to login', {
                  hasUser: !!user,
                  userEmail: user?.email,
                  userRole: user?.role,
                  loading,
                  emailMatch: user?.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase(),
                  roleMatch: user?.role === 'admin'
                })
                return <Navigate to="/admin/login" replace />
              }
            })()
      } />

      {/* Regular App Routes */}
      <Route path="/" element={user ? <Layout /> : <Navigate to="/login" />}>
        <Route index element={<Navigate to="/dashboard" />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="projects" element={<Projects />} />
        <Route path="projects/:id" element={<ProjectDetail />} />
        <Route path="teams" element={<Teams />} />
        <Route path="teams/:id" element={<TeamDetail />} />
        <Route path="analytics" element={<Analytics />} />
        <Route path="profile" element={<Profile />} />
      </Route>
    </Routes>
  )
}

function App() {
  return <AppContent />
}

export default App

