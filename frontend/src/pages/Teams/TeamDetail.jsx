import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useParams, Link } from 'react-router-dom'
import { fetchTeam, inviteMember, clearCurrentTeam, updateMemberRole, removeMember } from '../../store/slices/teamSlice'
import { FiUser, FiMail, FiPlus, FiX, FiBriefcase, FiMoreVertical, FiTrash2, FiEdit2 } from 'react-icons/fi'
import toast from 'react-hot-toast'

const TeamDetail = () => {
  const { id } = useParams()
  const dispatch = useDispatch()
  const { currentTeam, loading: teamLoading, error: teamError } = useSelector((state) => state.teams)
  const { user } = useSelector((state) => state.auth)
  const [showInviteModal, setShowInviteModal] = useState(false)
  const [inviteData, setInviteData] = useState({
    email: '',
    role: 'member'
  })
  const [editingMember, setEditingMember] = useState(null)
  const [showMemberMenu, setShowMemberMenu] = useState(null)

  useEffect(() => {
    // Clear current team when navigating to a new one
    dispatch(clearCurrentTeam())
    
    // Fetch team data
    const loadTeam = async () => {
      try {
        await dispatch(fetchTeam(id)).unwrap()
      } catch (error) {
        console.error('Error loading team:', error)
        toast.error(error || 'Failed to load team')
      }
    }
    
    loadTeam()
  }, [id, dispatch])

  // Close member menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (showMemberMenu && !event.target.closest('.member-menu-container')) {
        setShowMemberMenu(null)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [showMemberMenu])

  const handleInvite = async (e) => {
    e.preventDefault()
    try {
      await dispatch(inviteMember({ teamId: id, ...inviteData })).unwrap()
      toast.success('Member invited successfully!')
      setShowInviteModal(false)
      setInviteData({
        email: '',
        role: 'member'
      })
      // Refresh team data to show the new member
      await dispatch(fetchTeam(id))
    } catch (error) {
      toast.error(error || 'Failed to invite member')
    }
  }

  const handleRemoveMember = async (userId) => {
    if (!window.confirm('Are you sure you want to remove this member from the team?')) {
      return
    }
    
    try {
      await dispatch(removeMember({ teamId: id, userId })).unwrap()
      toast.success('Member removed successfully!')
      setShowMemberMenu(null)
      // Refresh team data
      await dispatch(fetchTeam(id))
    } catch (error) {
      toast.error(error || 'Failed to remove member')
    }
  }

  const handleUpdateRole = async (userId, newRole) => {
    try {
      await dispatch(updateMemberRole({ teamId: id, userId, role: newRole })).unwrap()
      toast.success('Member role updated successfully!')
      setEditingMember(null)
      setShowMemberMenu(null)
      // Refresh team data
      await dispatch(fetchTeam(id))
    } catch (error) {
      toast.error(error || 'Failed to update member role')
    }
  }

  // Check loading and error states
  if (teamLoading) {
    return (
      <div className="text-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
        <p className="text-gray-500 mt-4">Loading team...</p>
      </div>
    )
  }

  if (teamError) {
    return (
      <div className="text-center py-12">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6 max-w-md mx-auto">
          <p className="text-red-800 font-semibold">Error loading team</p>
          <p className="text-red-600 mt-2">{teamError}</p>
          <button
            onClick={() => dispatch(fetchTeam(id))}
            className="mt-4 btn-primary"
          >
            Retry
          </button>
        </div>
      </div>
    )
  }

  if (!currentTeam) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">Team not found</p>
        <button
          onClick={() => window.history.back()}
          className="mt-4 btn-secondary"
        >
          Go Back
        </button>
      </div>
    )
  }

  // Check permissions - normalize IDs for comparison
  const isAdmin = user?.role === 'admin'
  
  // Get normalized user ID (handle both _id and id fields)
  const userId = user?._id || user?.id
  const userIdString = userId?.toString()
  
  // Get normalized owner ID (handle both populated object and ID string)
  const ownerId = currentTeam.owner?._id || currentTeam.owner
  const ownerIdString = ownerId?.toString()
  
  // Check if current user is the owner
  const isOwner = ownerIdString && userIdString && ownerIdString === userIdString
  
  // Debug logging (remove in production)
  if (process.env.NODE_ENV === 'development') {
    console.log('Team Detail Debug:', {
      userId: userIdString,
      ownerId: ownerIdString,
      isOwner,
      user: user,
      teamOwner: currentTeam.owner
    })
  }
  
  // Check if current user is a manager
  const isManager = currentTeam.members?.some(m => {
    const memberUserId = m.user?._id || m.user
    const memberUserIdString = memberUserId?.toString()
    return memberUserIdString === userIdString && m.role === 'manager'
  })
  
  const canInvite = isAdmin || isOwner || isManager
  const canManageMembers = isOwner || isAdmin // Only owners and admins can manage members

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
      <div>
          <h1 className="text-3xl font-bold text-gray-800">{currentTeam.name || 'Untitled Team'}</h1>
          <p className="text-gray-600 mt-2">{currentTeam.description || 'No description provided'}</p>
          {currentTeam.owner && (
            <p className="text-sm text-gray-500 mt-1">
              Owner: {currentTeam.owner.name || currentTeam.owner}
            </p>
          )}
        </div>
        {canInvite && (
          <button
            onClick={() => setShowInviteModal(true)}
            className="btn-primary flex items-center space-x-2"
          >
            <FiMail />
            <span>Invite Member</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-gray-800">Team Members</h2>
            {canInvite && (
              <button
                onClick={() => setShowInviteModal(true)}
                className="btn-secondary flex items-center space-x-2 text-sm"
              >
                <FiMail />
                <span>Invite via Email</span>
              </button>
            )}
          </div>
          <div className="space-y-3">
            {/* Show owner first */}
            {currentTeam.owner && (
              <div className="flex items-center space-x-3 p-3 border border-gray-200 rounded-lg bg-blue-50">
                {currentTeam.owner.avatar ? (
                  <img
                    src={currentTeam.owner.avatar}
                    alt={currentTeam.owner.name}
                    className="w-10 h-10 rounded-full"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-primary-600 flex items-center justify-center text-white font-semibold">
                    {currentTeam.owner.name?.charAt(0).toUpperCase() || 'O'}
                  </div>
                )}
                <div className="flex-1">
                  <p className="font-medium text-gray-800">{currentTeam.owner.name || 'Owner'}</p>
                  <p className="text-sm text-gray-600">{currentTeam.owner.email || ''}</p>
                </div>
                <span className="px-2 py-1 bg-primary-100 text-primary-700 rounded text-xs font-medium">
                  Owner
                </span>
              </div>
            )}
            
            {/* Show members */}
            {currentTeam.members && currentTeam.members.length > 0 ? (
              currentTeam.members.map((member, index) => {
                const memberUser = member.user || member
                const memberId = memberUser._id || memberUser
                const memberIdString = memberId?.toString()
                const memberName = memberUser.name || 'Member'
                const memberEmail = memberUser.email || ''
                const memberAvatar = memberUser.avatar
                const memberRole = member.role || 'member'
                const isEditing = editingMember === memberIdString
                
                // Don't show management options for the owner (they're shown separately)
                const isMemberOwner = ownerIdString && memberIdString && ownerIdString === memberIdString
                const showManageOptions = canManageMembers && !isMemberOwner
                
                return (
                  <div
                    key={memberIdString || index}
                    className="flex items-center space-x-3 p-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors relative"
                  >
                    {memberAvatar ? (
                      <img
                        src={memberAvatar}
                        alt={memberName}
                        className="w-10 h-10 rounded-full"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-primary-600 flex items-center justify-center text-white font-semibold">
                        {memberName.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="flex-1">
                      <p className="font-medium text-gray-800">{memberName}</p>
                      <p className="text-sm text-gray-600">{memberEmail}</p>
                    </div>
                    
                    {isEditing ? (
                      <div className="flex items-center space-x-2">
                        <select
                          defaultValue={memberRole}
                          onChange={(e) => handleUpdateRole(memberIdString, e.target.value)}
                          className="text-xs border border-gray-300 rounded px-2 py-1"
                          onBlur={() => setEditingMember(null)}
                          autoFocus
                        >
                          <option value="member">Member</option>
                          <option value="manager">Manager</option>
                        </select>
                        <button
                          onClick={() => setEditingMember(null)}
                          className="text-gray-400 hover:text-gray-600"
                        >
                          <FiX />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center space-x-2">
                        <span className="px-2 py-1 bg-gray-100 text-gray-600 rounded text-xs font-medium">
                          {memberRole}
                        </span>
                        {showManageOptions && (
                          <div className="relative member-menu-container">
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                setShowMemberMenu(showMemberMenu === memberIdString ? null : memberIdString)
                              }}
                              className="p-1.5 text-gray-400 hover:text-gray-600 rounded hover:bg-gray-100 transition-colors"
                              title="Manage member"
                              aria-label="Manage member"
                            >
                              <FiMoreVertical className="w-4 h-4" />
                            </button>
                            {showMemberMenu === memberIdString && (
                              <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-gray-200 z-10">
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    setEditingMember(memberIdString)
                                    setShowMemberMenu(null)
                                  }}
                                  className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 flex items-center space-x-2 rounded-t-lg"
                                >
                                  <FiEdit2 />
                                  <span>Change Role</span>
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    handleRemoveMember(memberIdString)
                                  }}
                                  className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 flex items-center space-x-2 rounded-b-lg"
                                >
                                  <FiTrash2 />
                                  <span>Remove Member</span>
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )
              })
            ) : (
              <div className="text-center py-8">
                <FiUser className="text-4xl text-gray-400 mx-auto mb-2" />
                <p className="text-gray-500">No members yet</p>
                {canInvite && (
                  <button
                    onClick={() => setShowInviteModal(true)}
                    className="mt-4 btn-primary text-sm"
                  >
                    Invite First Member
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <h2 className="text-xl font-bold text-gray-800 mb-4">Projects</h2>
          <div className="space-y-3">
            {!currentTeam.projects || currentTeam.projects.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-gray-500">No projects yet</p>
                <p className="text-xs text-gray-400 mt-2">Create a project to get started</p>
              </div>
            ) : (
              currentTeam.projects.map((project) => {
                const projectId = project._id || project
                const projectName = project.name || 'Untitled Project'
                const projectProgress = project.progress || 0
                const projectStatus = project.status || 'active'
                
                return (
                  <Link
                    key={projectId}
                    to={`/projects/${projectId}`}
                    className="block p-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex items-start justify-between">
                      <h3 className="font-medium text-gray-800">{projectName}</h3>
                      <span className={`px-2 py-1 rounded text-xs font-medium ${
                        projectStatus === 'active' ? 'bg-green-100 text-green-600' :
                        projectStatus === 'completed' ? 'bg-blue-100 text-blue-600' :
                        'bg-gray-100 text-gray-600'
                      }`}>
                        {projectStatus}
                      </span>
                    </div>
                  <div className="flex items-center mt-2">
                    <div className="flex-1 bg-gray-200 rounded-full h-2 mr-2">
                      <div
                          className="bg-primary-600 h-2 rounded-full transition-all"
                          style={{ width: `${projectProgress}%` }}
                      ></div>
                      </div>
                      <span className="text-sm text-gray-600">{projectProgress}%</span>
                    </div>
                  </Link>
                )
              })
            )}
          </div>
        </div>
      </div>

      {/* Invite Member Modal */}
      {showInviteModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl p-6 w-full max-w-md">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-2xl font-bold text-gray-800">Invite Member</h2>
              <button
                onClick={() => setShowInviteModal(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <FiX className="text-xl" />
              </button>
            </div>
            <form onSubmit={handleInvite} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Email Address
                </label>
                <input
                  type="email"
                  value={inviteData.email}
                  onChange={(e) => setInviteData({ ...inviteData, email: e.target.value })}
                  required
                  className="input"
                  placeholder="Enter member email"
                />
                <p className="text-xs text-gray-500 mt-1">
                  The user must be registered with this email address
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Role
                </label>
                <select
                  value={inviteData.role}
                  onChange={(e) => setInviteData({ ...inviteData, role: e.target.value })}
                  className="input"
                >
                  <option value="member">Member</option>
                  <option value="manager">Manager</option>
                </select>
              </div>

              <div className="flex space-x-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowInviteModal(false)}
                  className="btn-secondary flex-1"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary flex-1">
                  Send Invitation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default TeamDetail

