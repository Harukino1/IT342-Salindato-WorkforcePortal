import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../shared/hooks/useAuth';
import axios from 'axios';
import { formatDateTime, getStatusBadgeClass } from '../../shared/utils/utils';
import '../dashboard/Dashboard.css';
import '../admin_dashboard/AdminDashboard.css';
import './AdminLeave.css';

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
          <h1 className="admin-page-title">Leave Approvals</h1>
          <div className="admin-header-meta">
            <span className="admin-header-tag">ADMIN</span>
            <span className="admin-page-datetime">{formatDateTime(currentTime)}</span>
          </div>
        </section>

        <section className="content-stack admin-leave-layout">
          <div className="requests-column">
              <div className="card">
                <h3>Requests</h3>
                <div className="card-box requests-list">
                  {requests.length === 0 && (
                    <div style={{ color: '#818cf8', padding: 16 }}>No leave requests found.</div>
                  )}
                  {requests.map(r => (
                    <div key={r.id} className={`request-item ${String(r.id) === String(selectedId) ? 'request-item--active' : ''}`} onClick={() => setSelectedId(r.id)}>
                      <div className="request-item__title">{r.subject || '(No subject)'}</div>
                      <div className="request-item__meta">
                        <span style={{ marginRight: 8 }}>By: {r.employee || r.user || r.userId || '-'}</span>
                        {r.status && (<span className={getStatusBadgeClass(r.status)} style={{ marginLeft: 8 }}>{r.status}</span>)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
          </div>

          <div className="detail-column">
            <div className="card">
              <h3>Employee</h3>
              <div className="card-box detail-box">
                <div className="detail-header">
                  <div>
                    <strong>{selected.subject || '(No subject)'}</strong>
                    <div className="detail-timestamp">By: {selected.employee || selected.user || selected.userId || 'Unknown'} • {selected.timestamp}</div>
                  </div>
                  <div className="detail-type">
                    <span style={{ color: '#cbd5e1', fontSize: 13 }}>Type:</span>
                    <span style={{ marginLeft: 8, fontWeight: 600 }}>{formatLeaveType(selected.type || selected.leaveType)}</span>
                  </div>
                </div>

                <div className="detail-body">
                  <textarea readOnly value={selected.body} />
                </div>

                <div className="detail-meta">
                  <span>Status: </span>
                  {selected.status ? (
                    <span className={getStatusBadgeClass(selected.status)}>{selected.status}</span>
                  ) : (
                    <span className="status-badge__pending">PENDING</span>
                  )}
                </div>

                <div className="detail-actions">
                  <button className="btn btn--reject" onClick={() => updateRequestStatus(selected.id, 'REJECTED')} disabled={updatingIds.includes(String(selected.id))}>
                    {updatingIds.includes(String(selected.id)) && selected.status === 'REJECTED' ? 'Rejecting...' : 'Reject'}
                  </button>
                  <button className="btn btn--approve" onClick={() => updateRequestStatus(selected.id, 'APPROVED')} disabled={updatingIds.includes(String(selected.id))}>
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

