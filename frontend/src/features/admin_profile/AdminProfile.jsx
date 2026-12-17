import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../../shared/hooks/useAuth';
import { formatDateTime, resolveAvatarUrl } from '../../shared/utils/utils';

export default function AdminProfile() {
  const navigate = useNavigate();
  const { user, token, logout, updateUser } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState(null);
  const [formError, setFormError] = useState('');
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());

  // Form state will be initialized from authenticated user when available
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    phoneNumber: ''
  });

  const NAV_ITEMS = [
    { id: 'dashboard', label: 'Team Overview' },
    { id: 'attendance', label: 'Attendance Log' },
    { id: 'leave', label: 'Leave Approvals' },
    { id: 'profile', label: 'Profile' },
    { id: 'settings', label: 'Settings' }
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

  // Initialize form from auth user
  useEffect(() => {
    if (user) {
      setFormData({
        firstName: user.firstName || '',
        lastName: user.lastName || '',
        phoneNumber: user.phoneNumber || ''
      });
      setAvatarPreview(user.avatarUrl || null);
    }
  }, [user]);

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

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleAvatarChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type || !file.type.startsWith('image/')) {
        setFormError('Please select a valid image file');
        return;
      }
      const maxBytes = 5 * 1024 * 1024; // 5MB
      if (file.size > maxBytes) {
        setFormError('Image is too large (max 5 MB)');
        return;
      }

      const reader = new FileReader();
      reader.onloadend = () => {
        setAvatarPreview(reader.result);
        setFormData(prev => ({ ...prev, avatar: file, removeAvatar: false }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveAvatar = () => {
    setAvatarPreview(null);
    setFormData(prev => ({ ...prev, avatar: null, removeAvatar: true }));
  };

  const handleSaveChanges = async () => {
    if (!token) {
      navigate('/');
      return;
    }

    try {
      setFormError('');
      setIsSaving(true);

      let response;
      if (formData.avatar) {
        const data = new FormData();
        data.append('firstName', formData.firstName);
        data.append('lastName', formData.lastName);
        data.append('phoneNumber', formData.phoneNumber);
        data.append('avatar', formData.avatar);

        response = await axios.put('http://localhost:8080/api/auth/user/profile', data, {
          headers: { Authorization: `Bearer ${token}` }
        });
      } else {
        const payload = {
          firstName: formData.firstName,
          lastName: formData.lastName,
          phoneNumber: formData.phoneNumber,
          removeAvatar: !!formData.removeAvatar
        };
        response = await axios.put('http://localhost:8080/api/auth/user/profile', payload, {
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
        });
      }

      // Update local and global user
      if (response?.data) {
        setFormData({
          firstName: response.data.firstName || '',
          lastName: response.data.lastName || '',
          phoneNumber: response.data.phoneNumber || ''
        });
        if (response.data.avatarUrl) setAvatarPreview(response.data.avatarUrl);
        try { updateUser(response.data); } catch (e) { console.warn('updateUser failed', e); }
      }

      setIsEditing(false);
    } catch (err) {
      console.error('Admin profile save error', err);
      setFormError(err.response?.data?.message || err.message || 'Failed to save');
      alert(formError || 'Failed to save profile');
    } finally {
      setIsSaving(false);
    }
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
            <h1 className="m-0 text-[28px] font-bold text-white">Profile</h1>
            <div className="inline-flex items-center gap-2.5">
              <span className="inline-flex items-center rounded-full border border-accent-lighter/70 bg-brand-gradient px-2.5 py-[5px] text-[11px] font-extrabold uppercase tracking-[0.06em] text-white shadow-[0_6px_16px_rgba(79,70,229,0.35)]">Admin</span>
              <span className="text-sm text-accent-soft">{formatDateTime(currentTime)}</span>
            </div>
          </div>

          <div className="grid grid-cols-[1fr_2fr] items-start gap-[60px] rounded-panel border border-border-base bg-surface p-10 shadow-card max-[1200px]:grid-cols-1 max-[1200px]:gap-10 max-[480px]:p-[15px] max-[768px]:gap-6 max-[768px]:p-5">
            <div className="flex flex-col items-center gap-5 max-[1200px]:border-b max-[1200px]:border-border-base max-[1200px]:pb-10">
              <div className="flex h-40 w-40 items-center justify-center overflow-hidden rounded-panel border-2 border-border-base bg-[linear-gradient(135deg,#1f2933,#0f0f0f)] shadow-[0_10px_30px_rgba(0,0,0,0.5)] max-[480px]:h-[100px] max-[480px]:w-[100px] max-[768px]:h-[120px] max-[768px]:w-[120px]">
                {avatarPreview ? (
                  <img src={resolveAvatarUrl(avatarPreview)} alt="Profile Avatar" className="h-full w-full object-cover" />
                ) : (
                  <div className="text-[80px] text-accent-soft max-[480px]:text-[50px] max-[768px]:text-[60px]">👤</div>
                )}
              </div>

              {isEditing && (
                <div className="flex w-full flex-col gap-3">
                  <label className="block cursor-pointer select-none rounded-field border-0 bg-brand-gradient px-5 py-3 text-center text-sm font-bold uppercase tracking-[0.05em] text-white transition-all duration-300 ease-[ease] hover:shadow-[0_8px_24px_rgba(99,102,241,0.45)]">
                    <input className="hidden" type="file" accept="image/*" onChange={handleAvatarChange} />
                    Upload New
                  </label>
                  {avatarPreview && (
                    <button className="cursor-pointer select-none rounded-field border-[1.5px] border-[rgba(239,68,68,0.45)] bg-[rgba(239,68,68,0.15)] px-5 py-3 text-sm font-bold uppercase tracking-[0.05em] text-danger transition-all duration-300 ease-[ease] hover:bg-[rgba(239,68,68,0.25)] hover:shadow-[0_8px_24px_rgba(239,68,68,0.3)]" type="button" onClick={handleRemoveAvatar}>Remove Avatar</button>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-6">
              <div className="grid grid-cols-2 gap-5 max-[768px]:grid-cols-1 max-[768px]:gap-3">
                <div className="flex flex-col gap-2.5">
                  <label className="text-sm font-semibold uppercase tracking-[0.05em] text-accent-soft">First Name</label>
                  <input className="w-full rounded-field border-[1.5px] border-border-base bg-panel px-4 py-3 text-base text-ink transition-all duration-300 ease-[ease] focus:border-accent focus:bg-surface focus:shadow-focus focus:outline-none disabled:cursor-not-allowed disabled:border-border-base disabled:bg-surface disabled:text-accent-soft" name="firstName" value={formData.firstName} onChange={handleInputChange} disabled={!isEditing} />
                </div>
                <div className="flex flex-col gap-2.5">
                  <label className="text-sm font-semibold uppercase tracking-[0.05em] text-accent-soft">Last Name</label>
                  <input className="w-full rounded-field border-[1.5px] border-border-base bg-panel px-4 py-3 text-base text-ink transition-all duration-300 ease-[ease] focus:border-accent focus:bg-surface focus:shadow-focus focus:outline-none disabled:cursor-not-allowed disabled:border-border-base disabled:bg-surface disabled:text-accent-soft" name="lastName" value={formData.lastName} onChange={handleInputChange} disabled={!isEditing} />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 max-[768px]:gap-3">
                <div className="col-span-full flex flex-col gap-2.5">
                  <label className="text-sm font-semibold uppercase tracking-[0.05em] text-accent-soft">Phone Number</label>
                  <input className="w-full rounded-field border-[1.5px] border-border-base bg-panel px-4 py-3 text-base text-ink transition-all duration-300 ease-[ease] focus:border-accent focus:bg-surface focus:shadow-focus focus:outline-none disabled:cursor-not-allowed disabled:border-border-base disabled:bg-surface disabled:text-accent-soft" name="phoneNumber" value={formData.phoneNumber} onChange={handleInputChange} disabled={!isEditing} />
                </div>
              </div>

              <div className="mt-5 flex gap-4 max-[768px]:flex-col">
                {!isEditing ? (
                  <button className="cursor-pointer select-none rounded-field border-0 bg-brand-gradient px-6 py-3 text-sm font-bold uppercase tracking-[0.05em] text-white transition-all duration-300 ease-[ease] enabled:hover:shadow-accent disabled:cursor-not-allowed disabled:opacity-60 max-[768px]:w-full max-[768px]:px-4 max-[768px]:py-3 max-[768px]:text-sm" onClick={() => setIsEditing(true)}>Edit Profile</button>
                ) : (
                  <>
                    <button className="cursor-pointer select-none rounded-field border-0 bg-brand-gradient px-6 py-3 text-sm font-bold uppercase tracking-[0.05em] text-white transition-all duration-300 ease-[ease] enabled:hover:shadow-accent disabled:cursor-not-allowed disabled:opacity-60 max-[768px]:w-full max-[768px]:px-4 max-[768px]:py-3 max-[768px]:text-sm" onClick={handleSaveChanges} disabled={isSaving}>{isSaving ? 'Saving...' : 'Save Changes'}</button>
                    <button className="cursor-pointer select-none rounded-field border-[1.5px] border-border-base bg-transparent px-6 py-3 text-sm font-bold uppercase tracking-[0.05em] text-accent-soft transition-all duration-300 ease-[ease] enabled:hover:border-accent enabled:hover:bg-accent/10 enabled:hover:shadow-[0_8px_25px_rgba(99,102,241,0.3)] disabled:cursor-not-allowed disabled:opacity-60 max-[768px]:w-full max-[768px]:px-4 max-[768px]:py-3 max-[768px]:text-sm" onClick={() => setIsEditing(false)} disabled={isSaving}>Cancel</button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
