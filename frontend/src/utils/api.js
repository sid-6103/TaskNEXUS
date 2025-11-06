import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
})

// Add token to requests
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    } else {
      console.warn('API request made without token:', config.url)
    }
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// Handle 401 errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const errorMessage = error.response?.data?.message || 'Not authorized'
      console.error('401 Unauthorized:', errorMessage, 'URL:', error.config?.url)
      
      // Only remove token and redirect if we're not already on a login page
      const currentPath = window.location.pathname
      if (!currentPath.includes('/login') && !currentPath.includes('/register')) {
        // Check if token exists - if not, it means user needs to login
        const token = localStorage.getItem('token')
        if (!token) {
          console.warn('No token found in localStorage, user needs to login')
        } else {
          console.warn('Token exists but request failed - token may be invalid or expired')
          // Only remove token if it's clearly invalid (not just missing)
          if (errorMessage.includes('token failed') || errorMessage.includes('token expired')) {
            localStorage.removeItem('token')
          }
        }
      }
    }
    return Promise.reject(error)
  }
)

export default api

