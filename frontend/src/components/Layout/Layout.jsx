import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'
import Header from './Header'
import AIAssistant from '../AIAssistant/AIAssistant'
import { useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { setupSocket } from '../../utils/socket'

const Layout = () => {
  const dispatch = useDispatch()
  const { user } = useSelector((state) => state.auth)

  useEffect(() => {
    // Only setup socket if user is loaded
    if (user) {
      setupSocket(dispatch)
    }
  }, [dispatch, user])

  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header />
        <main className="flex-1 overflow-y-auto p-6">
          <Outlet />
        </main>
      </div>
      <AIAssistant />
    </div>
  )
}

export default Layout

