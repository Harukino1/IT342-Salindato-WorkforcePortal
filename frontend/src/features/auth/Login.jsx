import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../../shared/hooks/useAuth';


const Login = () => {
  const normalizeRole = (role) => {
	if (!role) return null;

	const value = String(role).trim().toLowerCase();
	if (value === 'admin' || value === 'manager') return value;
	if (value === 'member' || value === 'user') return 'member';

	return value;
  };

  const [formData, setFormData] = useState({
	email: '',
	password: '',
	rememberMe: false
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const navigate = useNavigate();
  const { login } = useAuth();

  const handleChange = (e) => {
	const { name, value, type, checked } = e.target;
	setFormData(prev => ({
	  ...prev,
	  [name]: type === 'checkbox' ? checked : value
	}));

	if(error) setError('');
  };

  const handleSubmit = async (e) => {
	e.preventDefault();
	setError('');

	if (!formData.email || !formData.password) {
	  setError('Please fill in all fields');
	  return;
	}

	const loginData = {
	  email: formData.email,
	  password: formData.password,
	}

	try{
	  setLoading(true);
	  const response = await axios.post('http://localhost:8080/api/auth/login', loginData, {
		headers: {
		  'Content-Type': 'application/json'
		}
	  });

	  if (response.status === 200) {
		const { token, userId, email, firstName, lastName, role } = response.data;
		const normalizedRole = normalizeRole(role);

		// Call login from AuthContext
		await login(token, {
		  id: userId,
		  email,
		  firstName,
		  lastName,
		  role: normalizedRole
		});

		if(formData.rememberMe) {
		  localStorage.setItem('rememberMe', 'true');
		}else{
		  localStorage.removeItem('rememberMe');
		}

		// Route based on role
		if (normalizedRole === 'admin' || normalizedRole === 'manager') {
		  navigate('/admin-dashboard', { replace: true });
		} else {
		  navigate('/dashboard', { replace: true });
		}
	  }
	} catch (err) {
	  console.error('Login error:', err);

	  if(err.response){
		if(err.response.status === 401){
		  setError('Invalid email or password');
		}else if(err.response.status === 400){
		  setError('Invalid, please check your login details');
		}else{
		  setError(err.response.data?.message || 'Login failed. Please try again.');
		}
	  }else if(err.request){
		setError('Backend no response.');
	  }else{
		setError('An error occurred. Please try again.');
	  }
	} finally {
	  setLoading(false);
	}
  };

  return (
	<div className="flex min-h-screen items-center justify-center bg-app p-5">
	  <div className="w-full max-w-[480px] animate-auth-in rounded-panel bg-surface px-[60px] py-[50px] shadow-auth-card">
		<div className="text-center">
		  <h2 className="text-[34px] font-bold text-white">Welcome Back</h2>
		  <p className="mt-2.5 text-center text-ink-muted">Sign in to continue</p>
		</div>

		{error && (
		  <div className="mb-5 rounded-control border border-alert-error-border bg-alert-error-bg px-4 py-3 text-sm text-alert-error-ink">
			⚠️ {error}
		  </div>
		)}

		{loading && (
		  <div className="mb-5 rounded-control bg-alert-bg px-4 py-3 text-sm text-alert-ink">
			⏳ Signing in...
		  </div>
		)}

		<form onSubmit={handleSubmit}>
		  <div>
			<label className="font-semibold text-ink">Email Address</label>
			<input
			  className="w-full rounded-card border-2 border-border-base bg-black p-[15px] text-base text-white transition-all duration-300 ease-[ease] placeholder:text-ink-subtle focus:border-accent focus:shadow-auth-focus focus:outline-none disabled:cursor-not-allowed disabled:bg-[#f5f5f5]"
			  type="email"
			  name="email"
			  value={formData.email}
			  onChange={handleChange}
			  placeholder="you@example.com"
			  required
			/>
		  </div>

		  <div>
			<label className="font-semibold text-ink">Password</label>

			<div className="relative">
			  <input
				className="w-full rounded-card border-2 border-border-base bg-black p-[15px] pr-12 text-base text-white transition-all duration-300 ease-[ease] placeholder:text-ink-subtle focus:border-accent focus:shadow-auth-focus focus:outline-none disabled:cursor-not-allowed disabled:bg-[#f5f5f5]"
				type={showPassword ? 'text' : 'password'}
				name="password"
				value={formData.password}
				onChange={handleChange}
				placeholder={showPassword ? 'Enter your password' : '••••••••'}
				required
			  />

			  <button
				type="button"
				className="absolute right-[14px] top-1/2 -translate-y-1/2 cursor-pointer border-0 bg-transparent text-[18px] text-ink-muted transition-colors duration-200 ease-[ease] hover:text-accent"
				onClick={() => setShowPassword(prev => !prev)}
				aria-label="Toggle password visibility"
			  >
				{showPassword ? '🫣' : '👀'}
			  </button>
			</div>
		  </div>

		  <div className="mb-[30px] flex items-center justify-between">
			<div className="flex items-center gap-2 text-ink-muted">
			  <input
				className="accent-accent"
				type="checkbox"
				name="rememberMe"
				checked={formData.rememberMe}
				onChange={handleChange}
			  />
			  <label>Remember me</label>
			</div>
		  </div>

		  <button type="submit" className="w-full cursor-pointer rounded-card border-0 bg-brand-gradient p-4 text-lg font-semibold text-white transition-all duration-300 ease-[ease] hover:-translate-y-0.5 hover:shadow-auth-hover disabled:cursor-not-allowed disabled:opacity-70">
			Sign In
		  </button>

		  <div className="mt-[30px] text-center text-ink-muted">
			Don’t have an account?
			<Link className="font-semibold text-accent-soft no-underline hover:underline" to="/register"> Sign up</Link>
		  </div>
		</form>
	  </div>
	</div>
  );
};

export default Login;
