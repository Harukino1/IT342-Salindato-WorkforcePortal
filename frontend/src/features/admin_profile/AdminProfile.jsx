import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../../shared/hooks/useAuth';
import { formatDateTime, resolveAvatarUrl } from '../../shared/utils/utils';
import '../dashboard/Dashboard.css';
import '../admin_dashboard/AdminDashboard.css';
import '../../features/profile/Profile.css';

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
    <div className="shell profile-page admin-page">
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
            <button key={id} className={`nav-item ${id === getActiveId() ? 'nav-item--active' : ''}`} onClick={() => handleNavClick(id)}>{label}</button>
          ))}
        </nav>
        <div className="sidebar__spacer" />
        <button className="sidebar__logout" onClick={handleLogoutClick}>Logout</button>
      </aside>

      <main className={`main ${enter ? 'enter' : ''}`}>
        <div className="content">
          <div className="page-header admin-page-header">
            <h1 className="admin-page-title page-title">Profile</h1>
            <div className="admin-header-meta">
              <span className="admin-header-tag">Admin</span>
              <span className="admin-page-datetime">{formatDateTime(currentTime)}</span>
            </div>
          </div>

          <div className="profile-card">
            <div className="avatar-section">
              <div className="avatar-container">
                {avatarPreview ? (
                  <img src={resolveAvatarUrl(avatarPreview)} alt="Profile Avatar" className="avatar-image" />
                ) : (
                  <div className="avatar-placeholder">👤</div>
                )}
              </div>

              {isEditing && (
                <div className="avatar-actions">
                  <label className="btn btn-upload">
                    <input type="file" accept="image/*" onChange={handleAvatarChange} style={{display:'none'}} />
                    Upload New
                  </label>
                  {avatarPreview && (
                    <button className="btn btn-remove" type="button" onClick={handleRemoveAvatar}>Remove Avatar</button>
                  )}
                </div>
              )}
            </div>

            <div className="profile-info">
              <div className="form-row">
                <div className="form-group">
                  <label>First Name</label>
                  <input name="firstName" value={formData.firstName} onChange={handleInputChange} disabled={!isEditing} className="form-input" />
                </div>
                <div className="form-group">
                  <label>Last Name</label>
                  <input name="lastName" value={formData.lastName} onChange={handleInputChange} disabled={!isEditing} className="form-input" />
                </div>
              </div>

              <div className="form-row full-width">
                <div className="form-group full-width">
                  <label>Phone Number</label>
                  <input name="phoneNumber" value={formData.phoneNumber} onChange={handleInputChange} disabled={!isEditing} className="form-input" />
                </div>
              </div>

              <div className="profile-actions">
                {!isEditing ? (
                  <button className="btn btn-primary" onClick={() => setIsEditing(true)}>Edit Profile</button>
                ) : (
                  <>
                    <button className="btn btn-primary" onClick={handleSaveChanges} disabled={isSaving}>{isSaving ? 'Saving...' : 'Save Changes'}</button>
                    <button className="btn btn-secondary" onClick={() => setIsEditing(false)} disabled={isSaving}>Cancel</button>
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
