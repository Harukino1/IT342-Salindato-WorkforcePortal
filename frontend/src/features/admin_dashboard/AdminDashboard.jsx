import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../../shared/hooks/useAuth';
import { formatDateTime, getStatusBadgeClass, resolveAvatarUrl } from '../../shared/utils/utils';
import '../dashboard/Dashboard.css'; // reuse base dashboard styles
import './AdminDashboard.css';

const AdminDashboard = () => {
  const navigate = useNavigate();
  const { user, logout, token } = useAuth();
  const avatarSrc = resolveAvatarUrl(user?.avatarUrl);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [showConfirmAnnouncement, setShowConfirmAnnouncement] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [announcementContent, setAnnouncementContent] = useState('');
  const [announcementType, setAnnouncementType] = useState('INFO');
  const [isSubmittingAnnouncement, setIsSubmittingAnnouncement] = useState(false);
  const [announcementError, setAnnouncementError] = useState('');
  const [announcementSuccess, setAnnouncementSuccess] = useState('');
  const [currentTime, setCurrentTime] = useState(new Date());
  const [myAnnouncements, setMyAnnouncements] = useState([]);
  const [editingAnnouncement, setEditingAnnouncement] = useState(null);
  const [editContent, setEditContent] = useState('');
  const [recentLeaveRequests, setRecentLeaveRequests] = useState([]);
  const [dashboardStats, setDashboardStats] = useState({
    totalEmployees: 0,
    presentToday: 0,
    leaveApprovals: 0,
    lateEmployees: 0,
  });

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!token) return;

    const fetchDashboardData = async () => {
      try {
        const [attendanceResponse, leaveResponse] = await Promise.all([
          axios.get('http://localhost:8080/api/attendance/admin/overview', {
            headers: {
              Authorization: `Bearer ${token}`
            }
          }),
          axios.get('http://localhost:8080/api/leave-requests', {
            headers: {
              Authorization: `Bearer ${token}`
            }
          }),
        ]);

        const attendanceStats = Array.isArray(attendanceResponse.data?.stats) ? attendanceResponse.data.stats : [];
        const totalEmployees = Number(attendanceResponse.data?.totalMembers) || 0;
        const absentCount = Number(attendanceStats.find((stat) => stat.title === 'Absent')?.value) || 0;
        const lateCount = Number(attendanceStats.find((stat) => stat.title === 'Late')?.value) || 0;
        const presentToday = Math.max(0, totalEmployees - absentCount);

        const leaveRequests = Array.isArray(leaveResponse.data) ? leaveResponse.data : [];
        const pendingLeaves = leaveRequests.filter((leave) => String(leave.status || '').trim().toUpperCase() === 'PENDING').length;
        const sortedRecentLeaves = [...leaveRequests]
          .sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0))
          .slice(0, 3);

        setDashboardStats({
          totalEmployees,
          presentToday,
          leaveApprovals: pendingLeaves,
          lateEmployees: lateCount,
        });
        setRecentLeaveRequests(sortedRecentLeaves);
      } catch (error) {
        console.error('Error fetching dashboard stats:', error);
        setDashboardStats({
          totalEmployees: 0,
          presentToday: 0,
          leaveApprovals: 0,
          lateEmployees: 0,
        });
        setRecentLeaveRequests([]);
      }
    };

    fetchDashboardData();
  }, [token]);

  const fetchMyAnnouncements = async () => {
    try {
      const response = await axios.get('http://localhost:8080/api/announcements/my-announcements', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      setMyAnnouncements(response.data);
    } catch (error) {
      console.error('Error fetching announcements:', error);
    }
  };

  const handleHistoryClick = () => {
    setShowHistory(true);
    fetchMyAnnouncements();
  };

  const handleEditClick = (announcement) => {
    setEditingAnnouncement(announcement);
    setEditContent(announcement.content);
    setShowEditModal(true);
  };

  const handleSaveEdit = async () => {
    if (!editContent.trim()) {
      setAnnouncementError('Content cannot be empty');
      return;
    }

    try {
      setIsSubmittingAnnouncement(true);
      await axios.put(
        `http://localhost:8080/api/announcements/${editingAnnouncement.id}`,
        { content: editContent },
        {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        }
      );

      setAnnouncementSuccess('Announcement updated successfully!');
      setShowEditModal(false);
      setEditingAnnouncement(null);
      setEditContent('');
      setTimeout(() => {
        setAnnouncementSuccess('');
        fetchMyAnnouncements();
      }, 1500);
    } catch (error) {
      const errorMessage = error instanceof Error
        ? error.message
        : error?.response?.data?.message || 'Failed to update announcement';
      setAnnouncementError(errorMessage);
    } finally {
      setIsSubmittingAnnouncement(false);
    }
  };

  const handleDeleteClick = async (announcementId) => {
    if (window.confirm('Are you sure you want to delete this announcement?')) {
      try {
        await axios.delete(
          `http://localhost:8080/api/announcements/${announcementId}`,
          {
            headers: {
              'Authorization': `Bearer ${token}`
            }
          }
        );

        setAnnouncementSuccess('Announcement deleted successfully!');
        setTimeout(() => {
          setAnnouncementSuccess('');
          fetchMyAnnouncements();
        }, 1500);
      } catch (error) {
        const errorMessage = error instanceof Error
          ? error.message
          : error?.response?.data?.message || 'Failed to delete announcement';
        setAnnouncementError(errorMessage);
      }
    }
  };

  const handlePostAnnouncementClick = () => {
    if (!announcementContent.trim()) {
      setAnnouncementError('Please enter an announcement');
      return;
    }
    setAnnouncementError('');
    setShowConfirmAnnouncement(true);
  };

  const handleConfirmAnnouncement = async () => {
    try {
      setIsSubmittingAnnouncement(true);
      setAnnouncementError('');

      await axios.post(
        'http://localhost:8080/api/announcements/create',
        { content: announcementContent, type: announcementType },
        {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        }
      );

      setAnnouncementSuccess('Announcement posted successfully!');
      setAnnouncementContent('');
      setAnnouncementType('INFO');
      setShowConfirmAnnouncement(false);
      setAnnouncementError('');
      setTimeout(() => {
        setAnnouncementSuccess('');
      }, 3000);
    } catch (error) {
      const errorMessage = error instanceof Error
        ? error.message
        : error?.response?.data?.message || 'Failed to post announcement';
      setAnnouncementError(errorMessage);
      setShowConfirmAnnouncement(false);
    } finally {
      setIsSubmittingAnnouncement(false);
    }
  };

  const handleCancelAnnouncement = () => {
    setShowConfirmAnnouncement(false);
  };

  const NAV_ITEMS = [
    { id: 'dashboard', label: 'Team Overview' },
    { id: 'attendance', label: 'Attendance Log' },
    { id: 'leave', label: 'Leave Approvals' },
    { id: 'profile', label: 'Profile' },
    { id: 'settings', label: 'Settings' },
  ];

  const location = useLocation();

  const getActiveId = () => {
    const p = location.pathname;
    if (p.startsWith('/admin-attendance')) return 'attendance';
    if (p.startsWith('/admin-leave')) return 'leave';
    if (p.startsWith('/admin-profile')) return 'profile';
    if (p.startsWith('/admin-settings')) return 'settings';
    return 'dashboard';
  };

  const [enter, setEnter] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setEnter(true), 10);
    return () => {
      clearTimeout(t);
      setEnter(false);
    };
  }, [location.pathname]);

  const handleNavClick = (id) => {
    if (id === 'dashboard') navigate('/admin-dashboard', { replace: true });
    else if (id === 'attendance') navigate('/admin-attendance', { replace: true });
    else if (id === 'leave') navigate('/admin-leave', { replace: true });
    else if (id === 'profile') navigate('/admin-profile', { replace: true });
    else if (id === 'settings') navigate('/admin-settings', { replace: true });
  };

  const handleLogoutClick = () => {
    setShowLogoutConfirm(true);
  };

  const handleLogoutConfirm = async () => {
    await logout();
    navigate('/');
  };

  const handleLogoutCancel = () => {
    setShowLogoutConfirm(false);
  };

  const getLeaveTypeTheme = (type) => {
    const normalized = String(type || '').trim().toLowerCase();
    if (normalized === 'vacation') return 'vacation';
    if (normalized === 'sick') return 'sick';
    return 'other';
  };

  const formatLeaveType = (type) => {
    const normalized = String(type || '').trim();
    if (!normalized) return 'Other';
    return normalized.charAt(0).toUpperCase() + normalized.slice(1).toLowerCase();
  };

  const formatLeaveDays = (days) => {
    if (days === null || days === undefined || days === '') return '-';
    const numericDays = Number(days);
    if (Number.isNaN(numericDays)) return '-';
    return `${numericDays} Day${numericDays === 1 ? '' : 's'} of Leave`;
  };

  const statCards = [
    { title: 'Total Employees', value: dashboardStats.totalEmployees },
    { title: 'Present Today', value: dashboardStats.presentToday },
    { title: 'Leave Approvals', value: dashboardStats.leaveApprovals },
    { title: 'Late Employees', value: dashboardStats.lateEmployees },
  ];

  return (
    <div className="dashboard admin-page">
      {/* Logout Confirmation Modal */}
      {showLogoutConfirm && (
        <div className="modal-overlay">
          <div className="modal-content logout-modal">
            <h3>Confirm Logout</h3>
            <p>Are you sure you want to logout?</p>
            <div className="modal-buttons">
              <button className="btn-cancel" onClick={handleLogoutCancel}>Cancel</button>
              <button className="btn-confirm" onClick={handleLogoutConfirm}>Logout</button>
            </div>
          </div>
        </div>
      )}

      {/* Announcement Confirmation Modal */}
      {showConfirmAnnouncement && (
        <div className="modal-overlay">
          <div className="modal-content logout-modal">
            <h3>Confirm Announcement</h3>
            <p>Are you sure you want to post this announcement?</p>
            <div className="modal-buttons">
              <button
                className="btn-cancel"
                onClick={handleCancelAnnouncement}
                disabled={isSubmittingAnnouncement}
              >
                Cancel
              </button>
              <button
                className="btn-confirm"
                onClick={handleConfirmAnnouncement}
                disabled={isSubmittingAnnouncement}
              >
                {isSubmittingAnnouncement ? 'Posting...' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* History Modal */}
      {showHistory && (
        <div className="modal-overlay">
          <div className="modal-content announcement-history-modal">
            <h3>Announcement History</h3>
            {announcementSuccess && <p className="success-message">{announcementSuccess}</p>}
            {announcementError && <p className="error-message">{announcementError}</p>}
            <div className="history-list">
              {myAnnouncements.length > 0 ? (
                myAnnouncements.map(announcement => (
                  <div key={announcement.id} className={`history-item ${announcement.type?.toLowerCase() || 'info'}`}>
                    <div className="history-content">
                      <span className={`history-type-badge ${announcement.type?.toLowerCase() || 'info'}`}>
                        {announcement.type || 'INFO'}
                      </span>
                      <p className="history-text">{announcement.content}</p>
                      <span className="history-date">{new Date(announcement.createdAt).toLocaleString()}</span>
                    </div>
                    <div className="history-actions">
                      <button
                        className="btn-edit"
                        onClick={() => handleEditClick(announcement)}
                      >
                        Edit
                      </button>
                      <button
                        className="btn-delete"
                        onClick={() => handleDeleteClick(announcement.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <p style={{ color: '#9ca3af' }}>No announcements yet</p>
              )}
            </div>
            <div className="modal-buttons">
              <button className="btn-confirm" onClick={() => setShowHistory(false)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Announcement Modal */}
      {showEditModal && editingAnnouncement && (
        <div className="modal-overlay">
          <div className="modal-content announcement-modal">
            <h3>Edit Announcement</h3>
            {announcementError && <p className="error-message">{announcementError}</p>}
            <textarea
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
              placeholder="Edit your announcement..."
              rows="6"
              disabled={isSubmittingAnnouncement}
            />
            <div className="modal-buttons">
              <button
                className="btn-cancel"
                onClick={() => {
                  setShowEditModal(false);
                  setEditingAnnouncement(null);
                  setEditContent('');
                  setAnnouncementError('');
                }}
                disabled={isSubmittingAnnouncement}
              >
                Cancel
              </button>
              <button
                className="btn-confirm"
                onClick={handleSaveEdit}
                disabled={isSubmittingAnnouncement}
              >
                {isSubmittingAnnouncement ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      <aside className="sidebar">
        <div className="sidebar__brand">
          <span className="logo">WorkForce<br />Portal</span>
        </div>

        <nav className="nav">
          {NAV_ITEMS.map(({ id, label }) => (
            <button
              key={id}
              className={`nav-item ${id === getActiveId() ? 'nav-item--active' : ''}`}
              onClick={() => handleNavClick(id)}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="sidebar__spacer" />
        <button className="sidebar__logout" onClick={handleLogoutClick}>Logout</button>
      </aside>

      <main className={`main ${enter ? 'enter' : ''}`}>
        <section className="admin-page-header">
          <h1 className="admin-page-title">Team Overview</h1>
          <div className="admin-header-meta">
            <span className="admin-header-tag">ADMIN</span>
            <span className="admin-page-datetime">{formatDateTime(currentTime)}</span>
          </div>
        </section>

        <section className="welcome-container admin-profile-card">
          <div className="avatar">
            {avatarSrc ? (
              <img src={avatarSrc} alt="Profile Avatar" className="avatar-image" />
            ) : (
              '👤'
            )}
          </div>
          <div className="welcome-content">
            <h1>
              Welcome,
              <br />
              <span>{user?.lastName}, {user?.firstName}</span>
            </h1>
          </div>
        </section>

        <section className="content-stack admin-stats-stack">
          <div className="stats-row">
            {statCards.map((stat) => (
              <div key={stat.title} className="stat-card">
                <div className="stat-title">{stat.title}</div>
                <div className="stat-value">
                  {stat.title === 'Leave Approvals' ? `${stat.value} pending` : stat.value}
                </div>
              </div>
            ))}
          </div>

          <div className="content-row bottom-row">
            <div className="card announcement admin-announcement">
              <h3>Announcement</h3>
              <div className="card-box">
                {announcementSuccess && <p className="success-message" style={{ marginBottom: '12px' }}>{announcementSuccess}</p>}
                {announcementError && <p className="error-message" style={{ marginBottom: '12px' }}>{announcementError}</p>}

                <div style={{ marginBottom: '12px' }}>
                  <label style={{ display: 'block', color: '#e5e7eb', fontSize: '12px', marginBottom: '6px', fontWeight: '500' }}>Type</label>
                  <select
                    className="announcement-type-select"
                    value={announcementType}
                    onChange={(e) => setAnnouncementType(e.target.value)}
                  >
                    <option value="INFO">Info</option>
                    <option value="WARNING">Warning</option>
                    <option value="CRITICAL">Critical</option>
                  </select>
                </div>

                <textarea
                  value={announcementContent}
                  onChange={(e) => setAnnouncementContent(e.target.value)}
                  placeholder="Type your announcement here..."
                  style={{ minHeight: '120px' }}
                />
                <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', marginTop: '12px' }}>
                  <button
                    className="dashboard-clock-in"
                    onClick={handlePostAnnouncementClick}
                    disabled={isSubmittingAnnouncement || !announcementContent.trim()}
                  >
                    {isSubmittingAnnouncement ? 'Posting...' : 'Post'}
                  </button>
                  <button
                    className="dashboard-clock-in"
                    onClick={handleHistoryClick}
                    style={{ background: '#8b5cf6' }}
                  >
                    History
                  </button>
                </div>
              </div>
            </div>

            <div className="card recent-leave">
              <h3>Recent Leave Request</h3>
              <div className="card-box recent-leave-list">
                {recentLeaveRequests.length > 0 ? (
                  recentLeaveRequests.map((leave) => {
                    const leaveTheme = getLeaveTypeTheme(leave.type || leave.leaveType);

                    return (
                      <div
                        key={leave.id}
                        className={`recent-leave-card recent-leave-card--${leaveTheme}`}
                        role="button"
                        tabIndex={0}
                        onClick={() => navigate(`/admin-leave?id=${encodeURIComponent(leave.id)}`)}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') navigate(`/admin-leave?id=${encodeURIComponent(leave.id)}`); }}
                        style={{ cursor: 'pointer' }}
                        title={`Open leave request by ${leave.employee || 'Unknown'}`}
                      >
                        <div className="recent-leave-card__top">
                          <span className="recent-leave-card__name">{leave.employee || 'Unknown'}</span>
                          <span className="recent-leave-card__type">{formatLeaveType(leave.type || leave.leaveType)}</span>
                        </div>

                        <div className="recent-leave-card__meta">
                          <span>{formatLeaveDays(leave.totalDays)}</span>
                          <span className={getStatusBadgeClass(leave.status)}>{leave.status || 'PENDING'}</span>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div style={{ color: '#9ca3af' }}>No leave requests found.</div>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};

export default AdminDashboard;

