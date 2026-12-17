import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../shared/hooks/useAuth';
import axios from 'axios';
import { formatDateTime, getStatusBadgeClass } from '../../shared/utils/utils';

// requests will be loaded from the backend for admins; start empty

export default function AdminLeave() {
  const navigate = useNavigate();
  const { logout, token } = useAuth();
  const [requests, setRequests] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [updatingIds, setUpdatingIds] = useState([]);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1_000);
    return () => clearInterval(timer);
  }, []);

  const selected = (requests.find(r => String(r.id) === String(selectedId)) || {
    id: null,
    employee: 'No request selected',
    timestamp: '',
    type: '-',
    body: '',
    status: 'PENDING',
  });

  const NAV_ITEMS = [
    { id: 'dashboard', label: 'Team Overview' },
    { id: 'attendance', label: 'Attendance Log' },
    { id: 'leave', label: 'Leave Approvals' },
    { id: 'profile', label: 'Profile' },
    { id: 'settings', label: 'Settings' },
  ];

  // Helper to display leave type in a friendly format
  const formatLeaveType = (type) => {
    const normalized = String(type || '').trim();
    if (!normalized) return 'Other';
    return normalized.charAt(0).toUpperCase() + normalized.slice(1).toLowerCase();
  };

  const handleLogoutClick = () => {
    setShowLogoutConfirm(true);
  };

  const location = useLocation();

  // Fetch leave requests (attempt to load from backend, fallback to sample data)
  useEffect(() => {
    const fetchRequests = async () => {
      try {
        const headers = {};
        if (token) headers.Authorization = `Bearer ${token}`;
        const res = await axios.get('http://localhost:8080/api/leave-requests', { headers });
        if (Array.isArray(res.data) && res.data.length > 0) {
          const normalized = res.data.map(r => ({
            ...r,
            id: String(r.id || r._id || r._id),
            status: r.status || 'PENDING',
            employee: r.employee || r.user || r.userId || 'Unknown',
          }));
          // If a request id is provided via query param, attempt to pre-select that
          const params = new URLSearchParams(location.search || '');
          const requestedId = params.get('id') || params.get('requestId');

          setRequests(normalized);
          if (requestedId) {
            const match = normalized.find(r => String(r.id) === String(requestedId));
            setSelectedId(match ? match.id : (normalized[0]?.id ?? null));
          } else {
            setSelectedId(prev => normalized[0]?.id ?? prev);
          }
        }
      } catch (err) {
        // Keep sample data if server isn't available or endpoint doesn't return company-wide data
        console.warn('AdminLeave: could not fetch requests', err?.message || err);
      }
    };

    fetchRequests();
    // re-run when token or the query string changes (to support pre-select via ?id=...)
  }, [token, location.search]);

  const handleLogoutConfirm = async () => {
    await logout();
    navigate('/');
  };

  const handleLogoutCancel = () => {
    setShowLogoutConfirm(false);
  };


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

  const setRequestStatusLocal = (id, status) => {
    setRequests(prev => prev.map(r => (String(r.id) === String(id) ? { ...r, status } : r)));
  };

  const setUpdating = (id, on) => {
    setUpdatingIds(prev => (on ? [...prev, String(id)] : prev.filter(x => x !== String(id))));
  };

  const updateRequestStatus = async (id, status) => {
    setRequestStatusLocal(id, status);
    setUpdating(id, true);
    try {
      const headers = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      // Try PATCH to resource - backend may not implement this yet. Errors are non-fatal.
      await axios.patch(`http://localhost:8080/api/leave-requests/${id}`, { status }, { headers });
    } catch (err) {
      console.warn('AdminLeave: patch failed', err?.message || err);
      try {
        const headers = {};
        if (token) headers.Authorization = `Bearer ${token}`;
        await axios.post(`http://localhost:8080/api/leave-requests/${id}/status`, { status }, { headers });
      } catch (err2) {
        console.warn('AdminLeave: failed to persist status change', err2?.message || err2);
      }
    } finally {
      setUpdating(id, false);
    }
  };

  return (
    <div className="flex h-screen w-screen gap-[30px] overflow-hidden bg-app p-[30px] font-display text-ink">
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

      <aside className="flex h-full w-[280px] shrink-0 flex-col rounded-panel bg-surface px-5 py-[30px] shadow-panel">
        <div>
          <span className="mb-[30px] block w-full text-center text-[32px] font-bold leading-[1.3] tracking-[-0.02em] text-brand-gradient">WorkForce<br />Portal</span>
        </div>

        <nav className="flex flex-grow flex-col gap-3">
          {NAV_ITEMS.map(({ id, label }) => (
            <button key={id} className={`flex cursor-pointer select-none items-center rounded-card border-0 bg-transparent px-[18px] py-[14px] text-left text-base text-ink transition-all duration-300 ease-[ease] hover:bg-brand-gradient hover:text-white ${id === getActiveId() ? 'bg-brand-gradient font-semibold text-white shadow-accent' : ''}`} onClick={() => handleNavClick(id)}>
              {label}
            </button>
          ))}
        </nav>

        <div className="flex-1" />
        <button className="mt-auto cursor-pointer rounded-card border-0 bg-danger px-[14px] py-[14px] text-base font-bold text-white transition-all duration-300 ease-[ease] hover:shadow-danger" onClick={handleLogoutClick}>Logout</button>
      </aside>

      <main className={`flex h-full flex-1 flex-col overflow-hidden rounded-panel bg-surface p-[18px] shadow-panel-soft animate-admin-in ${enter ? 'animate-admin-in' : ''}`}>
        <section className="mb-4 flex items-center justify-between gap-4">
          <h1 className="m-0 text-[28px] font-bold text-white">Leave Approvals</h1>
          <div className="inline-flex items-center gap-2.5">
            <span className="inline-flex items-center rounded-full border border-accent-lighter/70 bg-brand-gradient px-2.5 py-[5px] text-[11px] font-extrabold uppercase tracking-[0.06em] text-white shadow-[0_6px_16px_rgba(79,70,229,0.35)]">ADMIN</span>
            <span className="text-sm text-accent-soft">{formatDateTime(currentTime)}</span>
          </div>
        </section>

        <section className="flex min-h-0 flex-1 gap-4 max-[900px]:flex-col">
          <div className="w-[280px] shrink-0 self-start max-[900px]:w-full">
            <div className="rounded-card border border-border-base bg-surface p-4">
              <h3 className="m-0 mb-3 text-lg font-semibold text-ink">Requests</h3>
              <div className="scrollbar-attendance flex max-h-[520px] flex-col gap-3 overflow-y-auto p-2">
                {requests.length === 0 && (
                  <div className="p-4 text-accent-soft">No leave requests found.</div>
                )}
                {requests.map(r => (
                  <div key={r.id} className={`cursor-pointer rounded-control border p-2.5 transition-all ${String(r.id) === String(selectedId) ? 'border-accent/20 bg-gradient-to-b from-accent/[0.14] to-accent-deep/[0.06]' : 'border-accent/[0.06] bg-accent/[0.06] hover:border-accent/20'}`} onClick={() => setSelectedId(r.id)}>
                    <div className="font-bold text-[#e6eefc]">{r.subject || '(No subject)'}</div>
                    <div className="mt-1 flex items-center gap-2 text-xs text-accent-pale">
                      <span>By: {r.employee || r.user || r.userId || '-'}</span>
                      {r.status && (<span className={getStatusBadgeClass(r.status)}>{r.status}</span>)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex min-h-[260px] flex-col rounded-card border border-border-base bg-surface p-4">
              <h3 className="m-0 mb-3 text-lg font-semibold text-ink">Employee</h3>
              <div className="flex min-h-[160px] flex-1 flex-col overflow-auto rounded-card border border-border-base bg-white/[0.02] p-3">
                <div className="mb-3 flex items-start justify-between gap-4">
                  <div>
                    <strong className="text-ink">{selected.subject || '(No subject)'}</strong>
                    <div className="mt-1 text-xs text-accent-soft">By: {selected.employee || selected.user || selected.userId || 'Unknown'} • {selected.timestamp}</div>
                  </div>
                  <div className="shrink-0 text-[13px] text-accent-pale">
                    <span className="text-[#cbd5e1]">Type:</span>
                    <span className="ml-2 font-semibold text-ink">{formatLeaveType(selected.type || selected.leaveType)}</span>
                  </div>
                </div>

                <div className="flex-1">
                  <textarea className="min-h-[220px] w-full resize-none rounded-control border-0 bg-gradient-to-b from-accent/[0.12] to-accent-deep/[0.06] p-3 text-sm text-[#eef2ff] focus:outline-none" readOnly value={selected.body} />
                </div>

                <div className="mt-3 flex items-center gap-2 text-sm text-ink-muted">
                  <span>Status: </span>
                  <span className={getStatusBadgeClass(selected.status || 'PENDING')}>{selected.status || 'PENDING'}</span>
                </div>

                <div className="mt-3 flex justify-end gap-3">
                  <button className="cursor-pointer rounded-control border border-border-base bg-transparent px-[18px] py-2.5 text-sm font-semibold text-accent-soft transition-all hover:border-accent/30 hover:bg-accent/5 disabled:cursor-not-allowed disabled:opacity-60" onClick={() => updateRequestStatus(selected.id, 'REJECTED')} disabled={updatingIds.includes(String(selected.id))}>
                    {updatingIds.includes(String(selected.id)) && selected.status === 'REJECTED' ? 'Rejecting...' : 'Reject'}
                  </button>
                  <button className="cursor-pointer rounded-control border-0 bg-brand-gradient px-[18px] py-2.5 text-sm font-semibold text-white transition-all hover:shadow-accent disabled:cursor-not-allowed disabled:opacity-60" onClick={() => updateRequestStatus(selected.id, 'APPROVED')} disabled={updatingIds.includes(String(selected.id))}>
                    {updatingIds.includes(String(selected.id)) && selected.status === 'APPROVED' ? 'Approving...' : 'Approve'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
