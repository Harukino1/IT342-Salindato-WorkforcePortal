import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../../shared/hooks/useAuth';
import { formatDateTime, resolveAvatarUrl } from '../../shared/utils/utils';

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
        <div className="flex h-screen w-screen gap-[30px] overflow-hidden bg-app p-[30px] font-display text-ink max-[768px]:h-full max-[768px]:w-full max-[768px]:flex-col max-[768px]:p-5">
            {/* Logout Confirmation Modal */}
            {showLogoutConfirm && (
                <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/50">
                    <div className="w-[90%] max-w-[400px] rounded-card border border-border-strong bg-panel p-8 text-center text-ink shadow-modal">
                        <h3 className="mb-4 text-ink">Confirm Logout</h3>
                        <p className="mb-6 text-ink-muted">Are you sure you want to logout?</p>
                        <div className="flex justify-center gap-4">
                            <button className="cursor-pointer rounded-tiny border-0 bg-border-strong px-6 py-3 text-base text-ink transition-all duration-300 ease-[ease] hover:bg-border-hover" onClick={handleLogoutCancel}>Cancel</button>
                            <button className="cursor-pointer rounded-tiny border-0 bg-danger px-6 py-3 text-base text-white transition-all duration-300 ease-[ease] hover:bg-danger-deep" onClick={handleLogoutConfirm}>Logout</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Announcement Detail Modal */}
            {showAnnouncementDetail && selectedAnnouncement && (
                <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/50">
                    <div className="scrollbar-slim max-h-[88vh] w-[92vw] max-w-[760px] overflow-y-auto rounded-card border border-border-strong bg-panel p-10 text-ink shadow-modal">
                        <div className="mb-5 border-b border-border-strong pb-4">
                            <h3 className="mb-2 text-[1.9rem] font-extrabold tracking-[-0.02em] text-ink">Announcement</h3>
                            <span className={`mr-3 mb-2 inline-block rounded-small border px-3 py-1.5 text-xs font-bold uppercase ${selectedAnnouncement.type?.toLowerCase() === 'warning' ? 'border-warning/40 bg-warning/20 text-[#fed7aa]' : selectedAnnouncement.type?.toLowerCase() === 'critical' ? 'border-danger/40 bg-danger/20 text-[#fca5a5]' : 'border-accent/40 bg-accent/20 text-accent-soft'}`}>
                                {selectedAnnouncement.type || 'INFO'}
                            </span>
                            <span className="mt-2 block text-[13px] font-semibold italic text-ink-muted">By Admin</span>
                            <span className="mt-2 block text-[13px] font-semibold text-[#cbd5e1]">{formatDate(selectedAnnouncement.createdAt)}</span>
                        </div>
                        <div className="mb-6 whitespace-pre-wrap break-words leading-[1.75] text-ink">
                            <p className="m-0 text-[1.12rem] font-extrabold">{selectedAnnouncement.content}</p>
                        </div>
                        <div className="flex justify-center gap-4">
                            <button className="min-w-[120px] cursor-pointer rounded-tiny border-0 bg-danger px-[1.7rem] py-[0.9rem] text-[1.05rem] font-extrabold text-white transition-all duration-300 ease-[ease] hover:bg-danger-deep" onClick={handleCloseAnnouncementDetail}>Close</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Sidebar */}
            <aside className="flex h-full w-[280px] shrink-0 flex-col justify-start rounded-panel bg-surface px-5 py-[30px] shadow-panel max-[768px]:h-auto max-[768px]:w-full max-[768px]:flex-row max-[768px]:gap-2.5 max-[768px]:overflow-x-auto max-[768px]:p-2.5">
                <div>
                    <span className="mb-[30px] block w-full text-center text-[32px] font-bold leading-[1.3] tracking-[-0.02em] text-brand-gradient max-[768px]:mb-0 max-[768px]:shrink-0">WorkForce<br />Portal</span>
                </div>

                <nav className="flex flex-1 flex-col gap-3 max-[768px]:flex-row max-[768px]:gap-2.5">
                    {NAV_ITEMS.map(({ id, label }) => (
                        <button
                            key={id}
                            className={`flex cursor-pointer select-none items-center rounded-card border-0 bg-transparent px-[18px] py-[14px] text-left text-base text-ink transition-all duration-300 ease-[ease] hover:bg-brand-gradient hover:text-white max-[768px]:flex-1 max-[768px]:px-3 max-[768px]:py-2.5 max-[768px]:text-center ${id === getActiveId() ? 'bg-brand-gradient font-semibold text-white shadow-accent' : ''}`}
                            onClick={() => handleNavClick(id)}
                        >
                            {label}
                        </button>
                    ))}
                </nav>

                <button className="mt-auto cursor-pointer rounded-card border-0 bg-danger px-[14px] py-[14px] text-base font-bold text-white transition-all duration-300 ease-[ease] hover:shadow-danger max-[768px]:mt-0 max-[768px]:shrink-0" onClick={handleLogoutClick}>Logout</button>
            </aside>

            {/* Main */}
            <main data-enter={enter} className="flex h-full flex-1 animate-fade-in flex-col overflow-hidden rounded-panel bg-surface p-[30px] shadow-panel-soft max-[768px]:mt-5 max-[768px]:p-5">
                {/* Welcome Header Container */}
                <div className="flex items-baseline justify-between gap-3 max-[768px]:flex-col max-[768px]:items-start max-[768px]:gap-1.5">
                    <h1 className="text-[28px] font-bold tracking-[-0.03em] text-white">Dashboard</h1>
                    <span className="whitespace-nowrap text-sm text-accent-soft">{formatDateTime(currentTime)}</span>
                </div>

                <section className="mb-[30px] flex shrink-0 items-center gap-[30px] rounded-panel bg-surface p-[30px] shadow-card max-[768px]:flex-col max-[768px]:items-start max-[768px]:gap-[15px] max-[768px]:p-5">
                    <div className="flex h-[100px] w-[100px] items-center justify-center overflow-hidden rounded-full border-2 border-border-base bg-surface text-[40px] text-white max-[768px]:h-20 max-[768px]:w-20 max-[768px]:text-[32px]">
                        {avatarSrc ? (
                            <img src={avatarSrc} alt="Profile Avatar" className="block h-full w-full object-cover" />
                        ) : (
                            '👤'
                        )}
                    </div>
                    <div className="flex flex-col gap-3.5">
                        <h1 className="text-[28px] text-white">
                            Welcome,<br />
                            <span className="font-bold text-accent-soft">{user?.lastName}, {user?.firstName}</span>
                        </h1>
                        <button
                            className="self-start rounded-field border-0 bg-brand-gradient px-[18px] py-2.5 font-bold text-white transition-[box-shadow,opacity] duration-300 ease-[ease] enabled:hover:shadow-[0_8px_24px_rgba(99,102,241,0.45)] disabled:cursor-not-allowed disabled:opacity-[0.65]"
                            onClick={handleDashboardClockIn}
                            disabled={isClockedIn || isClockingIn}
                        >
                            {isClockedIn ? 'Already Clocked In' : isClockingIn ? 'Clocking In...' : 'Clock In'}
                        </button>
                    </div>
                </section>

                {/* Content */}
                <section className="flex min-h-0 flex-1 flex-row items-stretch gap-[22px] max-[768px]:flex-col max-[768px]:gap-5">
                    <div className="flex h-full min-h-0 min-w-0 flex-[2.1] max-[768px]:w-full max-[768px]:flex-1">
                        {/* Announcement Board */}
                        <div className="flex h-full min-h-[620px] w-full min-w-0 flex-col overflow-hidden rounded-panel border border-border-base bg-surface p-[25px] shadow-card">
                            <div className="mb-4 flex shrink-0 items-center justify-between">
                                <h3 className="text-xl text-white">Announcement Board</h3>
                                {unreadCount > 0 && (
                                    <span className="ml-3 inline-flex h-6 w-6 items-center justify-center rounded-full bg-brand-gradient text-xs font-bold text-white shadow-[0_4px_12px_rgba(99,102,241,0.4)]">{unreadCount}</span>
                                )}
                            </div>
                            <div className="scrollbar-slim min-h-0 flex-1 overflow-y-auto rounded-card border border-dashed border-border-base bg-surface p-5 text-ink">
                                {announcements.length > 0 ? (
                                    <ul className="scrollbar-slim flex max-h-[520px] flex-col gap-3 overflow-y-auto pr-2">
                                        {announcements.map((announcement) => {
                                            const announcementType = announcement.type?.toLowerCase() || 'info';
                                            const isRead = readAnnouncements.has(announcement.id);
                                            const borderTone = announcementType === 'warning' ? 'border-l-warning' : announcementType === 'critical' ? 'border-l-danger' : 'border-l-accent';
                                            const surfaceTone = isRead
                                                ? 'border-border-strong bg-panel'
                                                : announcementType === 'warning'
                                                    ? 'border-warning bg-[#2a1f1a] shadow-[0_0_8px_rgba(249,115,22,0.3)]'
                                                    : announcementType === 'critical'
                                                        ? 'border-danger bg-[#2a1a1a] shadow-[0_0_8px_rgba(239,68,68,0.3)]'
                                                        : 'border-accent bg-[#1a1a2e] shadow-[0_0_8px_rgba(99,102,241,0.3)]';

                                            return (
                                                <li
                                                    key={announcement.id}
                                                    className={`cursor-pointer rounded-control border-2 border-l-4 p-3.5 transition-all duration-300 ease-[ease] hover:bg-panel-soft hover:shadow-[0_4px_12px_rgba(79,70,229,0.2)] ${borderTone} ${surfaceTone}`}
                                                    onClick={() => handleAnnouncementClick(announcement)}
                                                >
                                                    <div className="flex flex-col gap-2">
                                                        <p className="m-0 break-words text-sm leading-[1.5] text-ink">
                                                            {announcement.content.length > 100
                                                                ? announcement.content.substring(0, 100) + '...'
                                                                : announcement.content}
                                                        </p>
                                                        <span className="text-xs text-ink-muted">
                                                            {formatDate(announcement.createdAt)}
                                                        </span>
                                                    </div>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                ) : (
                                    <p>No announcements available.</p>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="flex h-full min-h-0 min-w-0 flex-1 max-[768px]:w-full max-[768px]:flex-1">
                        {/* Activity Log */}
                        <div className="flex h-full w-full min-w-0 flex-col overflow-hidden rounded-panel border border-border-base bg-surface p-[25px] shadow-card">
                            <h3 className="mb-4 shrink-0 text-xl text-white">Activity Log</h3>
                            <div className="scrollbar-slim min-h-0 flex-1 overflow-y-auto rounded-card border border-solid border-white/[0.06] bg-white/[0.02] p-5 text-ink">
                                {activityEntries.length > 0 ? (
                                    <ul className="flex flex-col gap-3">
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
                                            const typeKey = entry.type.toLowerCase();
                                            const isLeave = entry.type === 'LEAVE';

                                            let itemTone = 'border-l-accent bg-gradient-to-b from-accent/[0.12] to-accent-deep/[0.08]';
                                            if (isLeave && status === 'APPROVED') itemTone = 'border-l-green-deep bg-gradient-to-b from-green/[0.08] to-green/[0.02]';
                                            else if (isLeave && status === 'REJECTED') itemTone = 'border-l-danger bg-gradient-to-b from-danger/[0.08] to-danger/[0.02]';
                                            else if (typeKey === 'clock_in') itemTone = 'border-l-[#8b5cf6] bg-gradient-to-b from-[#8b5cf6]/[0.18] to-accent/[0.08]';
                                            else if (typeKey === 'break_start' || typeKey === 'break_end') itemTone = 'border-l-green bg-gradient-to-b from-green/[0.18] to-green/[0.08]';
                                            else if (typeKey === 'clock_out') itemTone = 'border-l-danger bg-gradient-to-b from-danger/[0.18] to-danger/[0.08]';

                                            let chipTone = 'bg-gradient-to-br from-[#64748b] to-[#475569] shadow-[0_6px_14px_rgba(71,85,105,0.18)]';
                                            if (isLeave && status === 'APPROVED') chipTone = 'bg-gradient-to-br from-green to-green-deep shadow-[0_6px_14px_rgba(34,197,94,0.22)]';
                                            else if (isLeave && status === 'REJECTED') chipTone = 'bg-gradient-to-br from-danger to-[#dc2626] shadow-[0_6px_14px_rgba(239,68,68,0.22)]';
                                            else if (typeKey === 'clock_in') chipTone = 'bg-gradient-to-br from-[#8b5cf6] to-accent shadow-[0_6px_14px_rgba(99,102,241,0.24)]';
                                            else if (typeKey === 'break_start' || typeKey === 'break_end') chipTone = 'bg-gradient-to-br from-green to-green-deep shadow-[0_6px_14px_rgba(34,197,94,0.22)]';
                                            else if (typeKey === 'clock_out') chipTone = 'bg-gradient-to-br from-danger to-[#dc2626] shadow-[0_6px_14px_rgba(239,68,68,0.22)]';

                                            return (
                                                <li key={entry.id} className={`rounded-field border border-accent/[0.12] border-l-4 px-4 py-3.5 shadow-[0_8px_18px_rgba(0,0,0,0.16)] ${itemTone}`}>
                                                    <div className="flex flex-col gap-2">
                                                        <span className={`inline-flex w-fit items-center rounded-full px-2.5 py-1.5 text-xs font-extrabold uppercase tracking-[0.04em] text-white ${chipTone}`}>
                                                            {label}
                                                        </span>
                                                        <span className="text-[13px] font-semibold text-[#cbd5e1]">
                                                            {formatDate(entry.timestamp)}
                                                        </span>
                                                    </div>
                                                    {/* Optional details for leave entries */}
                                                    {isLeave && entry.meta && (
                                                        <div>
                                                            <div>{entry.meta.leaveType || 'Leave'}</div>
                                                            <div>{entry.meta.subject || ''}</div>
                                                            <div>{entry.meta.totalDays ? `${entry.meta.totalDays} day(s)` : ''}</div>
                                                        </div>
                                                    )}
                                                </li>
                                            );
                                        })}
                                    </ul>
                                ) : (
                                    <p className="m-0 px-0.5 py-1.5 text-[15px] text-ink-muted">No attendance activity logged yet.</p>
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