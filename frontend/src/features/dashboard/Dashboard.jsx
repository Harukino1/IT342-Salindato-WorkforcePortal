import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../../shared/hooks/useAuth';
import './Dashboard.css';

const Dashboard = () => {
    const navigate = useNavigate();
    const { user, token, logout } = useAuth();
    const [loading, setLoading] = useState(true);
    const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
    const [isClockedIn, setIsClockedIn] = useState(false);
    const [isClockingIn, setIsClockingIn] = useState(false);
    const [announcements, setAnnouncements] = useState([]);
    const [selectedAnnouncement, setSelectedAnnouncement] = useState(null);
    const [showAnnouncementDetail, setShowAnnouncementDetail] = useState(false);

    const location = useLocation();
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
        const fetchAttendanceData = async () => {
            if (!token) {
                // no token -> go back to login and stop the loading state so the page doesn't hang
                navigate('/');
                setLoading(false);
                return;
            }

            try {
                const attendanceResponse = await axios.get('http://localhost:8080/api/attendance/me', {
                    headers: {
                        'Authorization': `Bearer ${token}`
                    }
                });
                setIsClockedIn(Boolean(attendanceResponse.data?.isClockedIn));
            } catch (error) {
                console.error('Error fetching attendance data:', error);
            } finally {
                setLoading(false);
            }
        };
        fetchAttendanceData();
    }, [token, navigate]);

    useEffect(() => {
        const fetchAnnouncements = async () => {
            try {
                const response = await axios.get('http://localhost:8080/api/announcements/all');
                const sortedAnnouncements = response.data.sort((a, b) => {
                    return new Date(b.createdAt) - new Date(a.createdAt);
                });
                setAnnouncements(sortedAnnouncements);
            } catch (error) {
                console.error('Error fetching announcements:', error);
            }
        };
        fetchAnnouncements();
    }, []);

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
    };

    const handleCloseAnnouncementDetail = () => {
        setShowAnnouncementDetail(false);
        setSelectedAnnouncement(null);
    };

    const getAdminName = (adminId) => {
        // This is a placeholder - in a real app, you'd fetch admin details from the server
        return 'Management';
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



const NAV_ITEMS = [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'attendance', label: 'Log Hours' },
    { id: 'leave', label: 'Leave Application' },
    { id: 'profile', label: 'Profile' },
    { id: 'settings', label: 'Settings' },
];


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
                    <div className="modal-content">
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
                        <h3>Announcement</h3>
                        <div className="announcement-detail-header">
                            <span className="announcement-date">{formatDate(selectedAnnouncement.createdAt)}</span>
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
                <section className="welcome-container">
                    <div className="avatar">👤</div>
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
                            <h3>Announcement Board</h3>
                            <div className="card-box">
                                {announcements.length > 0 ? (
                                    <ul className="announcements-list">
                                        {announcements.map((announcement) => (
                                            <li
                                                key={announcement.id}
                                                className="announcement-item"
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
                                    <>
                                        <p>No announcements yet.</p>
                                        <p>Solomon 4:7</p>
                                        <p>"You are altogether beautiful, my love; there is no flaw in you</p>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="content-row activity-row">
                        {/* Activity Log */}
                        <div className="card activity">
                            <h3>Activity Log</h3>
                            <div className="card-box">
                                <ul>
                                    <li>Wakey Wakey</li>
                                    <li>It's time for school</li>
                                    <li>C'mon wake up!</li>
                                </ul>
                            </div>
                        </div>
                    </div>
                </section>
            </main>
        </div>
    );
};

export default Dashboard;