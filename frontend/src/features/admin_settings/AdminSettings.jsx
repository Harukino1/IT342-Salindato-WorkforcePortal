import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../shared/hooks/useAuth';
import { formatDateTime } from '../../shared/utils/utils';

export default function AdminSettings() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());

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
    return () => { clearTimeout(t); setEnter(false); };
  }, [location.pathname]);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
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

  const handleNavClick = (id) => {
    if (id === 'dashboard') navigate('/admin-dashboard');
    else if (id === 'attendance') navigate('/admin-attendance');
    else if (id === 'leave') navigate('/admin-leave');
    else if (id === 'profile') navigate('/admin-profile');
    else if (id === 'settings') navigate('/admin-settings');
  };

  const handleSave = () => {
    setIsSaving(true);
    setTimeout(() => setIsSaving(false), 800);
  };

  return (
    <div className="flex h-screen gap-[30px] overflow-hidden bg-app p-[30px] font-display text-ink max-[480px]:gap-3 max-[480px]:p-3 max-[768px]:h-auto max-[768px]:w-full max-[768px]:flex-col max-[768px]:gap-5 max-[768px]:p-5">
      {showLogoutConfirm && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/50">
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

      <aside className="flex h-full w-[280px] shrink-0 flex-col rounded-panel bg-surface px-5 py-[30px] shadow-panel max-[768px]:w-full max-[768px]:flex-row max-[768px]:gap-2.5 max-[768px]:overflow-x-auto max-[768px]:rounded-card max-[768px]:p-[15px]">
        <div>
          <span className="mb-[30px] block w-full text-center text-[32px] font-bold leading-[1.3] tracking-[-0.02em] text-brand-gradient max-[768px]:mb-0 max-[768px]:text-[24px]">WorkForce<br />Portal</span>
        </div>
        <nav className="flex flex-grow flex-col gap-3 max-[768px]:flex-row max-[768px]:flex-nowrap max-[768px]:gap-2.5">
          {NAV_ITEMS.map(({ id, label }) => (
            <button key={id} className={`flex cursor-pointer select-none items-center rounded-card border-0 bg-transparent px-[18px] py-[14px] text-left text-base text-ink transition-all duration-300 ease-[ease] hover:bg-brand-gradient hover:text-white max-[768px]:flex-1 max-[768px]:px-3 max-[768px]:py-2.5 max-[768px]:text-center max-[768px]:text-sm max-[768px]:whitespace-nowrap ${id === getActiveId() ? 'bg-brand-gradient font-semibold text-white shadow-accent' : ''}`} onClick={() => handleNavClick(id)}>{label}</button>
          ))}
        </nav>
        <div className="flex-1 max-[768px]:hidden" />
        <button className="mt-auto cursor-pointer rounded-card border-0 bg-danger px-[14px] py-[14px] text-base font-bold text-white transition-all duration-300 ease-[ease] hover:shadow-danger max-[768px]:mt-0 max-[768px]:px-3 max-[768px]:py-2.5 max-[768px]:text-sm" onClick={handleLogoutClick}>Logout</button>
      </aside>

      <main className={`flex h-full flex-1 animate-admin-in flex-col rounded-panel bg-surface p-[18px] shadow-panel-soft max-[768px]:p-5 ${enter ? 'animate-admin-in' : ''}`}>
        <div className="flex min-h-0 flex-1 flex-col gap-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h1 className="m-0 text-[28px] font-bold text-white">Settings</h1>
            <div className="inline-flex items-center gap-2.5">
              <span className="inline-flex items-center rounded-full border border-accent-lighter/70 bg-brand-gradient px-2.5 py-[5px] text-[11px] font-extrabold uppercase tracking-[0.06em] text-white shadow-[0_6px_16px_rgba(79,70,229,0.35)]">Admin</span>
              <span className="text-sm text-accent-soft">{formatDateTime(currentTime)}</span>
            </div>
          </div>

          <div className="relative h-auto max-h-[220px] min-h-0 w-full self-stretch overflow-hidden rounded-panel border border-border-base bg-surface p-3.5 shadow-card">
            <div className="flex h-full flex-col gap-[18px]">
              <div className="flex items-start gap-10 max-[768px]:flex-col max-[768px]:gap-3">
                <div className="flex flex-1 flex-col gap-2">
                  <label className="text-left text-sm font-semibold text-ink">Old Password</label>
                  <input className="w-full rounded-control border border-[#2d3748] bg-panel px-3 py-2.5 text-sm text-ink focus:border-accent focus:shadow-focus-tight focus:outline-none" type="password" value={oldPassword} onChange={e => setOldPassword(e.target.value)} placeholder="Enter old password" />
                </div>
                <div className="flex flex-1 flex-col gap-2">
                  <label className="text-left text-sm font-semibold text-ink">New Password</label>
                  <input className="w-full rounded-control border border-[#2d3748] bg-panel px-3 py-2.5 text-sm text-ink focus:border-accent focus:shadow-focus-tight focus:outline-none" type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="Enter new password" />
                </div>
              </div>

              <div className="absolute bottom-[14px] right-4">
                <button className="cursor-pointer rounded-control border-0 bg-brand-gradient px-[14px] py-2 font-bold text-white disabled:cursor-not-allowed disabled:opacity-[0.65]" onClick={handleSave} disabled={isSaving}>{isSaving ? 'Saving...' : 'Save Changes'}</button>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

