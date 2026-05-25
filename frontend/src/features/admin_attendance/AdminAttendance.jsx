import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../shared/hooks/useAuth';
import {
  calculateAttendanceDurations,
  formatDate,
  formatDateTime,
  formatDurationHM,
  formatTime,
  parseBackendDate,
} from '../../shared/utils/utils';
import '../dashboard/Dashboard.css';
import '../admin_dashboard/AdminDashboard.css';
import './AdminAttendance.css';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Team Overview' },
  { id: 'attendance', label: 'Attendance Log' },
  { id: 'leave', label: 'Leave Approvals' },
  { id: 'profile', label: 'Profile' },
  { id: 'settings', label: 'Settings' },
];

const AdminAttendance = () => {
  const navigate = useNavigate();
  const { logout, token } = useAuth();
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [memberAttendance, setMemberAttendance] = useState([]);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const fetchAdminAttendance = async () => {
      if (!token) {
        navigate('/');
        return;
      }

      try {
        const response = await axios.get('http://localhost:8080/api/attendance/admin/overview', {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        setMemberAttendance(Array.isArray(response.data?.members) ? response.data.members : []);
      } catch (error) {
        console.error('Error fetching admin attendance:', error);
        navigate('/admin-dashboard');
      }
    };

    fetchAdminAttendance();
  }, [navigate, token]);

  const rows = memberAttendance.map((member, index) => {
    const statusValue = String(member?.status || '').trim();
    const statusKey = statusValue.toLowerCase();
    const clockInDate = parseBackendDate(member?.clockIn);
    const isClockedIn = statusKey === 'clocked-in' || statusKey === 'on_break' || (!member?.clockOut && Boolean(clockInDate));
    const attendanceDurations = isClockedIn ? calculateAttendanceDurations(member, currentTime) : null;
    let status = 'Absent';
    let attendanceType = 'Absent';

    if (clockInDate) {
      // Determine attendance type by clock-in time per rules:
      // Present: <= 9:00AM
      // Late: >= 9:01AM and <= 10:00AM
      // Absent: > 10:00AM
      const clockInMinutes = clockInDate.getHours() * 60 + clockInDate.getMinutes();
      if (clockInMinutes <= 9 * 60) {
        attendanceType = 'Present';
      } else if (clockInMinutes >= 9 * 60 + 1 && clockInMinutes <= 10 * 60) {
        attendanceType = 'Late';
      } else {
        attendanceType = 'Absent';
      }

      if (isClockedIn) {
        status = 'Clocked-in';
      } else {
        status = attendanceType === 'Present' ? 'Present' : (attendanceType === 'Late' ? 'Late' : 'Absent');
      }
    } else {
      attendanceType = 'Absent';
      status = 'Absent';
    }

    const hoursValue = isClockedIn
      ? formatDurationHM(Math.floor((attendanceDurations?.workedSeconds || 0) / 60))
      : member?.hours != null
        ? formatDurationHM(Math.floor(Number(member.hours) * 60))
        : '-';

    return {
      id: member?.id || index + 1,
      name: member?.name || member?.email || 'Member',
      date: member?.date ? formatDate(member.date) : '-',
      clockIn: formatTime(member?.clockIn),
      clockOut: formatTime(member?.clockOut),
      hours: hoursValue,
      status,
      attendanceType,
    };
  });

  // Build stats from attendanceType so they correspond to the Attendance column
  const attendanceCounts = rows.reduce(
    (acc, row) => {
      const t = row.attendanceType || 'Absent';
      if (t === 'Present') acc.present += 1;
      else if (t === 'Late') acc.late += 1;
      else acc.absent += 1;
      // Keep clocked-in as a separate visual stat (how many are currently clocked in)
      if (row.status === 'Clocked-in') acc.clockedIn += 1;
      return acc;
    },
    { present: 0, absent: 0, late: 0, clockedIn: 0 }
  );

  const statCards = [
    { title: 'Present', value: attendanceCounts.present },
    { title: 'Absent', value: attendanceCounts.absent },
    { title: 'Late', value: attendanceCounts.late },
    { title: 'Clocked-in', value: attendanceCounts.clockedIn },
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
    return () => { clearTimeout(t); setEnter(false); };
  }, [location.pathname]);

  const handleNavClick = (id) => {
    if (id === 'dashboard') navigate('/admin-dashboard');
    else if (id === 'attendance') navigate('/admin-attendance');
    else if (id === 'leave') navigate('/admin-leave');
    else if (id === 'profile') navigate('/admin-profile');
    else if (id === 'settings') navigate('/admin-settings');
  };

  const handleLogoutClick = () => setShowLogoutConfirm(true);
  const handleLogoutCancel = () => setShowLogoutConfirm(false);
  const handleLogoutConfirm = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="dashboard admin-page admin-attendance-page">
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

      <aside className="sidebar">
        <div className="sidebar__brand">
          <span className="logo">WorkForce<br />Portal</span>
        </div>

        <nav className="nav">
          {NAV_ITEMS.map(({ id, label }) => (
            <button key={id} className={`nav-item ${id === getActiveId() ? 'nav-item--active' : ''}`} onClick={() => handleNavClick(id)}>
              {label}
            </button>
          ))}
        </nav>

        <div className="sidebar__spacer" />
        <button className="sidebar__logout" onClick={handleLogoutClick}>Logout</button>
      </aside>

      <main className={`main ${enter ? 'enter' : ''}`}>
        <section className="admin-page-header">
          <h1 className="admin-page-title">Attendance Log</h1>
          <div className="admin-header-meta">
            <span className="admin-header-tag">ADMIN</span>
            <span className="admin-page-datetime">{formatDateTime(currentTime)}</span>
          </div>
        </section>

        <section className="content-stack admin-stats-stack">
          <div className="stats-row">
            {statCards.map((s, idx) => (
              <div key={idx} className="stat-card">
                <div className="stat-title">{s.title}</div>
                <div className="stat-value">{s.value}</div>
              </div>
            ))}
          </div>

          <div className="bottom-row">
            <div className="card">
              <h3>Employee Attendance</h3>
              <div className="card-box attendance-table-wrap">
                <table className="attendance-table">
                  <thead>
                    <tr>
                      <th>Employee</th>
                      <th>Date</th>
                      <th>Clocked in</th>
                      <th>Clocked Out</th>
                        <th>Hours</th>
                        <th>Attendance</th>
                        <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(r => (
                      <tr key={r.id}>
                        <td>{r.name}</td>
                        <td>{r.date}</td>
                        <td>{r.clockIn}</td>
                        <td>{r.clockOut}</td>
                        <td>{r.hours}</td>
                        <td>{r.attendanceType}</td>
                        <td>
                          <span className={`status-badge status-${(r.status || '').toString().toLowerCase().replace(/\s+/g, '-')}`}>
                            {r.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Summary card removed - table now takes full width */}
          </div>
        </section>
      </main>
    </div>
  );
};

export default AdminAttendance;
