import { useState, useEffect, useCallback } from "react";
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../../shared/hooks/useAuth';
import {
    formatDateTime,
    parseBackendDate,
    formatTime,
    formatShortDate,
    formatDurationHM,
    formatDurationHMS,
    sameLocalDay,
    calculateAttendanceDurations,
    getRecentActivityDurations,
} from '../../shared/utils/utils';

// ── Types ──────────────────────────────────────────────────────────────────
/**
 * @typedef {{ id: number, date: string, clockIn: string, clockOut: string, hours: string }} ActivityEntry
 * @typedef {{ label: string, value: string, type: "present"|"absent"|"late" }} OverviewItem
 */

// ── Static data ────────────────────────────────────────────────────────────
const NAV_ITEMS = [
    { id: "dashboard",  label: "Dashboard" },
    { id: "attendance", label: "Log Hours" },
    { id: "leave",      label: "Leave Application" },
    { id: "profile",    label: "Profile" },
    { id: "settings",   label: "Settings" },
];

// Helper: Determine if a clock-in time qualifies as present/late/absent (pure function)
const getAttendanceStatus = (clockInTime) => {
    if (!clockInTime) return "absent";
    const clockInDate = parseBackendDate(clockInTime);
    if (!clockInDate) return "absent";
    const hour = clockInDate.getHours();
    const minute = clockInDate.getMinutes();
    const timeInMinutes = hour * 60 + minute;
    const nineAm = 9 * 60;      // 9:00 AM
    const tenAm = 10 * 60;      // 10:00 AM
    if (timeInMinutes >= nineAm && timeInMinutes < tenAm) {
        return "present";
    } else if (timeInMinutes >= tenAm) {
        return "late";
    }
    return "present"; // Early clock-in is also considered present
};

// Helper: Calculate monthly overview from records (pure function)
const calculateMonthlyOverview = (records) => {
    if (!records || records.length === 0) {
        return [
            { label: "Present", value: "0 days", type: "present" },
            { label: "Absent",  value: "0 days",  type: "absent"  },
            { label: "Late",    value: "0 days",  type: "late"    },
        ];
    }

    const today = new Date();
    const year = today.getFullYear();
    const month = today.getMonth();

    // Only count records from the current month up to today, and collapse duplicates per day.
    const dailyRecords = new Map();

    records.forEach((record) => {
        const clockInDate = parseBackendDate(record.clockIn);
        if (!clockInDate) return;

        const recordYear = clockInDate.getFullYear();
        const recordMonth = clockInDate.getMonth();
        const recordDay = clockInDate.getDate();

        if (recordYear !== year || recordMonth !== month) return;
        if (recordDay > today.getDate()) return;

        const dayKey = `${recordYear}-${String(recordMonth + 1).padStart(2, "0")}-${String(recordDay).padStart(2, "0")}`;
        const existing = dailyRecords.get(dayKey);

        // Keep the earliest clock-in for the day so the day-level status is deterministic.
        if (!existing || clockInDate < existing.clockInDate) {
            dailyRecords.set(dayKey, { ...record, clockInDate });
        }
    });

    const workedDays = dailyRecords.size;
    const lateDays = Array.from(dailyRecords.values()).reduce((count, record) => {
        return count + (getAttendanceStatus(record.clockInDate) === "late" ? 1 : 0);
    }, 0);

    // Present = total unique days you clocked in.
    // Absent = elapsed days this month minus unique worked days.
    const elapsedDays = today.getDate();
    const absentCount = Math.max(0, elapsedDays - workedDays);

    return [
        { label: "Present", value: `${workedDays} days`, type: "present" },
        { label: "Absent",  value: `${absentCount} days`,  type: "absent"  },
        { label: "Late",    value: `${lateDays} days`,  type: "late"    },
    ];
};

// ── Component ──────────────────────────────────────────────────────────────
export default function Attendance() {
    const navigate = useNavigate();
    const { token, logout } = useAuth();
    const [activeNav, setActiveNav]     = useState("attendance");
    const [currentTime, setCurrentTime] = useState(new Date());
    const [isClockedIn, setIsClockedIn] = useState(false);
    const [recentActivity, setRecentActivity] = useState([]);
    const [todayRecord, setTodayRecord] = useState(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
    const [showClockOutConfirm, setShowClockOutConfirm] = useState(false);
    const [isOnBreak, setIsOnBreak] = useState(false);
    const [monthlyOverview, setMonthlyOverview] = useState([
        { label: "Present", value: "0 days", type: "present" },
        { label: "Absent",  value: "0 days",  type: "absent"  },
        { label: "Late",    value: "0 days",  type: "late"    },
    ]);

    const todayKey = new Date().toISOString().slice(0, 10);

    const fetchAttendance = useCallback(async () => {
        if (!token) {
            navigate('/');
            return;
        }

        try {
            const response = await axios.get('http://localhost:8080/api/attendance/me', {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            const records = Array.isArray(response.data?.records) ? response.data.records : [];
            const now = new Date();
            const mappedRecords = records.map((record, index) => ({
                id: record.id || index + 1,
                date: formatShortDate(record.date || record.clockIn),
                clockIn: formatTime(record.clockIn),
                clockOut: formatTime(record.clockOut),
                raw: record,
            }));

            // Filter to ONLY today's record, strictly
            const today = records.find((record) => {
                const parsedClockIn = parseBackendDate(record.clockIn);
                if (!parsedClockIn) return false;
                return sameLocalDay(parsedClockIn, now);
            }) || null;

            // Calculate monthly overview from all records
            const overview = calculateMonthlyOverview(records);

            setIsClockedIn(Boolean(response.data?.isClockedIn));
            setTodayRecord(today);
            setIsOnBreak(Boolean(today?.status === "ON_BREAK"));
            setRecentActivity(mappedRecords);
            setMonthlyOverview(overview);
        } catch (error) {
            console.error('Error fetching attendance:', error);
            navigate('/');
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [navigate, token, todayKey]);

    // Live clock — updates every second for HH/MM/SS working hours display
    useEffect(() => {
        const timer = setInterval(() => setCurrentTime(new Date()), 1_000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        fetchAttendance();
    }, [fetchAttendance]);

    const handleNavClick = (id) => {
        setActiveNav(id);
        if (id === 'dashboard') navigate('/dashboard', { replace: true });
        else if (id === 'attendance') {/* stay */}
        else if (id === 'leave') navigate('/leave', { replace: true });
        else if (id === 'profile') navigate('/profile', { replace: true });
        else if (id === 'settings') navigate('/settings', { replace: true });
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

    const handleClockIn = async () => {
        if (!token) {
            navigate('/');
            return;
        }

        try {
            setIsSubmitting(true);
            await axios.post('http://localhost:8080/api/attendance/clock-in', {}, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });
            setIsOnBreak(false);
            await fetchAttendance();
        } catch (error) {
            console.error('Error clocking in:', error);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleClockOut = async () => {
        if (!token) {
            navigate('/');
            return;
        }

        try {
            setIsSubmitting(true);
            await axios.post('http://localhost:8080/api/attendance/clock-out', {}, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });
            await fetchAttendance();
        } catch (error) {
            console.error('Error clocking out:', error);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleClockOutClick = () => {
        setShowClockOutConfirm(true);
    };

    const handleClockOutConfirm = async () => {
        setShowClockOutConfirm(false);
        await handleClockOut();
    };

    const handleClockOutCancel = () => {
        setShowClockOutConfirm(false);
    };

    const handleBreakToggle = async () => {
        if (!isClockedIn || isSubmitting) return;

        const token = localStorage.getItem('token');
        if (!token) {
            navigate('/');
            return;
        }

        const breakEndpoint = isOnBreak ? 'http://localhost:8080/api/attendance/break/end' : 'http://localhost:8080/api/attendance/break/start';

        try {
            setIsSubmitting(true);
            await axios.post(breakEndpoint, {}, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });
            await fetchAttendance();
        } catch (error) {
            console.error('Error toggling break:', error);
        } finally {
            setIsSubmitting(false);
        }
    };

    const todayClockInDate = parseBackendDate(todayRecord?.clockIn);
    const todayClockOutDate = parseBackendDate(todayRecord?.clockOut);
    const todayDurations = calculateAttendanceDurations(todayRecord, currentTime);
    const displayedWorkingHours = formatDurationHMS(todayDurations.workedSeconds);
    const displayedBreakDuration = formatDurationHMS(todayDurations.totalBreakSeconds);
    const currentStatusLabel = !isClockedIn ? 'Clocked Out' : isOnBreak ? 'On Break' : 'Clocked In';

    return (
        <div className="flex h-screen gap-[30px] overflow-hidden bg-app p-[30px] font-display text-ink">
            {showLogoutConfirm && (
                <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/55">
                    <div className="w-[90%] max-w-[400px] rounded-card border border-border-strong bg-panel p-8 text-center text-ink shadow-modal">
                        <h3 className="mb-4 text-ink">Confirm Logout</h3>
                        <p className="mb-6 text-ink-muted">Are you sure you want to logout?</p>
                        <div className="flex justify-center gap-4">
                            <button className="cursor-pointer rounded-tiny border-0 bg-border-strong px-6 py-3 text-base text-ink transition-all duration-300 hover:bg-border-hover" onClick={handleLogoutCancel}>Cancel</button>
                            <button className="cursor-pointer rounded-tiny border-0 bg-[#dc3545] px-6 py-3 text-base text-white transition-all duration-300 hover:bg-[#c82333]" onClick={handleLogoutConfirm}>Logout</button>
                        </div>
                    </div>
                </div>
            )}

            {showClockOutConfirm && (
                <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/55">
                    <div className="w-[90%] max-w-[400px] rounded-card border border-border-strong bg-panel p-8 text-center text-ink shadow-modal">
                        <h3 className="mb-4 text-ink">Confirm Clock Out</h3>
                        <p className="mb-6 text-ink-muted">Do you want to clock out now?</p>
                        <div className="flex justify-center gap-4">
                            <button className="cursor-pointer rounded-tiny border-0 bg-border-strong px-6 py-3 text-base text-ink transition-all duration-300 hover:bg-border-hover" onClick={handleClockOutCancel}>Cancel</button>
                            <button className="cursor-pointer rounded-tiny border-0 bg-[#dc3545] px-6 py-3 text-base text-white transition-all duration-300 hover:bg-[#c82333]" onClick={handleClockOutConfirm}>Clock Out</button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Sidebar ── */}
            <aside className="flex h-full w-[280px] shrink-0 flex-col rounded-panel bg-surface px-5 py-[30px] shadow-panel">
                <div>
                    <span className="mb-[30px] block w-full text-center text-[32px] font-bold leading-[1.3] tracking-[-0.02em] text-brand-gradient">WorkForce<br />Portal</span>
                </div>

                <nav className="flex flex-grow flex-col gap-3">
                    {NAV_ITEMS.map(({ id, label }) => (
                        <button
                            key={id}
                            className={`flex cursor-pointer select-none items-center rounded-card border-0 bg-transparent px-[18px] py-[14px] text-left text-base text-ink transition-all duration-300 ease-[ease] hover:bg-brand-gradient hover:text-white ${activeNav === id ? 'bg-brand-gradient font-semibold text-white shadow-accent' : ''}`}
                            onClick={() => handleNavClick(id)}
                        >
                            {label}
                        </button>
                    ))}
                </nav>

                <div className="flex-1" />

                <button className="mt-auto cursor-pointer rounded-card border-0 bg-danger px-[14px] py-[14px] text-base font-bold text-white transition-all duration-300 ease-[ease] hover:shadow-danger" type="button" onClick={handleLogoutClick}>
                    Logout
                </button>
            </aside>

            {/* ── Main ── */}
            <main className="flex h-full flex-1 animate-fade-in flex-col rounded-panel bg-surface p-[30px] shadow-panel-soft">
                {/* Fake window chrome */}
                <div className="hidden">
                    <div />
                    <div />
                    <div />
                    <span>Log Hours</span>
                </div>

                <div className="flex flex-1 flex-col gap-[30px] overflow-hidden p-0">
                    {/* Page Header */}
                    <div className="mb-5 flex items-baseline justify-between">
                        <h1 className="text-[28px] font-bold tracking-[-0.03em] text-white">Log Hours</h1>
                        <span className="text-sm text-accent-soft">{formatDateTime(currentTime)}</span>
                    </div>

                    {/* ── Top Row: Current Status + Today's Summary ── */}
                    <div className="flex flex-nowrap items-stretch gap-4 max-[1100px]:flex-wrap">
                        {/* Current Status */}
                        <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-panel border border-border-base bg-surface p-[25px] shadow-card max-[1100px]:basis-full">
                            <p className="mb-4 text-left text-base font-semibold text-white">Current Status</p>

                            <div className={`mb-4 inline-flex items-center gap-2.5 rounded-[20px] border px-4 py-2 ${isOnBreak ? 'border-success/45 bg-success/[0.18]' : 'border-accent/35 bg-accent/15'}`}>
                                <span className={`h-2.5 w-2.5 rounded-full ${isOnBreak ? 'bg-success shadow-[0_0_8px_rgba(16,185,129,0.8)]' : 'bg-accent shadow-[0_0_8px_rgba(99,102,241,0.8)]'}`} />
                                <span className={`text-sm font-semibold ${isOnBreak ? 'text-success-soft' : 'text-accent-soft'}`}>{currentStatusLabel}</span>
                            </div>

                            <p className="flex flex-col gap-3 text-sm leading-[1.4] text-ink">
                <span className="inline-flex items-center gap-2.5">
                  <strong className="font-medium text-white">Clocked in:</strong>
                  <span className="ml-2 inline-block rounded-full border border-[#3b82f6]/45 bg-[#1e40af]/[0.18] px-2.5 py-0.5 text-[13px] font-bold tracking-[0.02em] text-[#7ea6ff]">{formatTime(todayClockInDate)}</span>
                </span>
                                <span className="inline-flex items-center gap-2.5">
                  <strong className="font-medium text-white">Working Hours:</strong>
                  <span className="ml-2 inline-block rounded-full border border-[#3b82f6]/45 bg-[#1e40af]/[0.18] px-2.5 py-0.5 text-[13px] font-bold tracking-[0.02em] text-[#7ea6ff]">{displayedWorkingHours}</span>
                </span>
                                <span className="inline-flex items-center gap-2.5">
                  <strong className="font-medium text-white">Break Duration:</strong>
                  <span className="ml-2 inline-block rounded-full border border-[#3b82f6]/45 bg-[#1e40af]/[0.18] px-2.5 py-0.5 text-[13px] font-bold tracking-[0.02em] text-[#7ea6ff]">{displayedBreakDuration}</span>
                </span>
                            </p>
                        </div>

                        {/* Today's Summary */}
                        <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-panel border border-border-base bg-surface p-[25px] shadow-card max-[1100px]:basis-full">
                            <p className="mb-4 text-left text-base font-semibold text-white">Today's Summary</p>
                            <div className="flex flex-col gap-3.5">
                                <div className="flex items-center justify-between border-b border-border-base py-3">
                                    <span className="text-sm font-medium text-accent-soft">Time In</span>
                                    <span className="text-base font-bold text-white">{formatTime(todayClockInDate)}</span>
                                </div>
                                <div className="flex items-center justify-between border-b border-border-base py-3">
                                    <span className="text-sm font-medium text-accent-soft">Time Out</span>
                                    <span className="text-base font-medium text-accent-soft">
                    {formatTime(todayClockOutDate)}
                  </span>
                                </div>
                                <div className="flex items-center justify-between border-b border-border-base py-3 last:border-b-0">
                                    <span className="text-sm font-medium text-accent-soft">Break</span>
                                    <span className="text-base font-bold text-white">{formatDurationHM(Math.floor(todayDurations.totalBreakSeconds / 60))}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* ── Clock Buttons ── */}
                    <div className="my-5 grid grid-cols-3 gap-[30px]">
                        <button
                            className={`cursor-pointer select-none rounded-card border-0 bg-brand-gradient px-5 py-4 text-base font-bold uppercase tracking-[0.07em] text-white transition-all duration-300 ease-[ease] enabled:hover:shadow-accent ${isClockedIn ? 'cursor-not-allowed opacity-50' : 'cursor-pointer opacity-100'}`}
                            type="button"
                            onClick={handleClockIn}
                            disabled={isClockedIn || isSubmitting}
                        >
                            Clock In
                        </button>
                        <button
                            className={`cursor-pointer select-none rounded-card border-[1.5px] border-border-base bg-transparent px-5 py-4 text-base font-bold uppercase tracking-[0.07em] text-accent-soft transition-all duration-300 ease-[ease] enabled:hover:border-accent enabled:hover:bg-accent/10 enabled:hover:shadow-[0_8px_25px_rgba(99,102,241,0.3)] ${!isClockedIn ? 'cursor-not-allowed opacity-40' : 'cursor-pointer opacity-100'}`}
                            type="button"
                            onClick={handleClockOutClick}
                            disabled={!isClockedIn || isSubmitting}
                        >
                            Clock Out
                        </button>
                        <button
                            className={`cursor-pointer select-none rounded-card border-[1.5px] border-success/45 bg-success/[0.15] px-5 py-4 text-base font-bold uppercase tracking-[0.07em] text-success-soft transition-all duration-300 ease-[ease] enabled:hover:bg-success/[0.25] enabled:hover:shadow-[0_8px_25px_rgba(16,185,129,0.3)] ${!isClockedIn ? 'cursor-not-allowed opacity-40' : 'cursor-pointer opacity-100'}`}
                            type="button"
                            onClick={handleBreakToggle}
                            disabled={!isClockedIn || isSubmitting}
                        >
                            {isOnBreak ? "Resume Work" : "Take a Break"}
                        </button>
                    </div>

                    {/* ── Bottom Row: Recent Activity + Monthly Overview ── */}
                    <div className="grid min-h-0 flex-1 grid-cols-2 gap-4">
                        {/* Recent Activity */}
                        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-panel border border-border-base bg-surface p-[25px] shadow-card">
                            <p className="mb-4 text-left text-base font-semibold text-white">Recent Activity</p>
                            <div className="scrollbar-attendance min-h-0 flex-1 overflow-y-auto rounded-field">
                                <table className="w-full table-fixed border-collapse text-sm [&_tbody_tr]:border-b [&_tbody_tr]:border-border-base [&_tbody_tr]:transition-colors [&_tbody_tr]:duration-200 [&_tbody_tr:last-child]:border-b-0 [&_tbody_tr:hover]:bg-accent/5 [&_td]:overflow-hidden [&_td]:whitespace-nowrap [&_td]:px-2 [&_td]:py-3.5 [&_td]:text-ellipsis [&_td]:align-middle [&_td]:text-ink [&_td:first-child]:w-[14%] [&_td:first-child]:text-sm [&_td:first-child]:text-accent-soft [&_td:nth-child(2)]:w-[18%] [&_td:nth-child(2)]:text-center [&_td:nth-child(3)]:w-[18%] [&_td:nth-child(3)]:text-center [&_td:nth-child(4)]:w-[25%] [&_td:nth-child(4)]:text-center [&_td:nth-child(5)]:w-[25%] [&_td:nth-child(5)]:text-center [&_thead_tr]:border-b [&_thead_tr]:border-border-base [&_th]:px-2 [&_th]:py-3 [&_th]:text-left [&_th]:text-sm [&_th]:font-semibold [&_th]:text-accent-soft [&_th:first-child]:w-[14%] [&_th:nth-child(2)]:w-[18%] [&_th:nth-child(2)]:text-center [&_th:nth-child(3)]:w-[18%] [&_th:nth-child(3)]:text-center [&_th:nth-child(4)]:w-[25%] [&_th:nth-child(4)]:text-center [&_th:nth-child(5)]:w-[25%] [&_th:nth-child(5)]:text-center">
                                    <thead>
                                    <tr>
                                        <th>Date</th>
                                        <th>Clock In</th>
                                        <th>Clock Out</th>
                                        <th>Working Hours</th>
                                        <th>Break Duration</th>
                                    </tr>
                                    </thead>
                                    <tbody>
                                    {recentActivity.length === 0 && (
                                        <tr>
                                            <td colSpan="5">No attendance records yet.</td>
                                        </tr>
                                    )}
                                    {recentActivity.map(({ id, date, clockIn, clockOut, raw }) => {
                                        const rowDurations = getRecentActivityDurations(raw, currentTime);

                                        return (
                                            <tr key={id}>
                                                <td>{date}</td>
                                                <td>{clockIn}</td>
                                                <td>{clockOut}</td>
                                                <td>
                                                    <span className="inline-block rounded-[20px] border border-accent/25 bg-accent/15 px-3 py-1 text-[13px] font-semibold text-accent-soft">{rowDurations.workingHours}</span>
                                                </td>
                                                <td>
                                                    <span className="inline-block rounded-[20px] border border-accent/25 bg-accent/15 px-3 py-1 text-[13px] font-semibold text-accent-soft">{rowDurations.breakDuration}</span>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* Monthly Overview */}
                        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-panel border border-border-base bg-surface p-[25px] shadow-card">
                            <p className="mb-4 text-left text-base font-semibold text-white">Monthly Overview</p>
                            <div className="flex flex-col gap-3.5">
                                {monthlyOverview.map(({ label, value, type }) => (
                                    <div key={type} className={`flex items-center justify-between rounded-card border bg-white/[0.02] px-[18px] py-4 transition-all duration-200 ease-[ease] hover:border-accent/30 hover:bg-accent/10 ${type === 'present' ? 'border-accent/20' : type === 'absent' ? 'border-danger/20' : 'border-[#f59e0b]/20'}`}>
                                        <span className="text-sm font-medium text-accent-soft">{label}</span>
                                        <span className={`text-base font-bold ${type === 'present' ? 'text-accent-soft' : type === 'absent' ? 'text-danger' : 'text-[#f59e0b]'}`}>{value}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
}