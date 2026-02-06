import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthProvider';

const Login = () => {
    const { login, error: authError } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const from = location.state?.from?.pathname || "/";

    const [formData, setFormData] = useState({ username: '', password: '' });
    const [errors, setErrors] = useState({});
    const [isLoading, setIsLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [touched, setTouched] = useState({ username: false, password: false });
    const [loginAttempts, setLoginAttempts] = useState(0);
    const [isLocked, setIsLocked] = useState(false);
    const [lockTimer, setLockTimer] = useState(0);
    const [toast, setToast] = useState(null);

    // Lock mechanism for security
    useEffect(() => {
        if (isLocked && lockTimer > 0) {
            const timer = setTimeout(() => setLockTimer(lockTimer - 1), 1000);
            return () => clearTimeout(timer);
        } else if (isLocked && lockTimer === 0) {
            setIsLocked(false);
            setLoginAttempts(0);
        }
    }, [isLocked, lockTimer]);

    const showToast = (message, type = 'error') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 5000);
    };

    const validateField = (name, value) => {
        const newErrors = { ...errors };

        switch (name) {
            case 'username':
                if (!value.trim()) {
                    newErrors.username = 'Username is required';
                } else if (value.trim().length < 3) {
                    newErrors.username = 'Username must be at least 3 characters';
                } else if (!/^[a-zA-Z0-9_]+$/.test(value)) {
                    newErrors.username = 'Username can only contain letters, numbers, and underscores';
                } else {
                    delete newErrors.username;
                }
                break;

            case 'password':
                if (!value) {
                    newErrors.password = 'Password is required';
                } else if (value.length < 6) {
                    newErrors.password = 'Password must be at least 6 characters';
                } else {
                    delete newErrors.password;
                }
                break;

            default:
                break;
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData({ ...formData, [name]: value });
        
        // Real-time validation if field was touched
        if (touched[name]) {
            validateField(name, value);
        }
    };

    const handleBlur = (name) => {
        setTouched({ ...touched, [name]: true });
        validateField(name, formData[name]);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        // Check if locked
        if (isLocked) {
            showToast(`Too many failed attempts. Please wait ${lockTimer} seconds.`, 'error');
            return;
        }

        // Mark all fields as touched
        setTouched({ username: true, password: true });

        // Validate all fields
        const usernameValid = validateField('username', formData.username);
        const passwordValid = validateField('password', formData.password);

        if (!usernameValid || !passwordValid) {
            showToast('Please correct the errors before submitting', 'error');
            return;
        }

        setIsLoading(true);

        try {
            const success = await login(formData.username, formData.password);
            
            if (success) {
                showToast('Welcome back! Redirecting...', 'success');
                setTimeout(() => {
                    navigate(from, { replace: true });
                }, 1000);
            } else {
                // Failed login attempt
                const newAttempts = loginAttempts + 1;
                setLoginAttempts(newAttempts);

                if (newAttempts >= 5) {
                    setIsLocked(true);
                    setLockTimer(60); // Lock for 60 seconds
                    showToast('Too many failed attempts. Account locked for 60 seconds.', 'error');
                } else {
                    showToast(
                        authError || `Invalid credentials. ${5 - newAttempts} attempts remaining.`,
                        'error'
                    );
                }
            }
        } catch (err) {
            showToast('An unexpected error occurred. Please try again.', 'error');
        } finally {
            setIsLoading(false);
        }
    };

    const getPasswordStrength = (password) => {
        if (!password) return { strength: 0, label: '', color: '' };
        
        let strength = 0;
        if (password.length >= 6) strength++;
        if (password.length >= 10) strength++;
        if (/[a-z]/.test(password) && /[A-Z]/.test(password)) strength++;
        if (/[0-9]/.test(password)) strength++;
        if (/[^a-zA-Z0-9]/.test(password)) strength++;

        const levels = [
            { label: 'Weak', color: 'bg-red-500' },
            { label: 'Fair', color: 'bg-orange-500' },
            { label: 'Good', color: 'bg-yellow-500' },
            { label: 'Strong', color: 'bg-green-500' },
            { label: 'Excellent', color: 'bg-emerald-500' }
        ];

        return { strength, ...levels[Math.min(strength - 1, 4)] };
    };

    const passwordStrength = getPasswordStrength(formData.password);

    return (
        <div className="min-h-screen relative overflow-hidden bg-gradient-to-br from-[#0a0a0a] via-[#1a1410] to-[#0f0d0a]">
            {/* Animated Background Elements */}
            <div className="absolute inset-0 overflow-hidden">
                <div className="absolute -top-40 -right-40 w-80 h-80 bg-[#556B2F] rounded-full mix-blend-multiply filter blur-3xl opacity-10 animate-blob"></div>
                <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-[#3E2723] rounded-full mix-blend-multiply filter blur-3xl opacity-10 animate-blob animation-delay-2000"></div>
                <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-80 h-80 bg-amber-900 rounded-full mix-blend-multiply filter blur-3xl opacity-5 animate-blob animation-delay-4000"></div>
            </div>

            {/* Grain Texture Overlay */}
            <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzMDAiIGhlaWdodD0iMzAwIj48ZmlsdGVyIGlkPSJhIiB4PSIwIiB5PSIwIj48ZmVUdXJidWxlbmNlIGJhc2VGcmVxdWVuY3k9Ii43NSIgc3RpdGNoVGlsZXM9InN0aXRjaCIgdHlwZT0iZnJhY3RhbE5vaXNlIi8+PGZlQ29sb3JNYXRyaXggdHlwZT0ic2F0dXJhdGUiIHZhbHVlcz0iMCIvPjwvZmlsdGVyPjxwYXRoIGQ9Ik0wIDBoMzAwdjMwMEgweiIgZmlsdGVyPSJ1cmwoI2EpIiBvcGFjaXR5PSIuMDUiLz48L3N2Zz4=')] opacity-30"></div>

            {/* Toast Notification */}
            {toast && (
                <div className={`fixed top-8 right-8 z-50 px-8 py-4 rounded-2xl shadow-2xl transform transition-all duration-500 animate-slide-in ${
                    toast.type === 'success' 
                        ? 'bg-gradient-to-r from-green-600 to-emerald-600' 
                        : 'bg-gradient-to-r from-red-600 to-rose-600'
                } text-white font-medium flex items-center gap-3 backdrop-blur-lg border border-white/20`}>
                    <i className={`fas ${toast.type === 'success' ? 'fa-check-circle' : 'fa-exclamation-circle'} text-xl`}></i>
                    <span>{toast.message}</span>
                </div>
            )}

            <div className="relative min-h-screen flex items-center justify-center px-4 sm:px-6 lg:px-8">
                {/* Main Login Card */}
                <div className="max-w-md w-full">
                    {/* Glowing Border Effect */}
                    <div className="absolute inset-0 bg-gradient-to-r from-[#556B2F] via-amber-600 to-[#3E2723] rounded-3xl blur-2xl opacity-20 group-hover:opacity-30 transition-opacity duration-500"></div>
                    
                    <div className="relative bg-gradient-to-br from-[#1a1410]/95 to-[#0f0d0a]/95 backdrop-blur-2xl rounded-3xl shadow-[0_0_50px_rgba(0,0,0,0.5)] border border-white/10 overflow-hidden">
                        {/* Luxury Top Border */}
                        <div className="h-1 bg-gradient-to-r from-transparent via-[#556B2F] to-transparent"></div>
                        
                        {/* Header Section */}
                        <div className="text-center pt-12 pb-8 px-10">
                            {/* Logo */}
<div className="relative inline-block mb-8">
    {/* Glowing background effect */}
    <div className="absolute inset-0 bg-gradient-to-r from-[#556B2F] to-amber-600 rounded-full blur-xl opacity-30 animate-pulse"></div>
    
    {/* White circle container for the logo */}
    <div className="relative bg-white p-8 rounded-full border border-amber-200 shadow-2xl">
        <img 
            src="/logo.png"
            alt="Patria Coffee" 
            className="w-32 h-32 object-contain"
        />
    </div>
</div>

                            <h1 className="text-4xl font-black bg-gradient-to-r from-amber-200 via-amber-100 to-amber-200 bg-clip-text text-transparent mb-3 tracking-tight">
                                PATRIA COFFEE
                            </h1>
                            <p className="text-sm text-gray-400 uppercase tracking-[0.3em] font-light">
                                Vintage Caffein
                            </p>
                            <div className="mt-6 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent"></div>
                        </div>

                        {/* Form Section */}
                        <form onSubmit={handleSubmit} className="px-10 pb-10 space-y-6">
                            {/* Username Field */}
                            <div className="space-y-2">
                                <label htmlFor="username" className="block text-sm font-bold text-amber-100 uppercase tracking-wider">
                                    Username
                                </label>
                                <div className="relative group">
                                    <div className="absolute inset-0 bg-gradient-to-r from-[#556B2F]/20 to-amber-600/20 rounded-2xl blur group-focus-within:blur-md transition-all duration-300"></div>
                                    <div className="relative flex items-center">
                                        <i className="fas fa-user absolute left-5 text-gray-400 group-focus-within:text-[#556B2F] transition-colors duration-300"></i>
                                        <input
                                            id="username"
                                            name="username"
                                            type="text"
                                            autoComplete="username"
                                            className={`w-full pl-14 pr-5 py-4 bg-white/5 backdrop-blur-sm border-2 ${
                                                errors.username && touched.username
                                                    ? 'border-red-500/50 focus:border-red-500'
                                                    : 'border-white/10 focus:border-[#556B2F]'
                                            } rounded-2xl text-white placeholder-gray-500 outline-none transition-all duration-300 font-medium`}
                                            placeholder="Enter your username"
                                            value={formData.username}
                                            onChange={handleChange}
                                            onBlur={() => handleBlur('username')}
                                        />
                                        {formData.username && !errors.username && (
                                            <i className="fas fa-check-circle absolute right-5 text-green-500"></i>
                                        )}
                                    </div>
                                </div>
                                {errors.username && touched.username && (
                                    <div className="flex items-center gap-2 text-red-400 text-sm mt-2 animate-shake">
                                        <i className="fas fa-exclamation-circle"></i>
                                        <span>{errors.username}</span>
                                    </div>
                                )}
                            </div>

                            {/* Password Field */}
                            <div className="space-y-2">
                                <label htmlFor="password" className="block text-sm font-bold text-amber-100 uppercase tracking-wider">
                                    Password
                                </label>
                                <div className="relative group">
                                    <div className="absolute inset-0 bg-gradient-to-r from-[#556B2F]/20 to-amber-600/20 rounded-2xl blur group-focus-within:blur-md transition-all duration-300"></div>
                                    <div className="relative flex items-center">
                                        <i className="fas fa-lock absolute left-5 text-gray-400 group-focus-within:text-[#556B2F] transition-colors duration-300"></i>
                                        <input
                                            id="password"
                                            name="password"
                                            type={showPassword ? 'text' : 'password'}
                                            autoComplete="current-password"
                                            className={`w-full pl-14 pr-14 py-4 bg-white/5 backdrop-blur-sm border-2 ${
                                                errors.password && touched.password
                                                    ? 'border-red-500/50 focus:border-red-500'
                                                    : 'border-white/10 focus:border-[#556B2F]'
                                            } rounded-2xl text-white placeholder-gray-500 outline-none transition-all duration-300 font-medium`}
                                            placeholder="Enter your password"
                                            value={formData.password}
                                            onChange={handleChange}
                                            onBlur={() => handleBlur('password')}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword(!showPassword)}
                                            className="absolute right-5 text-gray-400 hover:text-[#556B2F] transition-colors duration-300"
                                        >
                                            <i className={`fas ${showPassword ? 'fa-eye-slash' : 'fa-eye'}`}></i>
                                        </button>
                                    </div>
                                </div>
                                {errors.password && touched.password && (
                                    <div className="flex items-center gap-2 text-red-400 text-sm mt-2 animate-shake">
                                        <i className="fas fa-exclamation-circle"></i>
                                        <span>{errors.password}</span>
                                    </div>
                                )}

                                {/* Password Strength Indicator */}
                                {formData.password && !errors.password && (
                                    <div className="mt-3 space-y-2">
                                        <div className="flex gap-1">
                                            {[1, 2, 3, 4, 5].map((level) => (
                                                <div
                                                    key={level}
                                                    className={`h-1 flex-1 rounded-full transition-all duration-300 ${
                                                        level <= passwordStrength.strength
                                                            ? passwordStrength.color
                                                            : 'bg-white/10'
                                                    }`}
                                                ></div>
                                            ))}
                                        </div>
                                        {passwordStrength.label && (
                                            <p className="text-xs text-gray-400">
                                                Password strength: <span className={`font-bold ${passwordStrength.color.replace('bg-', 'text-')}`}>
                                                    {passwordStrength.label}
                                                </span>
                                            </p>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* Security Info */}
                            {loginAttempts > 0 && !isLocked && (
                                <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-xl p-3 flex items-center gap-3">
                                    <i className="fas fa-shield-alt text-yellow-500"></i>
                                    <p className="text-xs text-yellow-200">
                                        {5 - loginAttempts} login attempts remaining before temporary lock
                                    </p>
                                </div>
                            )}

                            {isLocked && (
                                <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3 flex items-center gap-3">
                                    <i className="fas fa-lock text-red-500"></i>
                                    <p className="text-xs text-red-200">
                                        Account locked. Please wait {lockTimer} seconds before trying again.
                                    </p>
                                </div>
                            )}

                            {/* Submit Button */}
                            <button
                                type="submit"
                                disabled={isLoading || isLocked || Object.keys(errors).length > 0}
                                className="relative group w-full mt-8 overflow-hidden"
                            >
                                {/* Animated Background */}
                                <div className="absolute inset-0 bg-gradient-to-r from-[#556B2F] via-amber-600 to-[#3E2723] transition-all duration-500 group-hover:scale-110"></div>
                                
                                {/* Shine Effect */}
                                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000"></div>
                                
                                <div className="relative flex items-center justify-center py-4 px-6 text-white font-black text-base uppercase tracking-wider">
                                    {isLoading ? (
                                        <>
                                            <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                            </svg>
                                            Authenticating...
                                        </>
                                    ) : isLocked ? (
                                        <>
                                            <i className="fas fa-lock mr-3"></i>
                                            Locked ({lockTimer}s)
                                        </>
                                    ) : (
                                        <>
                                            <i className="fas fa-sign-in-alt mr-3"></i>
                                            Sign In
                                        </>
                                    )}
                                </div>
                            </button>

                            {/* Security Badge */}
                            <div className="mt-6 flex items-center justify-center gap-2 text-gray-500 text-xs">
                                <i className="fas fa-shield-alt"></i>
                                <span>Secured with enterprise-grade encryption</span>
                            </div>
                        </form>

                        {/* Luxury Bottom Border */}
                        <div className="h-1 bg-gradient-to-r from-transparent via-amber-600 to-transparent"></div>
                    </div>

                    {/* Footer Text */}
                    <p className="text-center mt-8 text-gray-500 text-xs">
                        © 2026 Patria Coffee Beans. All rights reserved.
                    </p>
                </div>
            </div>

            <style>{`
                @keyframes blob {
                    0%, 100% { transform: translate(0, 0) scale(1); }
                    25% { transform: translate(20px, -20px) scale(1.1); }
                    50% { transform: translate(-20px, 20px) scale(0.9); }
                    75% { transform: translate(20px, 20px) scale(1.05); }
                }
                
                .animate-blob {
                    animation: blob 7s infinite;
                }
                
                .animation-delay-2000 {
                    animation-delay: 2s;
                }
                
                .animation-delay-4000 {
                    animation-delay: 4s;
                }

                @keyframes slide-in {
                    from {
                        transform: translateX(100%);
                        opacity: 0;
                    }
                    to {
                        transform: translateX(0);
                        opacity: 1;
                    }
                }
                
                .animate-slide-in {
                    animation: slide-in 0.5s ease-out;
                }

                @keyframes shake {
                    0%, 100% { transform: translateX(0); }
                    25% { transform: translateX(-5px); }
                    75% { transform: translateX(5px); }
                }
                
                .animate-shake {
                    animation: shake 0.3s ease-in-out;
                }
            `}</style>
        </div>
    );
};

export default Login;