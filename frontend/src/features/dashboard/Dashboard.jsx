import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../../shared/hooks/useAuth';
import { formatDateTime, resolveAvatarUrl } from '../../shared/utils/utils';
import './Dashboard.css';

const ACTIVITY_LABELS = {
    CLOCK_IN: 'Clock In',
    BREAK_START: 'Break',
    BREAK_END: 'Break Off',
    CLOCK_OUT: 'Clock Out',
    LEAVE: 'Leave Approved',
};

const sameLocalDay = (left, right) => {
    if (!(left instanceof Date) || !(right instanceof Date)) return false;
    return left.getFullYear() === right.getFullYear()
        && left.getMonth() === right.getMonth()
        && left.getDate() === right.getDate();
};

const buildActivityEntriesFromRecord = (record) => {
    if (!record) return [];

    const entries = [];
    const clockIn = record.clockIn ? new Date(record.clockIn) : null;
    const clockOut = record.clockOut ? new Date(record.clockOut) : null;
    const breakStartedAt = record.breakStartedAt ? new Date(record.breakStartedAt) : null;

    if (clockIn && !Number.isNaN(clockIn.getTime())) {
        entries.push({ id: `${record.id}-clock-in`, type: 'CLOCK_IN', timestamp: clockIn.toISOString() });
    }

    if (breakStartedAt && !Number.isNaN(breakStartedAt.getTime())) {
        entries.push({ id: `${record.id}-break-start`, type: 'BREAK_START', timestamp: breakStartedAt.toISOString() });
    }

    if (clockOut && !Number.isNaN(clockOut.getTime())) {
        const breakDurationSeconds = Number(record.breakDuration || 0);
        if (breakDurationSeconds > 0) {
            const breakEndAt = new Date(clockOut.getTime() - (breakDurationSeconds * 1000));
            if (!Number.isNaN(breakEndAt.getTime())) {
                entries.push({ id: `${record.id}-break-end`, type: 'BREAK_END', timestamp: breakEndAt.toISOString() });
            }
        }

        entries.push({ id: `${record.id}-clock-out`, type: 'CLOCK_OUT', timestamp: clockOut.toISOString() });
    }

    return entries.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
};

const Dashboard = () => {
    const navigate = useNavigate();
    const { user, token, logout } = useAuth();
    const avatarSrc = resolveAvatarUrl(user?.avatarUrl);
    const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
    const [isClockedIn, setIsClockedIn] = useState(false);
    const [isClockingIn, setIsClockingIn] = useState(false);
    const [announcements, setAnnouncements] = useState([]);
    const [selectedAnnouncement, setSelectedAnnouncement] = useState(null);
    const [showAnnouncementDetail, setShowAnnouncementDetail] = useState(false);
    const [unreadCount, setUnreadCount] = useState(0);
    const [readAnnouncements, setReadAnnouncements] = useState(new Set());
    const [activityEntries, setActivityEntries] = useState([]);
    const [currentTime, setCurrentTime] = useState(new Date());

    const location = useLocation();

    const NAV_ITEMS = [
        { id: 'dashboard', label: 'Dashboard' },
        { id: 'attendance', label: 'Log Hours' },
        { id: 'leave', label: 'Leave Application' },
        { id: 'profile', label: 'Profile' },
        { id: 'settings', label: 'Settings' },
    ];

    // derive active tab from current pathname
    const getActiveId = () => {
        const p = location.pathname;
        if (p.startsWith('/attendance')) return 'attendance';
        if (p.startsWith('/leave')) return 'leave';
        if (p.startsWith('/profile')) return 'profile';
        if (p.startsWith('/settings')) return 'settings';
        return 'dashboard';
    };

    const [enter, setEnter] = useState(false);
    useEffect(() => {
        const t = setTimeout(() => setEnter(true), 10);
        return () => clearTimeout(t);
    }, [location.pathname]);

    useEffect(() => {
        const timer = setInterval(() => setCurrentTime(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        const fetchAttendanceData = async () => {
            if (!token) {
                // no token -> go back to login
                navigate('/');
                return;
            }

            try {
                const attendanceResponse = await axios.get('http://localhost:8080/api/attendance/me', {
                    headers: {
                        'Authorization': `Bearer ${token}`
                    }
                });
                const records = Array.isArray(attendanceResponse.data?.records) ? attendanceResponse.data.records : [];
                const today = new Date();
                const todayRecord = records.find((record) => {
                    const clockIn = record?.clockIn ? new Date(record.clockIn) : null;
                    return clockIn && !Number.isNaN(clockIn.getTime()) && sameLocalDay(clockIn, today);
                }) || null;

                setIsClockedIn(Boolean(attendanceResponse.data?.isClockedIn));
                // Build attendance entries from today's record
                const attendanceEntries = buildActivityEntriesFromRecord(todayRecord);

                // Also fetch leave requests for the current user and include only APPROVED ones
                let leaveEntries = [];
                try {
                    const leaveResp = await axios.get('http://localhost:8080/api/leave-requests/me', {
                        headers: { 'Authorization': `Bearer ${token}` }
                    });
                    const leaves = Array.isArray(leaveResp.data) ? leaveResp.data : [];
                    // Include both approved and rejected leave requests in the activity log
                    const nonPending = leaves.filter(l => {
                        const s = (l.status || '').toUpperCase();
                        return s === 'APPROVED' || s === 'REJECTED';
                    });
                    leaveEntries = nonPending.map(l => ({
                        id: `leave-${l.id}`,
                        type: 'LEAVE',
                        // createdAt may be present as ISO string; fallback to startDate if missing
                        timestamp: l.createdAt || l.startDate || new Date().toISOString(),
                        meta: l,
                    }));
                } catch (e) {
                    // Non-fatal: leave fetching failed — just continue with attendance entries
                    console.error('Error fetching leave requests for activity log:', e);
                }

                // Merge attendance and leave entries, newest first
                const merged = [...attendanceEntries, ...leaveEntries].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
                setActivityEntries(merged);
            } catch (error) {
                console.error('Error fetching attendance data:', error);
            }
        };
        fetchAttendanceData();
    }, [token, navigate]);

    useEffect(() => {
        const fetchAnnouncements = async () => {
            try {
                const response = await axios.get('http://localhost:8080/api/announcements/all?page=0&size=1000');
                setAnnouncements(response.data.content);
            } catch (error) {
                console.error('Error fetching announcements:', error);
            }
        };
        fetchAnnouncements();
    }, []);

    useEffect(() => {
        const fetchUnreadCount = async () => {
            if (!token) return;
            try {
                const response = await axios.get('http://localhost:8080/api/announcements/unread/count', {
                    headers: {
                        'Authorization': `Bearer ${token}`
                    }
                });
                setUnreadCount(response.data.unreadCount);
            } catch (error) {
                if (error.response?.status === 401) {
                    setUnreadCount(0);
                    return;
                }
                console.error('Error fetching unread count:', error);
            }
        };
        fetchUnreadCount();

        // Poll every 5 seconds for real-time updates
        const interval = setInterval(fetchUnreadCount, 5000);
        return () => clearInterval(interval);
    }, [token]);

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

    const handleAnnouncementClick = (announcement) => {
        setSelectedAnnouncement(announcement);
        setShowAnnouncementDetail(true);

        // Mark as read
        if (token && !readAnnouncements.has(announcement.id)) {
            axios.post(`http://localhost:8080/api/announcements/${announcement.id}/read`, {}, {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            }).then(() => {
                setReadAnnouncements(prev => new Set([...prev, announcement.id]));
                setUnreadCount(Math.max(0, unreadCount - 1));
            }).catch(error => console.error('Error marking as read:', error));
        }
    };

    const handleCloseAnnouncementDetail = () => {
        setShowAnnouncementDetail(false);
        setSelectedAnnouncement(null);
    };


    const formatDate = (dateString) => {
        if (!dateString) return '';
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    const handleDashboardClockIn = async () => {
        if (!token) {
            navigate('/');
            return;
        }

        try {
            setIsClockingIn(true);
            await axios.post('http://localhost:8080/api/attendance/clock-in', {}, {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });
            setIsClockedIn(true);
            navigate('/attendance');
        } catch (error) {
            console.error('Error clocking in from dashboard:', error);
            if (error.response?.status === 400) {
                setIsClockedIn(true);
                navigate('/attendance');
            }
        } finally {
            setIsClockingIn(false);
        }
    };




    const handleNavClick = (id) => {
        if (id === 'dashboard') navigate('/dashboard', { replace: true });
        else if (id === 'attendance') navigate('/attendance', { replace: true });
        else if (id === 'leave') navigate('/leave', { replace: true });
        else if (id === 'profile') navigate('/profile', { replace: true });
        else if (id === 'settings') navigate('/settings', { replace: true });
    };

    return (
        <div className="dashboard">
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

            {/* Announcement Detail Modal */}
            {showAnnouncementDetail && selectedAnnouncement && (
                <div className="modal-overlay">
                    <div className="modal-content announcement-detail-modal">
                        <div className="announcement-detail-header">
                            <h3 style={{ margin: 0, marginBottom: '8px' }}>Announcement</h3>
                            <span className={`announcement-type-badge ${selectedAnnouncement.type?.toLowerCase() || 'info'}`}>
                                {selectedAnnouncement.type || 'INFO'}
                            </span>
                            <span className="announcement-byline">By Admin</span>
                            <span className="announcement-detail-date">{formatDate(selectedAnnouncement.createdAt)}</span>
                        </div>
                        <div className="announcement-detail-content">
                            <p>{selectedAnnouncement.content}</p>
                        </div>
                        <div className="modal-buttons">
                            <button className="btn-confirm" onClick={handleCloseAnnouncementDetail}>Close</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Sidebar */}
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

                <button className="sidebar__logout" onClick={handleLogoutClick}>Logout</button>
            </aside>

            {/* Main */}
            <main className={`main ${enter ? 'enter' : ''}`}>
                {/* Welcome Header Container */}
                <div className="page-header">
                    <h1 className="page-title">Dashboard</h1>
                    <span className="page-datetime">{formatDateTime(currentTime)}</span>
                </div>

                <section className="welcome-container">
                    <div className="avatar">
                        {avatarSrc ? (
                            <img src={avatarSrc} alt="Profile Avatar" className="avatar-image" />
                        ) : (
                            '👤'
                        )}
                    </div>
                    <div className="welcome-content">
                        <h1>
                            Welcome,<br />
                            <span>{user?.lastName}, {user?.firstName}</span>
                        </h1>
                        <button
                            className="dashboard-clock-in"
                            onClick={handleDashboardClockIn}
                            disabled={isClockedIn || isClockingIn}
                        >
                            {isClockedIn ? 'Already Clocked In' : isClockingIn ? 'Clocking In...' : 'Clock In'}
                        </button>
                    </div>
                </section>

                {/* Content */}
                <section className="content-stack">
                    <div className="content-row announcement-row">
                        {/* Announcement Board */}
                        <div className="card announcement">
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <h3>Announcement Board</h3>
                                {unreadCount > 0 && (
                                    <span className="unread-badge">{unreadCount}</span>
                                )}
                            </div>
                            <div className="card-box">
                                {announcements.length > 0 ? (
                                    <ul className="announcements-list">
                                        {announcements.map((announcement) => (
                                            <li
                                                key={announcement.id}
                                                className={`announcement-item ${announcement.type?.toLowerCase() || 'info'} ${readAnnouncements.has(announcement.id) ? 'read' : 'unread'}`}
                                                onClick={() => handleAnnouncementClick(announcement)}
                                                style={{ cursor: 'pointer' }}
                                            >
                                                <div className="announcement-preview">
                                                    <p className="announcement-text">
                                                        {announcement.content.length > 100
                                                            ? announcement.content.substring(0, 100) + '...'
                                                            : announcement.content}
                                                    </p>
                                                    <span className="announcement-date">
                                                        {formatDate(announcement.createdAt)}
                                                    </span>
                                                </div>
                                            </li>
                                        ))}
                                    </ul>
                                ) : (
                                    <p>No announcements available.</p>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="content-row activity-row">
                        {/* Activity Log */}
                        <div className="card activity">
                            <h3>Activity Log</h3>
                            <div className="card-box">
                                {activityEntries.length > 0 ? (
                                    <ul className="activity-log-list">
                                        {activityEntries.map((entry) => {
                                            // compute label dynamically for leave entries based on status
                                            let label = ACTIVITY_LABELS[entry.type] || entry.type;
                                            if (entry.type === 'LEAVE' && entry.meta && entry.meta.status) {
                                                const s = String(entry.meta.status).trim().toUpperCase();
                                                if (s === 'APPROVED') label = 'Leave Approved';
                                                else if (s === 'REJECTED') label = 'Leave Rejected';
                                                else label = `Leave ${entry.meta.status}`;
                                            }

                                            const status = entry.meta?.status ? String(entry.meta.status).trim().toUpperCase() : '';
                                            const statusClass = entry.type === 'LEAVE' && status ? `activity-log-label-chip--${status.toLowerCase()}` : '';
                                            const itemStatusClass = entry.type === 'LEAVE' && status ? `activity-log-item--${status.toLowerCase()}` : '';

                                            return (
                                                <li key={entry.id} className={`activity-log-item activity-log-item--${entry.type.toLowerCase()} ${itemStatusClass}`}>
                                                    <div className="activity-log-item__header">
                                                        <span className={`activity-log-label-chip activity-log-label-chip--${entry.type.toLowerCase()} ${statusClass}`}>
                                                            {label}
                                                        </span>
                                                        <span className="activity-log-time">
                                                            {formatDate(entry.timestamp)}
                                                        </span>
                                                    </div>
                                                    {/* Optional details for leave entries */}
                                                    {entry.type === 'LEAVE' && entry.meta && (
                                                        <div className="activity-log-item__body">
                                                            <div className="activity-leave-type">{entry.meta.leaveType || 'Leave'}</div>
                                                            <div className="activity-leave-subject">{entry.meta.subject || ''}</div>
                                                            <div className="activity-leave-days">{entry.meta.totalDays ? `${entry.meta.totalDays} day(s)` : ''}</div>
                                                        </div>
                                                    )}
                                                </li>
                                            );
                                        })}
                                    </ul>
                                ) : (
                                    <p className="activity-empty">No attendance activity logged yet.</p>
                                )}
                            </div>
                        </div>
                    </div>
                </section>
            </main>
        </div>
    );
};

export default Dashboard;