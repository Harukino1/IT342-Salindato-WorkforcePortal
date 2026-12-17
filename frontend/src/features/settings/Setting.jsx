import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../../shared/hooks/useAuth';
import { formatDateTime } from '../../shared/utils/utils';

const NAV_ITEMS = [
	{ id: 'dashboard', label: 'Dashboard' },
	{ id: 'attendance', label: 'Log Hours' },
	{ id: 'leave', label: 'Leave Application' },
	{ id: 'profile', label: 'Profile' },
	{ id: 'settings', label: 'Settings' },
];

// formatDateTime moved to shared utils

export default function Settings() {
	const navigate = useNavigate();
	const { token, logout } = useAuth();
	const [activeNav, setActiveNav] = useState('settings');
	const [currentTime, setCurrentTime] = useState(new Date());
	const [loading, setLoading] = useState(true);
	const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

	const [oldPassword, setOldPassword] = useState('');
	const [newPassword, setNewPassword] = useState('');
	const [isSaving, setIsSaving] = useState(false);
	const [message, setMessage] = useState('');
	const [error, setError] = useState('');

	useEffect(() => {
		const timer = setInterval(() => setCurrentTime(new Date()), 1000);
		setLoading(false);
		return () => clearInterval(timer);
	}, []);

	const handleNavClick = (id) => {
		setActiveNav(id);
		if (id === 'dashboard') navigate('/dashboard', { replace: true });
		else if (id === 'attendance') navigate('/attendance', { replace: true });
		else if (id === 'leave') navigate('/leave', { replace: true });
		else if (id === 'profile') navigate('/profile', { replace: true });
		else if (id === 'settings') navigate('/settings', { replace: true });
	};

	const handleLogoutClick = () => setShowLogoutConfirm(true);
	const handleLogoutCancel = () => setShowLogoutConfirm(false);

	const handleLogoutConfirm = async () => {
		await logout();
		navigate('/');
	};

	const handleSave = useCallback(async () => {
		setMessage('');
		setError('');
		if (!oldPassword || !newPassword) {
			setError('Please fill both fields.');
			return;
		}
		if (newPassword.length < 8) {
			setError('New password must be at least 8 characters long.');
			return;
		}
		if (!token) {
			navigate('/');
			return;
		}

		try {
			setIsSaving(true);
			// Attempt to change password (backend endpoint assumed)
			await axios.post('http://localhost:8080/api/auth/change-password', {
				oldPassword,
				newPassword,
			}, {
				headers: { Authorization: `Bearer ${token}` },
			});
			setMessage('Password updated successfully.');
			setOldPassword('');
			setNewPassword('');
		} catch (err) {
			console.error('Error changing password', err);
			setError(err.response?.data?.message || 'Failed to update password');
			if (err.response?.status === 401) {
				navigate('/');
			}
		} finally {
			setIsSaving(false);
		}
	}, [oldPassword, newPassword, navigate, token]);

	if (loading) {
		return (
			<div className="page-loading" role="status" aria-live="polite" aria-busy="true">
				<div className="page-loading__spinner" />
				<span>Loading settings...</span>
			</div>
		);
	}

	return (
		<div className="flex h-screen gap-[30px] bg-app p-[30px] font-display text-ink max-[768px]:h-auto max-[768px]:flex-col max-[768px]:gap-5 max-[768px]:p-5">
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

			<aside className="flex h-full w-[280px] shrink-0 flex-col rounded-panel bg-surface px-5 py-[30px] shadow-panel max-[768px]:w-full max-[768px]:flex-row max-[768px]:gap-2.5 max-[768px]:overflow-x-auto max-[768px]:rounded-card max-[768px]:p-2.5">
				<div>
					<span className="mb-[30px] block w-full text-center text-[32px] font-bold leading-[1.3] tracking-[-0.02em] text-brand-gradient max-[768px]:mb-0 max-[768px]:text-[24px]">WorkForce<br />Portal</span>
				</div>

				<nav className="flex flex-grow flex-col gap-3 max-[768px]:flex-row max-[768px]:gap-2.5">
					{NAV_ITEMS.map(({ id, label }) => (
						<button
							key={id}
							className={`flex cursor-pointer items-center rounded-card border-0 bg-transparent px-[18px] py-[14px] text-left text-base text-ink transition-all duration-300 ease-[ease] hover:bg-brand-gradient hover:text-white max-[768px]:flex-1 max-[768px]:px-3 max-[768px]:py-2.5 max-[768px]:text-center max-[768px]:text-sm max-[768px]:whitespace-nowrap ${activeNav === id ? 'bg-brand-gradient font-semibold text-white shadow-accent' : ''}`}
							onClick={() => handleNavClick(id)}
						>
							{label}
						</button>
					))}
				</nav>

				<div className="flex-1" />

				<button className="mt-auto cursor-pointer rounded-card border-0 bg-danger px-[14px] py-[14px] text-base font-bold text-white transition-all duration-300 ease-[ease] hover:shadow-danger max-[768px]:mt-0 max-[768px]:px-3 max-[768px]:py-2.5 max-[768px]:text-sm" type="button" onClick={handleLogoutClick}>
					Logout
				</button>
			</aside>

			<main className="flex h-full flex-1 flex-col overflow-hidden rounded-panel bg-surface p-[30px] shadow-panel-soft max-[768px]:mt-4 max-[768px]:p-5">
				<div className="flex flex-1 flex-col gap-3 overflow-hidden">
					<div className="mb-2.5 flex items-baseline justify-between">
						<h1 className="text-[28px] font-bold text-white">Settings</h1>
						<span className="text-sm text-accent-soft">{formatDateTime(currentTime)}</span>
					</div>

					<div className="relative h-auto max-h-[220px] min-h-0 w-full self-stretch overflow-hidden rounded-panel border border-border-base bg-surface p-3.5 shadow-card">
						<div className="flex h-full flex-col gap-[18px]">
							<div className="flex items-start gap-10 max-[768px]:flex-col max-[768px]:gap-3">
								<div className="flex flex-1 flex-col gap-2">
									<label className="text-left text-sm font-semibold text-ink">Old Password</label>
									<input
										className="w-full rounded-control border border-[#2d3748] bg-panel px-3 py-2.5 text-sm text-ink focus:border-accent focus:shadow-focus-tight focus:outline-none"
										type="password"
										value={oldPassword}
										onChange={(e) => setOldPassword(e.target.value)}
										placeholder="Enter old password"
									/>
								</div>

								<div className="flex flex-1 flex-col gap-2">
									<label className="text-left text-sm font-semibold text-ink">New Password</label>
									<input
										className="w-full rounded-control border border-[#2d3748] bg-panel px-3 py-2.5 text-sm text-ink focus:border-accent focus:shadow-focus-tight focus:outline-none"
										type="password"
										value={newPassword}
										onChange={(e) => setNewPassword(e.target.value)}
										placeholder="Enter new password"
									/>
								</div>
							</div>

							{error && <div className="rounded-control border border-[rgba(239,68,68,0.12)] bg-[rgba(239,68,68,0.08)] px-3 py-2.5 text-[#f87171]">{error}</div>}
							{message && <div className="rounded-control border border-[rgba(99,102,241,0.12)] bg-[rgba(99,102,241,0.08)] px-3 py-2.5 text-accent-soft">{message}</div>}

							<div className="absolute bottom-[14px] right-4">
								<button className="cursor-pointer rounded-control border-0 bg-brand-gradient px-[14px] py-2 font-bold text-white disabled:cursor-not-allowed disabled:opacity-[0.65]" onClick={handleSave} disabled={isSaving}>
									{isSaving ? 'Saving...' : 'Save Changes'}
								</button>
							</div>
						</div>
					</div>
				</div>
			</main>
		</div>
	);
}


