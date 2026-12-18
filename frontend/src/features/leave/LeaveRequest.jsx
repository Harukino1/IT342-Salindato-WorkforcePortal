import { useState, useEffect, useCallback } from "react";
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../../shared/hooks/useAuth';
import { formatDateTime, formatDate, getStatusBadgeClass, calcTotalDaysInclusive } from '../../shared/utils/utils';

// ── Static data ────────────────────────────────────────────────────────────
const NAV_ITEMS = [
    { id: "dashboard",  label: "Dashboard" },
    { id: "attendance", label: "Log Hours" },
    { id: "leave",      label: "Leave Application" },
    { id: "profile",    label: "Profile" },
    { id: "settings",   label: "Settings" },
];

// helpers moved to shared utils

// ── Component ──────────────────────────────────────────────────────────────
export default function Leave() {
    const navigate = useNavigate();
    const { token, logout } = useAuth();
    const [activeNav, setActiveNav]       = useState("leave");
    const [currentTime, setCurrentTime]   = useState(new Date());
    const [loading, setLoading]           = useState(true);
    const [pendingRequests, setPendingRequests] = useState([]);
    const [recentLeaves, setRecentLeaves] = useState([]);
    const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
    const [showSubmitModal, setShowSubmitModal] = useState(false);
    const [isSubmittingLeave, setIsSubmittingLeave] = useState(false);
    const [leaveForm, setLeaveForm] = useState({
        subject: '',
        leaveType: 'Vacation',
        startDate: new Date().toISOString().slice(0,10),
        endDate: new Date().toISOString().slice(0,10),
        totalDays: 1,
        body: '',
    });
    const [formError, setFormError] = useState('');
    const [selectedLeaveDetail, setSelectedLeaveDetail] = useState(null);
    const [showLeaveDetail, setShowLeaveDetail] = useState(false);

    // Live clock — updates every second
    useEffect(() => {
        const timer = setInterval(() => setCurrentTime(new Date()), 1_000);
        return () => clearInterval(timer);
    }, []);

    const fetchLeaveRequests = useCallback(async () => {

        if (!token) {
            navigate('/');
            return;
        }

        try {
            const response = await axios.get('http://localhost:8080/api/leave-requests/me', {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            const requests = Array.isArray(response.data) ? response.data : [];

            // Separate pending and recent leaves
            const pending = requests.filter(r => r.status === "PENDING");
            const recent = requests.filter(r => r.status !== "PENDING");

            setPendingRequests(pending);
            setRecentLeaves(recent);
        } catch (error) {
            console.error('Error fetching leave requests:', error);
            if (error.response?.status === 401) {
                navigate('/');
            }
        } finally {
            setLoading(false);
        }
    }, [navigate, token]);

    useEffect(() => {
        fetchLeaveRequests();
    }, [fetchLeaveRequests]);

    const handleNavClick = (id) => {
        setActiveNav(id);
        if (id === 'dashboard') navigate('/dashboard', { replace: true });
        else if (id === 'attendance') navigate('/attendance', { replace: true });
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

    const handleSubmitLeave = () => {
        setFormError('');
        // reset form to defaults
        setLeaveForm({
            subject: '',
            leaveType: 'Vacation',
            startDate: new Date().toISOString().slice(0,10),
            endDate: new Date().toISOString().slice(0,10),
            totalDays: 1,
            body: '',
        });
        setShowSubmitModal(true);
    };

    // calcTotalDaysInclusive moved to shared utils

    const handleLeaveFieldChange = (field, value) => {
        setLeaveForm((prev) => {
            const next = { ...prev, [field]: value };
            if (field === 'startDate' || field === 'endDate') {
                next.totalDays = calcTotalDaysInclusive(next.startDate, next.endDate);
            }
            return next;
        });
    };

    const handleLeaveCancel = () => {
        setShowSubmitModal(false);
        setFormError('');
    };

    const handleLeaveSubmit = async () => {
        setFormError('');
        const token = localStorage.getItem('token');
        if (!token) {
            navigate('/');
            return;
        }

        const { subject, leaveType, startDate, endDate, totalDays, body } = leaveForm;
        // Require subject and body
        if (!subject || subject.trim() === '') {
            setFormError('Subject is required.');
            return;
        }
        if (!body || body.trim() === '') {
            setFormError('Message body is required.');
            return;
        }
        if (!startDate || !endDate) {
            setFormError('Please select both start and end dates.');
            return;
        }
        if (totalDays <= 0) {
            setFormError('End date must be the same or after the start date.');
            return;
        }

        const payload = {
            subject: subject,
            leaveType,
            startDate, // backend expects ISO date (yyyy-mm-dd)
            endDate,
            totalDays,
            body,
        };

        try {
            setIsSubmittingLeave(true);
            await axios.post('http://localhost:8080/api/leave-requests', payload, {
                headers: { Authorization: `Bearer ${token}` },
            });
            setShowSubmitModal(false);
            // refresh list
            await fetchLeaveRequests();
        } catch (err) {
            console.error('Error submitting leave:', err);
            setFormError(err.response?.data?.message || 'Failed to submit leave request');
            if (err.response?.status === 401) {
                localStorage.removeItem('token');
                navigate('/');
            }
        } finally {
            setIsSubmittingLeave(false);
        }
    };

    const handleOpenLeaveDetail = (leave) => {
        setSelectedLeaveDetail(leave);
        setShowLeaveDetail(true);
    };

    const handleCloseLeaveDetail = () => {
        setShowLeaveDetail(false);
        setSelectedLeaveDetail(null);
    };

    // Do not block rendering with a full-page loader. Show a non-blocking banner inside the main area instead.

    return (
        <div className="flex h-screen gap-[30px] overflow-hidden bg-app p-[30px] font-display text-ink">
            {showLogoutConfirm && (
                <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/70">
                    <div className="w-[90%] max-w-[600px] rounded-card border border-border-strong bg-panel p-10 text-left text-ink shadow-modal">
                        <h3 className="mb-6 text-[22px] font-bold text-ink">Confirm Logout</h3>
                        <p className="mb-6 text-ink-muted">Are you sure you want to logout?</p>
                        <div className="mt-6 flex justify-end gap-4">
                            <button className="cursor-pointer rounded-control border-0 bg-border-strong px-6 py-3 text-base font-semibold text-ink transition-all duration-200 ease-[ease] hover:bg-border-hover" onClick={handleLogoutCancel}>Cancel</button>
                            <button className="cursor-pointer rounded-control border-0 bg-danger px-6 py-3 text-base font-semibold text-white transition-all duration-200 ease-[ease] hover:bg-danger-deep" onClick={handleLogoutConfirm}>Logout</button>
                        </div>
                    </div>
                </div>
            )}

            {showSubmitModal && (
                <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/70">
                    <div className="scrollbar-themed w-[90%] max-w-[600px] rounded-card border border-border-strong bg-panel p-10 text-left text-ink shadow-modal">
                        <h3 className="mb-6 text-[22px] font-bold text-ink">Submit Leave Request</h3>
                        <div>
                            <div className="mb-[1.2rem] flex flex-col">
                                <label className="mb-2 block text-sm font-semibold text-ink">Leave Type</label>
                                <select
                                    className="rounded-control border border-[#2d3748] bg-panel px-3 py-2.5 text-sm text-ink transition-colors duration-200 ease-[ease] focus:border-accent focus:shadow-focus focus:outline-none"
                                    value={leaveForm.leaveType}
                                    onChange={(e) => handleLeaveFieldChange('leaveType', e.target.value)}
                                >
                                    <option>Vacation</option>
                                    <option>Sick</option>
                                    <option>Other</option>
                                </select>
                            </div>

                            <div className="mb-[1.2rem] flex flex-col">
                                <label className="mb-2 block text-sm font-semibold text-ink">Start Date</label>
                                <input
                                    className="rounded-control border border-[#2d3748] bg-panel px-3 py-2.5 text-sm text-ink transition-colors duration-200 ease-[ease] focus:border-accent focus:shadow-focus focus:outline-none"
                                    type="date"
                                    value={leaveForm.startDate}
                                    onChange={(e) => handleLeaveFieldChange('startDate', e.target.value)}
                                />
                            </div>

                            <div className="mb-[1.2rem] flex flex-col">
                                <label className="mb-2 block text-sm font-semibold text-ink">End Date</label>
                                <input
                                    className="rounded-control border border-[#2d3748] bg-panel px-3 py-2.5 text-sm text-ink transition-colors duration-200 ease-[ease] focus:border-accent focus:shadow-focus focus:outline-none"
                                    type="date"
                                    value={leaveForm.endDate}
                                    onChange={(e) => handleLeaveFieldChange('endDate', e.target.value)}
                                />
                            </div>

                            <div className="mb-[1.2rem] rounded-control border border-accent/30 bg-accent/10 p-3 font-semibold text-ink">
                                <span>Total Days:</span> <strong>{leaveForm.totalDays}</strong>
                            </div>

                            <div className="mb-[1.2rem] flex flex-col">
                                <label className="mb-2 block text-sm font-semibold text-ink">Subject</label>
                                <input
                                    className="rounded-control border border-[#2d3748] bg-panel px-3 py-2.5 text-sm text-ink transition-colors duration-200 ease-[ease] focus:border-accent focus:shadow-focus focus:outline-none"
                                    type="text"
                                    value={leaveForm.subject}
                                    onChange={(e) => handleLeaveFieldChange('subject', e.target.value)}
                                    placeholder="Brief subject (optional)"
                                />
                            </div>

                            <div className="mb-[1.2rem] flex flex-col">
                                <label className="mb-2 block text-sm font-semibold text-ink">Message</label>
                                <textarea
                                    className="min-h-[100px] resize-y rounded-control border border-[#2d3748] bg-panel px-3 py-2.5 text-sm text-ink transition-colors duration-200 ease-[ease] focus:border-accent focus:shadow-focus focus:outline-none"
                                    value={leaveForm.body}
                                    onChange={(e) => handleLeaveFieldChange('body', e.target.value)}
                                    placeholder="Explain your leave request..."
                                />
                            </div>

                            {formError && (
                                <div className="mb-4 rounded-control border border-danger/30 bg-danger/10 px-3 py-2.5 text-sm text-[#f87171]">{formError}</div>
                            )}

                            <div className="mt-6 flex justify-end gap-4">
                                <button className="cursor-pointer rounded-control border-0 bg-border-strong px-6 py-3 text-base font-semibold text-ink transition-all duration-200 ease-[ease] enabled:hover:bg-border-hover disabled:cursor-not-allowed disabled:opacity-60" type="button" onClick={handleLeaveCancel} disabled={isSubmittingLeave}>Cancel</button>
                                <button className="cursor-pointer rounded-control border-0 bg-danger px-6 py-3 text-base font-semibold text-white transition-all duration-200 ease-[ease] enabled:hover:bg-danger-deep disabled:cursor-not-allowed disabled:opacity-60" type="button" onClick={handleLeaveSubmit} disabled={isSubmittingLeave}>
                                    {isSubmittingLeave ? 'Submitting...' : 'Submit Leave'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Leave Detail Modal - Read Only */}
            {showLeaveDetail && selectedLeaveDetail && (
                <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/70">
                    <div className="scrollbar-themed w-[90%] max-w-[600px] rounded-card border border-border-strong bg-panel p-10 text-left text-ink shadow-modal">
                        <h3 className="mb-6 text-[22px] font-bold text-ink">Leave Request Details</h3>
                        <div>
                            <div className="mb-[1.2rem] flex flex-col">
                                <label className="mb-2 block text-sm font-semibold text-ink">Subject</label>
                                <input
                                    className="cursor-default rounded-control border border-[#2d3748] bg-panel px-3 py-2.5 text-sm text-ink transition-colors duration-200 ease-[ease] focus:border-accent focus:shadow-focus focus:outline-none"
                                    type="text"
                                    value={selectedLeaveDetail.subject || ''}
                                    readOnly
                                />
                            </div>

                            <div className="mb-[1.2rem] flex flex-col">
                                <label className="mb-2 block text-sm font-semibold text-ink">Leave Type</label>
                                <input
                                    className="cursor-default rounded-control border border-[#2d3748] bg-panel px-3 py-2.5 text-sm text-ink transition-colors duration-200 ease-[ease] focus:border-accent focus:shadow-focus focus:outline-none"
                                    type="text"
                                    value={selectedLeaveDetail.leaveType || ''}
                                    readOnly
                                />
                            </div>

                            <div className="mb-[1.2rem] flex flex-col">
                                <label className="mb-2 block text-sm font-semibold text-ink">Start Date</label>
                                <input
                                    className="cursor-default rounded-control border border-[#2d3748] bg-panel px-3 py-2.5 text-sm text-ink transition-colors duration-200 ease-[ease] focus:border-accent focus:shadow-focus focus:outline-none"
                                    type="date"
                                    value={selectedLeaveDetail.startDate || ''}
                                    readOnly
                                />
                            </div>

                            <div className="mb-[1.2rem] flex flex-col">
                                <label className="mb-2 block text-sm font-semibold text-ink">End Date</label>
                                <input
                                    className="cursor-default rounded-control border border-[#2d3748] bg-panel px-3 py-2.5 text-sm text-ink transition-colors duration-200 ease-[ease] focus:border-accent focus:shadow-focus focus:outline-none"
                                    type="date"
                                    value={selectedLeaveDetail.endDate || ''}
                                    readOnly
                                />
                            </div>

                            <div className="mb-[1.2rem] rounded-control border border-accent/30 bg-accent/10 p-3 font-semibold text-ink">
                                <span>Total Days:</span> <strong>{selectedLeaveDetail.totalDays || 0}</strong>
                            </div>

                            <div className="mb-[1.2rem] flex flex-col">
                                <label className="mb-2 block text-sm font-semibold text-ink">Status</label>
                                <input
                                    className="cursor-default rounded-control border border-[#2d3748] bg-panel px-3 py-2.5 text-sm text-ink transition-colors duration-200 ease-[ease] focus:border-accent focus:shadow-focus focus:outline-none"
                                    type="text"
                                    value={selectedLeaveDetail.status || ''}
                                    readOnly
                                />
                            </div>

                            <div className="mb-[1.2rem] flex flex-col">
                                <label className="mb-2 block text-sm font-semibold text-ink">Message</label>
                                <textarea
                                    className="min-h-[100px] cursor-default resize-y rounded-control border border-[#2d3748] bg-panel px-3 py-2.5 text-sm text-ink transition-colors duration-200 ease-[ease] focus:border-accent focus:shadow-focus focus:outline-none"
                                    value={selectedLeaveDetail.body || ''}
                                    readOnly
                                />
                            </div>

                            <div className="mt-6 flex justify-end gap-4">
                                <button className="cursor-pointer rounded-control border-0 bg-danger px-6 py-3 text-base font-semibold text-white transition-all duration-200 ease-[ease] hover:bg-danger-deep" type="button" onClick={handleCloseLeaveDetail}>
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Sidebar ── */}
            <aside className="flex h-full w-[280px] shrink-0 flex-col rounded-panel bg-surface px-5 py-[30px] shadow-panel">
                <div>
                    <span className="mb-[30px] block w-full text-center text-[32px] font-bold leading-[1.3] tracking-[-0.02em] text-brand-gradient">WorkForce<br />Portal</span>
                </div>

                <nav className="flex flex-1 flex-col gap-3">
                    {NAV_ITEMS.map(({ id, label }) => (
                        <button
                            key={id}
                            className={`cursor-pointer select-none rounded-card border-0 bg-transparent px-[18px] py-[14px] text-left text-base text-ink transition-all duration-300 ease-[ease] hover:bg-brand-gradient hover:text-white ${activeNav === id ? 'bg-brand-gradient font-semibold text-white shadow-accent' : ''}`}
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
            <main className="flex h-full flex-1 flex-col overflow-hidden rounded-panel bg-surface p-[30px] shadow-panel-soft">
                {/* Non-blocking loading banner */}
                {loading && (
                    <div className="mb-3" role="status" aria-live="polite" aria-busy="true">
                        <div />
                        <span>Loading leave requests...</span>
                    </div>
                )}
                <div className="flex flex-1 flex-col gap-3 overflow-hidden p-0">
                    {/* Page Header */}
                    <div className="mb-2.5 flex items-baseline justify-between">
                        <h1 className="text-[28px] font-bold tracking-[-0.03em] text-white">Leave Application</h1>
                        <span className="text-sm text-accent-soft">{formatDateTime(currentTime)}</span>
                    </div>

                    {/* ── Leave Balance ── */}
                    <div className="flex shrink-0 flex-col gap-2 rounded-panel border border-border-base bg-surface px-[25px] py-[18px] shadow-card">
                        <div className="mb-1 flex items-center justify-between">
                            <span className="text-base font-semibold text-white">Leave Balance</span>
                            <button className="cursor-pointer rounded-control border-0 bg-brand-gradient px-5 py-2.5 text-sm font-semibold text-white transition-all duration-300 ease-[ease] hover:shadow-accent" onClick={handleSubmitLeave}>
                                Submit a Leave
                            </button>
                        </div>
                        <div className="grid grid-cols-3 gap-4">
                            {['Vacation', 'Sick', 'Other'].map((type) => {
                                const count = [...pendingRequests, ...recentLeaves].filter(r => r.leaveType === type).length;
                                return (
                                    <div key={type} className="rounded-card border border-accent/30 bg-accent/10 p-4 text-center transition-all duration-200 ease-[ease] hover:border-accent/50 hover:bg-accent/15 hover:shadow-[0_4px_15px_rgba(99,102,241,0.2)]">
                                        <div className="mb-2 text-sm font-medium text-accent-soft">{type}</div>
                                        <div className="text-2xl font-bold text-white">{count}</div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* ── Top Row: Pending Requests ── */}
                    <div className="min-h-0 flex-[1.2]">
                        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-panel border border-border-base bg-surface p-[25px] shadow-card">
                            <p className="mb-4 text-left text-base font-semibold text-white">Pending Request</p>
                            <div className="scrollbar-attendance min-h-0 flex-1 overflow-y-auto rounded-field">
                                <table className="w-full table-fixed border-collapse text-sm [&_tbody_tr]:border-b [&_tbody_tr]:border-border-base [&_tbody_tr]:transition-colors [&_tbody_tr]:duration-200 [&_tbody_tr:last-child]:border-b-0 [&_tbody_tr:hover]:bg-accent/5 [&_td]:overflow-hidden [&_td]:whitespace-nowrap [&_td]:px-2 [&_td]:py-[14px] [&_td]:text-ellipsis [&_td]:align-middle [&_td]:text-ink [&_td:first-child]:w-[18%] [&_td:first-child]:text-accent-soft [&_td:nth-child(2)]:w-[42%] [&_td:nth-child(2)]:text-center [&_td:nth-child(3)]:w-[12%] [&_td:nth-child(3)]:text-center [&_td:nth-child(4)]:w-[18%] [&_td:nth-child(4)]:text-center [&_thead_tr]:border-b [&_thead_tr]:border-border-base [&_th]:px-2 [&_th]:py-3 [&_th]:text-left [&_th]:text-sm [&_th]:font-semibold [&_th]:text-accent-soft [&_th:first-child]:w-[18%] [&_th:nth-child(2)]:w-[42%] [&_th:nth-child(2)]:text-center [&_th:nth-child(3)]:w-[12%] [&_th:nth-child(3)]:text-center [&_th:nth-child(4)]:w-[18%] [&_th:nth-child(4)]:text-center">
                                    <thead>
                                    <tr>
                                        <th>Type</th>
                                        <th>Dates</th>
                                        <th>Days</th>
                                        <th>Status</th>
                                    </tr>
                                    </thead>
                                    <tbody>
                                    {pendingRequests.length === 0 && (
                                        <tr>
                                            <td colSpan="4" className="text-center text-accent-soft">
                                                No pending requests.
                                            </td>
                                        </tr>
                                    )}
                                    {pendingRequests.map((request) => (
                                        <tr key={request.id} className="cursor-pointer" onClick={() => handleOpenLeaveDetail(request)}>
                                            <td>{request.leaveType || "-"}</td>
                                            <td>
                                                {formatDate(request.startDate)} - {formatDate(request.endDate)}
                                            </td>
                                            <td>{request.totalDays || "-"}</td>
                                            <td>
                                                <span className={getStatusBadgeClass(request.status)}>
                                                    {request.status || "PENDING"}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    {/* ── Bottom Row: Recent Leaves ── */}
                    <div className="grid min-h-0 flex-1 grid-cols-[1.2fr_0.8fr] gap-4">
                        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-panel border border-border-base bg-surface p-[25px] shadow-card">
                            <p className="mb-4 text-left text-base font-semibold text-white">Recent Leaves</p>
                            <div className="scrollbar-attendance min-h-0 flex-1 overflow-y-auto rounded-field">
                                <table className="w-full table-fixed border-collapse text-sm [&_tbody_tr]:border-b [&_tbody_tr]:border-border-base [&_tbody_tr]:transition-colors [&_tbody_tr]:duration-200 [&_tbody_tr:last-child]:border-b-0 [&_tbody_tr:hover]:bg-accent/5 [&_td]:overflow-hidden [&_td]:whitespace-nowrap [&_td]:px-2 [&_td]:py-[14px] [&_td]:text-ellipsis [&_td]:align-middle [&_td]:text-ink [&_td:first-child]:w-[18%] [&_td:first-child]:text-accent-soft [&_td:nth-child(2)]:w-[42%] [&_td:nth-child(2)]:text-center [&_td:nth-child(3)]:w-[12%] [&_td:nth-child(3)]:text-center [&_td:nth-child(4)]:w-[18%] [&_td:nth-child(4)]:text-center [&_thead_tr]:border-b [&_thead_tr]:border-border-base [&_th]:px-2 [&_th]:py-3 [&_th]:text-left [&_th]:text-sm [&_th]:font-semibold [&_th]:text-accent-soft [&_th:first-child]:w-[18%] [&_th:nth-child(2)]:w-[42%] [&_th:nth-child(2)]:text-center [&_th:nth-child(3)]:w-[12%] [&_th:nth-child(3)]:text-center [&_th:nth-child(4)]:w-[18%] [&_th:nth-child(4)]:text-center">
                                    <thead>
                                    <tr>
                                        <th>Type</th>
                                        <th>Dates</th>
                                        <th>Days</th>
                                        <th>Status</th>
                                    </tr>
                                    </thead>
                                    <tbody>
                                    {recentLeaves.length === 0 && (
                                        <tr>
                                            <td colSpan="4" className="text-center text-accent-soft">
                                                No recent leaves.
                                            </td>
                                        </tr>
                                    )}
                                    {recentLeaves.map((leave) => (
                                        <tr key={leave.id} className="cursor-pointer" onClick={() => handleOpenLeaveDetail(leave)}>
                                            <td>{leave.leaveType || "-"}</td>
                                            <td>
                                                {formatDate(leave.startDate)} - {formatDate(leave.endDate)}
                                            </td>
                                            <td>{leave.totalDays || "-"}</td>
                                            <td>
                                                <span className={getStatusBadgeClass(leave.status)}>
                                                    {leave.status || "APPROVED"}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-panel border border-border-base bg-surface p-[25px] shadow-card">
                            <p className="mb-4 text-left text-base font-semibold text-white">Leave Statistics</p>
                            <div className="mt-1 grid grid-cols-2 flex-1 gap-2.5">
                                <div className="flex min-h-0 flex-col items-center justify-center rounded-card border border-border-base bg-accent/[0.08] px-[5px] py-2.5 text-center transition-all duration-200 ease-[ease] hover:border-accent/40 hover:bg-accent/[0.12]">
                                    <span className="mb-0.5 whitespace-nowrap text-[11px] font-medium uppercase tracking-[0.5px] text-accent-soft">Total Requests</span>
                                    <span className="text-[22px] font-bold text-accent-soft">{pendingRequests.length + recentLeaves.length}</span>
                                </div>
                                <div className="flex min-h-0 flex-col items-center justify-center rounded-card border border-border-base bg-accent/[0.08] px-[5px] py-2.5 text-center transition-all duration-200 ease-[ease] hover:border-accent/40 hover:bg-accent/[0.12]">
                                    <span className="mb-0.5 whitespace-nowrap text-[11px] font-medium uppercase tracking-[0.5px] text-accent-soft">Approved</span>
                                    <span className="text-[22px] font-bold text-success-soft">{recentLeaves.filter(l => l.status === 'APPROVED').length}</span>
                                </div>
                                <div className="flex min-h-0 flex-col items-center justify-center rounded-card border border-border-base bg-accent/[0.08] px-[5px] py-2.5 text-center transition-all duration-200 ease-[ease] hover:border-accent/40 hover:bg-accent/[0.12]">
                                    <span className="mb-0.5 whitespace-nowrap text-[11px] font-medium uppercase tracking-[0.5px] text-accent-soft">Pending</span>
                                    <span className="text-[22px] font-bold text-[#fbbf24]">{pendingRequests.length}</span>
                                </div>
                                <div className="flex min-h-0 flex-col items-center justify-center rounded-card border border-border-base bg-accent/[0.08] px-[5px] py-2.5 text-center transition-all duration-200 ease-[ease] hover:border-accent/40 hover:bg-accent/[0.12]">
                                    <span className="mb-0.5 whitespace-nowrap text-[11px] font-medium uppercase tracking-[0.5px] text-accent-soft">Rejected</span>
                                    <span className="text-[22px] font-bold text-[#f87171]">{recentLeaves.filter(l => l.status === 'REJECTED').length}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
}
