import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../../shared/hooks/useAuth';
import { formatDateTime, getStatusBadgeClass, resolveAvatarUrl } from '../../shared/utils/utils';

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

  const overlayClass = 'fixed inset-0 z-[1000] flex items-center justify-center bg-black/50';
  const modalBaseClass = 'w-[90%] max-w-[400px] rounded-card border border-border-strong bg-panel p-8 text-center text-ink shadow-modal';
  const cancelButtonClass = 'cursor-pointer rounded-tiny border-0 bg-border-strong px-6 py-3 text-base text-ink transition-all duration-300 hover:bg-border-hover disabled:cursor-not-allowed disabled:opacity-60';
  const dangerConfirmButtonClass = 'cursor-pointer rounded-tiny border-0 bg-danger px-6 py-3 text-base text-white transition-all duration-300 hover:bg-danger-deep disabled:cursor-not-allowed disabled:opacity-60';
  const accentConfirmButtonClass = 'cursor-pointer rounded-tiny border-0 bg-accent-deep px-6 py-3 text-base text-white transition-all duration-300 hover:bg-[#4338ca] disabled:cursor-not-allowed disabled:opacity-60';

  const getHistoryItemBorderClass = (type) => {
    const normalized = String(type || 'info').toLowerCase();
    if (normalized === 'warning') return 'border-l-[#f97316]';
    if (normalized === 'critical') return 'border-l-danger';
    return 'border-l-accent';
  };

  const getHistoryBadgeClass = (type) => {
    const normalized = String(type || 'info').toLowerCase();
    if (normalized === 'warning') return 'bg-[rgba(249,115,22,0.2)] text-[#fed7aa]';
    if (normalized === 'critical') return 'bg-[rgba(239,68,68,0.2)] text-[#fca5a5]';
    return 'bg-[rgba(99,102,241,0.2)] text-accent-soft';
  };

  const getLeaveCardThemeClass = (theme) => {
    if (theme === 'vacation') {
      return 'border-[rgba(139,92,246,0.35)] bg-[linear-gradient(180deg,rgba(139,92,246,0.22),rgba(99,102,241,0.10))]';
    }
    if (theme === 'sick') {
      return 'border-[rgba(249,115,22,0.35)] bg-[linear-gradient(180deg,rgba(249,115,22,0.22),rgba(251,146,60,0.10))]';
    }
    return 'border-[rgba(14,165,233,0.30)] bg-[linear-gradient(180deg,rgba(14,165,233,0.20),rgba(59,130,246,0.10))]';
  };

  return (
    <div className="flex h-screen w-screen gap-[30px] overflow-hidden bg-app p-[30px] font-display text-ink max-[768px]:h-auto max-[768px]:w-full max-[768px]:flex-col max-[768px]:gap-5 max-[768px]:overflow-x-hidden max-[768px]:p-5 max-[480px]:gap-3 max-[480px]:p-3">
      {showLogoutConfirm && (
        <div className={overlayClass}>
          <div className={modalBaseClass}>
            <h3 className="mb-4 text-ink">Confirm Logout</h3>
            <p className="mb-6 text-ink-muted">Are you sure you want to logout?</p>
            <div className="flex justify-center gap-4">
              <button className={cancelButtonClass} onClick={handleLogoutCancel}>Cancel</button>
              <button className={dangerConfirmButtonClass} onClick={handleLogoutConfirm}>Logout</button>
            </div>
          </div>
        </div>
      )}

      {showConfirmAnnouncement && (
        <div className={overlayClass}>
          <div className={modalBaseClass}>
            <h3 className="mb-4 text-ink">Confirm Announcement</h3>
            <p className="mb-6 text-ink-muted">Are you sure you want to post this announcement?</p>
            <div className="flex justify-center gap-4">
              <button
                className={cancelButtonClass}
                onClick={handleCancelAnnouncement}
                disabled={isSubmittingAnnouncement}
              >
                Cancel
              </button>
              <button
                className={accentConfirmButtonClass}
                onClick={handleConfirmAnnouncement}
                disabled={isSubmittingAnnouncement}
              >
                {isSubmittingAnnouncement ? 'Posting...' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showHistory && (
        <div className={overlayClass}>
          <div className="max-h-[80vh] w-[90%] max-w-[600px] overflow-y-auto rounded-card border border-border-strong bg-panel p-8 text-left text-ink shadow-modal">
            <h3 className="mb-4 text-ink">Announcement History</h3>
            {announcementSuccess && <p className="mb-3 text-success-soft">{announcementSuccess}</p>}
            {announcementError && <p className="mb-3 text-danger">{announcementError}</p>}
            <div className="mb-4 max-h-[500px] overflow-y-auto pr-2 scrollbar-slim">
              {myAnnouncements.length > 0 ? (
                myAnnouncements.map(announcement => (
                  <div key={announcement.id} className={`mb-3 flex items-start justify-between gap-3 rounded-small border border-border-hover border-l-4 bg-panel-soft p-3 ${getHistoryItemBorderClass(announcement.type)}`}>
                    <div className="min-w-0 flex-1">
                      <span className={`mb-1.5 mr-2 inline-block rounded-tiny px-2 py-1 text-[10px] font-bold uppercase ${getHistoryBadgeClass(announcement.type)}`}>
                        {announcement.type || 'INFO'}
                      </span>
                      <p className="mb-1.5 break-words text-sm leading-[1.5] text-ink">{announcement.content}</p>
                      <span className="block text-xs text-ink-muted">{new Date(announcement.createdAt).toLocaleString()}</span>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <button
                        className="cursor-pointer rounded-tiny border-0 bg-[#4f46e5] px-3 py-1.5 text-xs text-white transition-all duration-200 hover:bg-[#4338ca] hover:shadow-[0_2px_8px_rgba(79,70,229,0.3)]"
                        onClick={() => handleEditClick(announcement)}
                      >
                        Edit
                      </button>
                      <button
                        className="cursor-pointer rounded-tiny border-0 bg-danger px-3 py-1.5 text-xs text-white transition-all duration-200 hover:bg-[#dc2626] hover:shadow-[0_2px_8px_rgba(239,68,68,0.3)]"
                        onClick={() => handleDeleteClick(announcement.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-ink-muted">No announcements yet</p>
              )}
            </div>
            <div className="flex justify-center gap-4">
              <button className={accentConfirmButtonClass} onClick={() => setShowHistory(false)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {showEditModal && editingAnnouncement && (
        <div className={overlayClass}>
          <div className="w-[90%] max-w-[500px] rounded-card border border-border-strong bg-panel p-8 text-center text-ink shadow-modal">
            <h3 className="mb-4 text-ink">Edit Announcement</h3>
            {announcementError && <p className="mb-3 text-danger">{announcementError}</p>}
            <textarea
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
              placeholder="Edit your announcement..."
              rows="6"
              disabled={isSubmittingAnnouncement}
              className="w-full resize-none rounded-control border border-[rgba(99,102,241,0.3)] bg-[linear-gradient(180deg,rgba(99,102,241,0.12),rgba(79,70,229,0.08))] p-2.5 font-[inherit] text-sm text-[#eef2ff] outline-none transition-all duration-200 placeholder:text-[rgba(238,242,255,0.5)] focus:border-accent-soft focus:shadow-[0_0_0_3px_rgba(129,140,248,0.2)]"
            />
            <div className="mt-4 flex justify-center gap-4">
              <button
                className={cancelButtonClass}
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
                className={accentConfirmButtonClass}
                onClick={handleSaveEdit}
                disabled={isSubmittingAnnouncement}
              >
                {isSubmittingAnnouncement ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      <aside className="flex h-full w-[280px] shrink-0 flex-col rounded-panel bg-surface px-5 py-[30px] shadow-panel max-[768px]:w-full max-[768px]:flex-row max-[768px]:gap-2.5 max-[768px]:overflow-x-auto max-[768px]:rounded-card max-[768px]:p-[15px]">
        <div>
          <span className="mb-[30px] block w-full text-center text-[32px] font-bold leading-[1.3] tracking-[-0.02em] text-brand-gradient max-[768px]:mb-0 max-[768px]:text-[24px]">WorkForce<br />Portal</span>
        </div>

        <nav className="flex flex-grow flex-col gap-3 max-[768px]:flex-row max-[768px]:flex-nowrap max-[768px]:gap-2.5">
          {NAV_ITEMS.map(({ id, label }) => (
            <button
              key={id}
              className={`flex cursor-pointer select-none items-center rounded-card border-0 bg-transparent px-[18px] py-[14px] text-left text-base text-ink transition-all duration-300 ease-[ease] hover:bg-brand-gradient hover:text-white max-[768px]:flex-1 max-[768px]:px-3 max-[768px]:py-2.5 max-[768px]:text-center max-[768px]:text-sm max-[768px]:whitespace-nowrap ${id === getActiveId() ? 'bg-brand-gradient font-semibold text-white shadow-accent' : ''}`}
              onClick={() => handleNavClick(id)}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="flex-1 max-[768px]:hidden" />
        <button className="mt-auto cursor-pointer rounded-card border-0 bg-danger px-[14px] py-[14px] text-base font-bold text-white transition-all duration-300 ease-[ease] hover:shadow-danger max-[768px]:mt-0 max-[768px]:px-3 max-[768px]:py-2.5 max-[768px]:text-sm" onClick={handleLogoutClick}>Logout</button>
      </aside>

      <main className={`flex h-full flex-1 flex-col overflow-hidden rounded-panel bg-surface p-[18px] shadow-panel-soft max-[768px]:p-5 ${enter ? 'animate-admin-in' : ''}`}>
        <section className="mb-3 flex items-center justify-between gap-3 max-[900px]:flex-col max-[900px]:items-start">
          <h1 className="m-0 text-[28px] font-bold">Team Overview</h1>
          <div className="inline-flex items-center gap-2.5">
            <span className="inline-flex items-center rounded-full border border-accent-lighter/70 bg-brand-gradient px-2.5 py-[5px] text-[11px] font-extrabold uppercase tracking-[0.06em] text-white shadow-[0_6px_16px_rgba(79,70,229,0.35)]">ADMIN</span>
            <span className="text-sm text-accent-soft">{formatDateTime(currentTime)}</span>
          </div>
        </section>

        <section className="flex min-h-[120px] items-center gap-5 rounded-card px-[18px] py-3">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border-base bg-[#1f2933] text-[32px]">
            {avatarSrc ? (
              <img src={avatarSrc} alt="Profile Avatar" className="h-full w-full object-cover" />
            ) : (
              '👤'
            )}
          </div>
          <div>
            <h1 className="m-0 text-[20px] text-ink">
              Welcome,
              <br />
              <span className="font-bold text-accent-soft">{user?.lastName}, {user?.firstName}</span>
            </h1>
          </div>
        </section>

        <section className="flex flex-col gap-[18px]">
          <div className="mt-2 grid grid-cols-4 gap-3 max-[900px]:grid-cols-2">
            {statCards.map((stat) => (
              <div key={stat.title} className="flex h-20 flex-col items-start justify-center rounded-[10px] border border-[rgba(99,102,241,0.12)] bg-[linear-gradient(180deg,rgba(99,102,241,0.14),rgba(79,70,229,0.06))] px-3 py-2.5">
                <div className="mb-1.5 text-left text-[13px] text-accent-pale">{stat.title}</div>
                <div className="text-left text-base font-extrabold text-[#eef2ff]">
                  {stat.title === 'Leave Approvals' ? `${stat.value} pending` : stat.value}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-3 grid grid-cols-[65%_35%] items-start gap-4 max-[900px]:grid-cols-1">
            <div className="min-h-[220px] rounded-card border border-border-base bg-surface p-4">
              <h3 className="mb-2.5 text-ink">Announcement</h3>
              <div className="rounded-control bg-[rgba(255,255,255,0.02)] p-3 text-ink">
                {announcementSuccess && <p className="mb-3 text-success-soft">{announcementSuccess}</p>}
                {announcementError && <p className="mb-3 text-danger">{announcementError}</p>}

                <div className="mb-3">
                  <label className="mb-1.5 block text-xs font-medium text-ink">Type</label>
                  <select
                    className="w-full cursor-pointer rounded-small border border-[rgba(99,102,241,0.3)] bg-[linear-gradient(180deg,rgba(99,102,241,0.12),rgba(79,70,229,0.08))] px-2.5 py-2 font-[inherit] text-sm text-[#eef2ff] outline-none [color-scheme:dark] focus:border-accent-soft focus:shadow-[0_0_0_3px_rgba(129,140,248,0.15)] [&_option]:bg-panel [&_option]:text-[#eef2ff]"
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
                  className="min-h-[120px] h-[120px] w-full resize-none rounded-control border border-[rgba(99,102,241,0.3)] bg-[linear-gradient(180deg,rgba(99,102,241,0.12),rgba(79,70,229,0.08))] p-2.5 font-[inherit] text-sm text-[#eef2ff] outline-none transition-all duration-200 placeholder:text-[rgba(238,242,255,0.5)] focus:border-accent-soft focus:bg-[linear-gradient(180deg,rgba(99,102,241,0.18),rgba(79,70,229,0.12))] focus:shadow-[0_0_0_3px_rgba(129,140,248,0.2)]"
                />
                <div className="mt-3 flex justify-center gap-2.5">
                  <button
                    className="cursor-pointer rounded-control border-0 bg-brand-gradient px-3.5 py-2 text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_6px_16px_rgba(99,102,241,0.4)] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 disabled:hover:shadow-none"
                    onClick={handlePostAnnouncementClick}
                    disabled={isSubmittingAnnouncement || !announcementContent.trim()}
                  >
                    {isSubmittingAnnouncement ? 'Posting...' : 'Post'}
                  </button>
                  <button
                    className="cursor-pointer rounded-control border-0 bg-[#8b5cf6] px-3.5 py-2 text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_6px_16px_rgba(139,92,246,0.4)]"
                    onClick={handleHistoryClick}
                  >
                    History
                  </button>
                </div>
              </div>
            </div>

            <div className="min-h-[220px] rounded-card border border-border-base bg-surface p-4">
              <h3 className="mb-2.5 text-ink">Recent Leave Request</h3>
              <div className="flex flex-col gap-2.5 rounded-control bg-[rgba(255,255,255,0.02)] p-3 text-ink">
                {recentLeaveRequests.length > 0 ? (
                  recentLeaveRequests.map((leave) => {
                    const leaveTheme = getLeaveTypeTheme(leave.type || leave.leaveType);

                    return (
                      <div
                        key={leave.id}
                        className={`cursor-pointer rounded-[10px] border p-3 text-[#eef2ff] ${getLeaveCardThemeClass(leaveTheme)}`}
                        role="button"
                        tabIndex={0}
                        onClick={() => navigate(`/admin-leave?id=${encodeURIComponent(leave.id)}`)}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') navigate(`/admin-leave?id=${encodeURIComponent(leave.id)}`); }}
                        title={`Open leave request by ${leave.employee || 'Unknown'}`}
                      >
                        <div className="flex items-center justify-between gap-2.5">
                          <span className="font-bold text-white">{leave.employee || 'Unknown'}</span>
                          <span className="text-xs capitalize text-accent-pale">{formatLeaveType(leave.type || leave.leaveType)}</span>
                        </div>

                        <div className="mt-2 flex items-center justify-between gap-2.5 text-[13px] text-[#dbeafe]">
                          <span>{formatLeaveDays(leave.totalDays)}</span>
                          <span className={getStatusBadgeClass(leave.status)}>{leave.status || 'PENDING'}</span>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="text-ink-muted">No leave requests found.</div>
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
