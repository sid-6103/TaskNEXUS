import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { setUser } from '../../store/slices/authSlice'
import api from '../../utils/api'
import toast from 'react-hot-toast'
import { FiLock, FiMail, FiShield } from 'react-icons/fi'

const AdminLogin = () => {
  const navigate = useNavigate()
  const dispatch = useDispatch()
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  })
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)

    try {
      console.log('Attempting admin login with:', formData.email)
      const response = await api.post('/auth/admin/login', formData)
      
      console.log('Login response:', response.data)
      
      // Store token
      localStorage.setItem('token', response.data.token)
      console.log('Token stored in localStorage')
      
      // Verify user data from response
      const user = response.data.user
      console.log('User from response:', user)
      console.log('User email:', user?.email)
      console.log('User role:', user?.role)
      console.log('Role check:', user?.role === 'admin')
      
      // Only allow admin@tasknexus.com to access admin panel
      const ADMIN_EMAIL = 'admin@tasknexus.com';
      if (user && user.role === 'admin' && user.email && user.email.toLowerCase() === ADMIN_EMAIL.toLowerCase()) {
        console.log('All checks passed, storing user and redirecting')
        
        // Store user directly in Redux state from the response
        // This avoids the need to call loadUser() which might fail
        dispatch(setUser({
          user: {
            _id: user.id,
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            avatar: user.avatar
          },
          token: response.data.token
        }))
        
        toast.success('Admin login successful!')
        
        // Navigate to admin dashboard
        setTimeout(() => {
          console.log('Navigating to admin dashboard via React Router')
          navigate('/admin/dashboard', { replace: true })
        }, 100)
      } else {
        console.error('Access denied - checks failed', {
          hasUser: !!user,
          role: user?.role,
          email: user?.email
        })
        toast.error('Access denied. Admin privileges required.')
        localStorage.removeItem('token')
      }
    } catch (error) {
      console.error('Login error:', error)
      console.error('Error response:', error.response?.data)
      console.error('Error status:', error.response?.status)
      console.error('Error message:', error.message)
      
      let errorMessage = 'Login failed'
      
      if (error.code === 'ECONNREFUSED' || error.message?.includes('Network Error') || error.message?.includes('Failed to fetch')) {
        errorMessage = 'Cannot connect to server. Please ensure the backend server is running on port 5001.'
      } else if (error.response?.status === 401) {
        errorMessage = error.response?.data?.message || 'Invalid credentials. Please check your email and password.'
      } else if (error.response?.status === 403) {
        errorMessage = error.response?.data?.message || 'Access denied. Admin privileges required.'
      } else if (error.response?.status === 503) {
        errorMessage = 'Database connection not available. Please wait a moment and try again.'
      } else if (error.response?.data?.message) {
        errorMessage = error.response.data.message
      } else if (error.message) {
        errorMessage = error.message
      }
      
      toast.error(errorMessage)
      
      localStorage.removeItem('token')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-600 to-primary-800 flex items-center justify-center p-4">
      <div className="max-w-md w-full">
        <div className="bg-white rounded-lg shadow-2xl p-8">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-primary-600 rounded-full mb-4">
              <FiShield className="text-white text-2xl" />
            </div>
            <h1 className="text-3xl font-bold text-gray-800">Admin Panel</h1>
            <p className="text-gray-600 mt-2">Boss Admin Login</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Admin Email Address
              </label>
              <div className="relative">
                <FiMail className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  required
                  className="input pl-10"
                  placeholder="admin@tasknexus.com"
                />
              </div>
              <p className="text-xs text-gray-500 mt-1">
                Only admin@tasknexus.com can access the admin panel
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Password
              </label>
              <div className="relative">
                <FiLock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                <input
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  required
                  className="input pl-10"
                  placeholder="Enter password"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full btn-primary py-3 text-lg disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Logging in...' : 'Login to Admin Panel'}
            </button>
          </form>

          <div className="mt-6 text-center">
            <button
              onClick={() => navigate('/login')}
              className="text-sm text-primary-600 hover:text-primary-700"
            >
              Back to Regular Login
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default AdminLogin

