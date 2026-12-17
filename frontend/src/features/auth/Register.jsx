import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';


const Register = () => {
    const [formData, setFormData] = useState({
        email: '',
        firstName: '',
        lastName: '',
        phoneNumber: '',
        password: '',
        confirmPassword: ''
    });

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [showPassword, setShowPassword] = useState(false);

    const navigate = useNavigate();

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: value
        }));
        if (error) setError('');
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setSuccess('');

        {/* Password Matching */}
        if (formData.password !== formData.confirmPassword) {
            setError('Passwords do not match');
            return;
        }

        {/* Password Length Validation */}
        if (formData.password.length < 6) {
            setError('Password must be at least 6 characters');
            return;
        }

        const registrationData = {
            email: formData.email,
            firstName: formData.firstName,
            lastName: formData.lastName,
            phoneNumber: formData.phoneNumber,
            password: formData.password,
            role: 'Member'
        };

        try {
            setLoading(true);
            console.log('Sending registration data:', registrationData);

            const response = await axios.post('http://localhost:8080/api/auth/register', registrationData, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            console.log('Registration response:', response);

            if (response.status === 201 || response.status === 200) {
                setSuccess('Registration successful! Redirecting to login...');
                setFormData({
                    email: '',
                    firstName: '',
                    lastName: '',
                    phoneNumber: '',
                    password: '',
                    confirmPassword: ''
                });

                setTimeout(() => {
                    navigate('/');
                }, 2000);
            }
        } catch (error) {
            console.error('Registration error:', error);

            if (error.response) {
                if (error.response.status === 409) {
                    setError('Email already exists. Please use a different email.');
                } else if (error.response.status === 400) {
                    setError('Invalid registration data. Please check your inputs.');
                } else {
                    setError(error.response.data?.message || 'Registration failed. Please try again.');
                }
            } else if (error.request) {
                setError('No response from server. Please check if backend is running.');
            } else {
                setError('Error: ' + error.message);
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="flex min-h-screen items-center justify-center bg-app p-5">
            <div className="w-full max-w-[520px] animate-auth-in rounded-panel bg-surface px-[60px] py-[50px] shadow-auth-card">
                <div>
                    <h2 className="text-center text-[34px] font-bold text-white">Create Account</h2>
                    <p className="mb-[35px] mt-2.5 text-center text-ink-muted">Fill in the details below</p>
                </div>

                {/* Display Messages */}
                {error && (
                    <div className="mb-5 rounded-control border border-alert-error-border bg-alert-error-bg px-4 py-3 text-sm text-alert-error-ink">
                        ⚠️ {error}
                    </div>
                )}

                {success && (
                    <div className="mb-5 rounded-control border border-alert-success-border bg-alert-success-bg px-4 py-3 text-sm text-alert-success-ink">
                        ✅ {success}
                    </div>
                )}

                {loading && (
                    <div className="mb-5 rounded-control bg-alert-bg px-4 py-3 text-sm text-alert-ink">
                        ⏳ Processing registration...
                    </div>
                )}

                {/* Email */}
                <form onSubmit={handleSubmit}>
                    <div className="w-full">
                        <label className="mb-2.5 block font-semibold text-ink">Email Address</label>
                        <input
                            className="w-full rounded-card border-2 border-border-base bg-black p-[15px] text-base text-white transition-all duration-300 ease-[ease] placeholder:text-ink-subtle focus:border-accent focus:shadow-auth-focus focus:outline-none disabled:cursor-not-allowed disabled:bg-[#f5f5f5]"
                            type="email"
                            name="email"
                            placeholder="you@example.com"
                            value={formData.email}
                            onChange={handleChange}
                            required
                            disabled={loading}
                        />
                    </div>

                    {/* Firstname */}
                    <div className="flex gap-5">
                        <div className="w-full">
                            <label className="mb-2.5 block font-semibold text-ink">First Name</label>
                            <input
                            className="w-full rounded-card border-2 border-border-base bg-black p-[15px] text-base text-white transition-all duration-300 ease-[ease] placeholder:text-ink-subtle focus:border-accent focus:shadow-auth-focus focus:outline-none disabled:cursor-not-allowed disabled:bg-[#f5f5f5]"
                            type="text"
                            name="firstName"
                                placeholder="John"
                                value={formData.firstName}
                                onChange={handleChange}
                                required
                                disabled={loading}
                            />
                        </div>

                        {/* Lastname */}
                        <div className="w-full">
                            <label className="mb-2.5 block font-semibold text-ink">Last Name</label>
                            <input
                            className="w-full rounded-card border-2 border-border-base bg-black p-[15px] text-base text-white transition-all duration-300 ease-[ease] placeholder:text-ink-subtle focus:border-accent focus:shadow-auth-focus focus:outline-none disabled:cursor-not-allowed disabled:bg-[#f5f5f5]"
                            type="text"
                            name="lastName"
                                placeholder="Doe"
                                value={formData.lastName}
                                onChange={handleChange}
                                required
                                disabled={loading}
                            />
                        </div>
                    </div>

                    {/* Phone Number */}
                    <div className="w-full">
                        <label className="mb-2.5 block font-semibold text-ink">Phone Number</label>
                        <input
                            className="w-full rounded-card border-2 border-border-base bg-black p-[15px] text-base text-white transition-all duration-300 ease-[ease] placeholder:text-ink-subtle focus:border-accent focus:shadow-auth-focus focus:outline-none disabled:cursor-not-allowed disabled:bg-[#f5f5f5]"
                            type="tel"
                            name="phoneNumber"
                            placeholder="+63 9XX XXX XXXX"
                            value={formData.phoneNumber}
                            onChange={handleChange}
                            required
                            disabled={loading}
                        />
                    </div>

                    {/* Password */}
                    <div className="w-full">
                        <label className="mb-2.5 block font-semibold text-ink">Password</label>
                        <div className="relative">
                            <input
                            className="w-full rounded-card border-2 border-border-base bg-black p-[15px] pr-12 text-base text-white transition-all duration-300 ease-[ease] placeholder:text-ink-subtle focus:border-accent focus:shadow-auth-focus focus:outline-none disabled:cursor-not-allowed disabled:bg-[#f5f5f5]"
                            type={showPassword ? 'text' : 'password'}
                            name="password"
                                placeholder="Create a password (min. 6 characters)"
                                value={formData.password}
                                onChange={handleChange}
                                required
                                minLength="6"
                                disabled={loading}
                            />
                            <button
                                type="button"
                                className="absolute right-[14px] top-1/2 -translate-y-1/2 cursor-pointer border-0 bg-transparent text-[18px] text-ink-muted transition-colors duration-200 ease-[ease] hover:text-accent disabled:cursor-not-allowed disabled:opacity-70"
                                onClick={() => setShowPassword(prev => !prev)}
                                disabled={loading}
                            >
                                {showPassword ? '🙈' : '👁️'}
                            </button>
                        </div>
                    </div>

                    {/* Confirm Password */}
                    <div className="w-full">
                        <label className="mb-2.5 block font-semibold text-ink">Confirm Password</label>
                        <input
                            className="w-full rounded-card border-2 border-border-base bg-black p-[15px] text-base text-white transition-all duration-300 ease-[ease] placeholder:text-ink-subtle focus:border-accent focus:shadow-auth-focus focus:outline-none disabled:cursor-not-allowed disabled:bg-[#f5f5f5]"
                            type={showPassword ? 'text' : 'password'}
                            name="confirmPassword"
                            placeholder="Re-enter password"
                            value={formData.confirmPassword}
                            onChange={handleChange}
                            required
                            minLength="6"
                            disabled={loading}
                        />
                    </div>

                    <button
                        type="submit"
                        className="mt-[30px] w-full cursor-pointer rounded-card border-0 bg-brand-gradient p-4 text-lg font-semibold text-white transition-all duration-300 ease-[ease] hover:-translate-y-0.5 hover:shadow-auth-hover disabled:cursor-not-allowed disabled:opacity-70"
                        disabled={loading}
                    >
                        {loading ? 'Creating Account...' : 'Create Account'}
                    </button>

                    {/* Login Redirect */}
                    <div className="mt-[30px] text-center text-ink-muted">
                        Already have an account?
                        <Link className="font-semibold text-accent-soft no-underline hover:underline" to="/"> Sign in</Link>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default Register;