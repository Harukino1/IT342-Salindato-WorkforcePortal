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
    let status;
    let attendanceType;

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

      // Status column: only show whether currently clocked in or not
      status = isClockedIn ? 'Clocked-In' : 'Clocked-Out';
    } else {
      attendanceType = 'Absent';
      status = 'Clocked-Out';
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

  const getStatusBadgeClass = (status) => {
    const key = String(status || '').toLowerCase().replace(/\s+/g, '-');
    if (key === 'present' || key === 'clocked-out') {
      return 'inline-block rounded-full border border-success/[0.18] bg-success/[0.06] px-[14px] py-1.5 text-xs font-extrabold uppercase tracking-[0.04em] text-success';
    }
    if (key === 'late') {
      return 'inline-block rounded-full border border-warning/[0.18] bg-warning/[0.06] px-[14px] py-1.5 text-xs font-extrabold uppercase tracking-[0.04em] text-warning';
    }
    if (key === 'absent') {
      return 'inline-block rounded-full border border-danger/[0.18] bg-danger/[0.06] px-[14px] py-1.5 text-xs font-extrabold uppercase tracking-[0.04em] text-danger';
    }
    if (key === 'clocked-in') {
      return 'inline-block rounded-full border border-[#b8860b]/20 bg-[#fbbf24]/[0.04] px-[14px] py-1.5 text-xs font-extrabold uppercase tracking-[0.04em] text-[#fbbf24]';
    }
    return 'inline-block rounded-full border border-border-strong bg-white/[0.04] px-[14px] py-1.5 text-xs font-extrabold uppercase tracking-[0.04em] text-ink-muted';
  };

  return (
    <div className="flex h-screen w-screen gap-[30px] overflow-hidden bg-app p-[30px] font-display text-ink max-[768px]:h-auto max-[768px]:w-full max-[768px]:flex-col max-[768px]:gap-5 max-[768px]:overflow-x-hidden max-[768px]:p-5 max-[480px]:gap-3 max-[480px]:p-3">
      {showLogoutConfirm && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/50">
          <div className="w-[90%] max-w-[400px] rounded-card border border-border-strong bg-panel p-8 text-center text-ink shadow-modal">
            <h3 className="mb-4 text-ink">Confirm Logout</h3>
            <p className="mb-6 text-ink-muted">Are you sure you want to logout?</p>
            <div className="flex justify-center gap-4">
              <button className="cursor-pointer rounded-tiny border-0 bg-border-strong px-6 py-3 text-base text-ink transition-all duration-300 hover:bg-border-hover" onClick={handleLogoutCancel}>Cancel</button>
              <button className="cursor-pointer rounded-tiny border-0 bg-danger px-6 py-3 text-base text-white transition-all duration-300 hover:bg-danger-deep" onClick={handleLogoutConfirm}>Logout</button>
            </div>
          </div>
        </div>
      )}

      <aside className="flex h-full w-[280px] shrink-0 flex-col rounded-panel bg-surface px-5 py-[30px] shadow-panel max-[768px]:h-auto max-[768px]:w-full max-[768px]:flex-row max-[768px]:items-start max-[768px]:gap-2.5 max-[768px]:overflow-x-auto max-[768px]:rounded-card max-[768px]:p-[15px]">
        <div>
          <span className="mb-[30px] block w-full text-center text-[32px] font-bold leading-[1.3] tracking-[-0.02em] text-brand-gradient max-[768px]:mb-0 max-[768px]:whitespace-nowrap max-[768px]:text-[24px]">WorkForce<br />Portal</span>
        </div>

        <nav className="flex flex-grow flex-col gap-3 max-[768px]:min-w-max max-[768px]:flex-row max-[768px]:flex-nowrap max-[768px]:gap-2.5">
          {NAV_ITEMS.map(({ id, label }) => (
            <button
              key={id}
              className={`flex cursor-pointer select-none items-center rounded-card border-0 px-[18px] py-[14px] text-left text-base transition-all duration-300 ease-[ease] max-[768px]:flex-none max-[768px]:whitespace-nowrap max-[768px]:px-3 max-[768px]:py-2.5 max-[768px]:text-center max-[768px]:text-sm ${id === getActiveId() ? 'bg-brand-gradient font-semibold text-white shadow-accent' : 'bg-transparent text-ink hover:bg-brand-gradient hover:text-white'}`}
              onClick={() => handleNavClick(id)}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="flex-1 max-[768px]:hidden" />
        <button className="mt-auto cursor-pointer rounded-card border-0 bg-danger px-[14px] py-[14px] text-base font-bold text-white transition-all duration-300 ease-[ease] hover:shadow-danger max-[768px]:mt-0 max-[768px]:whitespace-nowrap max-[768px]:px-3 max-[768px]:py-2.5 max-[768px]:text-sm" onClick={handleLogoutClick}>Logout</button>
      </aside>

      <main className={`flex h-full flex-1 flex-col overflow-hidden rounded-panel bg-surface p-[18px] shadow-panel-soft ${enter ? 'animate-admin-in' : ''}`}>
        <section className="mb-3 flex items-center justify-between gap-3">
          <h1 className="m-0 text-[28px] font-bold text-white">Attendance Log</h1>
          <div className="inline-flex items-center gap-2.5">
            <span className="inline-flex items-center rounded-full border border-accent-lighter/70 bg-brand-gradient px-2.5 py-[5px] text-[11px] font-extrabold uppercase tracking-[0.06em] text-white shadow-[0_6px_16px_rgba(79,70,229,0.35)]">ADMIN</span>
            <span className="text-sm text-accent-soft">{formatDateTime(currentTime)}</span>
          </div>
        </section>

        <section className="flex min-h-0 flex-1 flex-col gap-5">
          <div className="grid grid-cols-4 gap-3 max-[900px]:grid-cols-2">
            {statCards.map((s, idx) => (
              <div key={idx} className="flex h-20 flex-col items-start justify-center rounded-field border border-accent/[0.12] bg-gradient-to-b from-accent/[0.14] to-accent-deep/[0.06] px-3 py-2.5">
                <div className="text-xs text-accent-pale">{s.title}</div>
                <div className="mt-1.5 text-[22px] font-bold text-white">{s.value}</div>
              </div>
            ))}
          </div>

          <div className="grid min-h-0 flex-1 grid-cols-1 gap-4">
            <div className="flex min-h-0 flex-col rounded-card border border-border-base bg-surface p-4">
              <h3 className="mb-2.5 text-ink">Employee Attendance</h3>
              <div className="scrollbar-attendance min-h-0 flex-1 overflow-auto rounded-control bg-white/[0.02] px-7 py-[22px] text-ink">
                <table className="w-full border-collapse [&_thead_th]:border-b [&_thead_th]:border-white/[0.04] [&_thead_th]:bg-transparent [&_thead_th]:px-3 [&_thead_th]:py-[18px] [&_thead_th]:text-left [&_thead_th]:text-[13px] [&_thead_th]:font-bold [&_thead_th]:text-[#6b78ff] [&_tbody_td]:border-b [&_tbody_td]:border-white/[0.03] [&_tbody_td]:bg-transparent [&_tbody_td]:px-3 [&_tbody_td]:py-4 [&_tbody_td]:text-[#cbd5e1] [&_tbody_td:first-child]:font-bold [&_tbody_td:first-child]:text-[#e6eefc] [&_thead_th:nth-child(2)]:text-center [&_tbody_td:nth-child(2)]:text-center [&_thead_th:nth-child(5)]:text-center [&_tbody_td:nth-child(5)]:text-center [&_thead_th:nth-child(7)]:text-center [&_tbody_td:nth-child(7)]:text-center">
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
                          <span className={getStatusBadgeClass(r.status)}>
                            {r.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};

export default AdminAttendance;
