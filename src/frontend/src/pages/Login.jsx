import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { MdVisibility, MdVisibilityOff, MdArrowBack } from 'react-icons/md';
import { login } from '../utils/roleAuth';
import '../index.css';
import bgImage from '../assets/bg.png';

const API_BASE = import.meta.env.VITE_API_URL || '';

const Login = () => {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [step, setStep] = useState('username'); // 'username' | 'password'
    const [checking, setChecking] = useState(false);
    const [verifiedUser, setVerifiedUser] = useState('');
    const navigate = useNavigate();
    const passwordRef = useRef(null);

    // Auto-focus password input when step changes
    useEffect(() => {
        if (step === 'password' && passwordRef.current) {
            setTimeout(() => passwordRef.current.focus(), 350);
        }
    }, [step]);

    const handleCheckUsername = async (e) => {
        e.preventDefault();
        if (!username.trim()) {
            setError('Please enter your username');
            return;
        }
        setError('');
        setChecking(true);
        try {
            const response = await fetch(`${API_BASE}/api/auth/check-username`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username: username.trim() }),
            });

            // Avoid mislabeling transient backend failures as "username not found".
            if (!response.ok) {
                let message = 'Unable to verify username right now. Please try again.';
                try {
                    const errorData = await response.json();
                    if (errorData?.message) {
                        message = errorData.message;
                    }
                } catch {
                    // Keep fallback message when response body is not JSON.
                }
                setError(message);
                return;
            }

            const data = await response.json();
            if (data.success && data.exists) {
                if (data.pending) {
                    setError('Your account is pending admin approval.');
                } else {
                    setVerifiedUser(username.trim());
                    setStep('password');
                }
            } else if (data.success && !data.exists) {
                setError('Username not found. Please check or sign up.');
            } else {
                setError(data.message || 'Unable to verify username right now. Please try again.');
            }
        } catch {
            setError('Something went wrong. Please try again.');
        } finally {
            setChecking(false);
        }
    };

    const handleLogin = async (e) => {
        e.preventDefault();
        if (!password) {
            setError('Please enter your password');
            return;
        }
        setError('');
        setChecking(true);
        try {
            const response = await fetch(`${API_BASE}/api/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username: verifiedUser, password }),
            });
            const data = await response.json();
            if (data.success) {
                login(data.token, data.user, data.userType);
                if (data.userId) localStorage.setItem('userId', data.userId);
                if (data.userType) localStorage.setItem('userType', data.userType);
                if (data.status) localStorage.setItem('doctorStatus', data.status);
                if (data.userType === 'admin') {
                    navigate('/admin/dashboard');
                } else if (data.status === 'pending_final_approval') {
                    // Lead doctors awaiting final review directly to dashboard
                    navigate('/doctor/dashboard');
                } else if (data.requiresProfileCompletion) {
                    navigate('/profile-completion');
                } else {
                    navigate('/doctor/dashboard');
                }
            } else {
                setError(data.message || 'Invalid password');
            }
        } catch {
            setError('An error occurred during login.');
        } finally {
            setChecking(false);
        }
    };

    const handleBack = () => {
        setStep('username');
        setPassword('');
        setError('');
    };

    const inputStyle = {
        width: '100%',
        padding: '0.75rem 1rem',
        borderRadius: '8px',
        border: '1px solid rgba(255,255,255,0.08)',
        background: 'rgba(255,255,255,0.04)',
        color: '#EDEDEF',
        fontSize: '1rem',
        outline: 'none',
        transition: 'all 0.2s',
        boxSizing: 'border-box',
        fontFamily: "'Inter', system-ui, sans-serif",
    };

    return (
        <div style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
            height: '100vh',
            width: '100vw',
            background: `url(${bgImage}) center/cover no-repeat fixed`,
            backgroundColor: '#050506',
            color: '#F0F0F0',
            fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
            position: 'relative',
            overflow: 'hidden'
        }}>
            <style>{`
                @keyframes slideIn { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
            `}</style>

            {/* Dark overlay */}
            <div style={{
                position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
                background: 'rgba(5, 5, 6, 0.4)', zIndex: 1, pointerEvents: 'none'
            }} />

            {/* Branding */}
            <div style={{
                textAlign: 'center', marginBottom: '2rem', zIndex: 10,
                display: 'flex', flexDirection: 'column', alignItems: 'center'
            }}>
                <h1 style={{
                    fontSize: '5rem', fontWeight: '700', lineHeight: 1,
                    marginBottom: '0.5rem', letterSpacing: '-2px', color: '#FFFFFF',
                    fontFamily: "'Bricolage Grotesque', sans-serif"
                }}>
                    SleepAlfa
                </h1>
                <div style={{
                    display: 'flex', justifyContent: 'center', gap: '1rem',
                    fontSize: '1rem', fontWeight: '400', color: '#F0F0F0', opacity: 0.9
                }}>
                    <span>Sleep.</span>
                    <span>Heal.</span>
                    <span>Thrive.</span>
                </div>
            </div>

            {/* Login Form Container */}
            <div style={{
                background: 'rgba(8, 8, 10, 0.72)',
                backdropFilter: 'blur(32px) saturate(160%)',
                WebkitBackdropFilter: 'blur(32px) saturate(160%)',
                border: '1px solid rgba(255, 255, 255, 0.10)',
                padding: '2.5rem',
                borderRadius: '20px',
                width: '400px',
                boxShadow: '0 8px 48px rgba(0,0,0,0.60), inset 0 1px 0 rgba(255,255,255,0.07)',
                zIndex: 20,
            }}>
                <button
                    type="button"
                    onClick={() => navigate('/')}
                    style={{
                        background: 'none', border: 'none', color: '#8A8F98', fontSize: '0.9rem',
                        cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem',
                        padding: '0.5rem 0', marginBottom: '1rem', transition: 'color 0.2s'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.color = 'rgba(0, 230, 255, 0.9)'}
                    onMouseLeave={(e) => e.currentTarget.style.color = '#8A8F98'}
                >
                    <MdArrowBack /> Back to Home
                </button>

                {/* Title row */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '1.5rem' }}>
                    {step === 'password' && (
                        <button
                            type="button"
                            onClick={handleBack}
                            style={{
                                width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center',
                                background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)',
                                borderRadius: '8px', cursor: 'pointer', color: '#8A8F98', transition: 'all 0.2s',
                                flexShrink: 0,
                            }}
                            onMouseOver={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.10)'; e.currentTarget.style.color = '#EDEDEF'; }}
                            onMouseOut={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.05)'; e.currentTarget.style.color = '#8A8F98'; }}
                        >
                            <MdArrowBack size={18} />
                        </button>
                    )}
                    <div style={{ flex: 1, textAlign: step === 'username' ? 'center' : 'left' }}>
                        <h3 style={{
                            margin: 0, fontSize: '1.5rem', fontWeight: 600, color: '#F0F0F0',
                            fontFamily: "'Bricolage Grotesque', sans-serif"
                        }}>
                            {step === 'username' ? 'Sign In' : 'Enter Password'}
                        </h3>
                        {step === 'password' && (
                            <p style={{ margin: '4px 0 0', fontSize: '0.82rem', color: '#8A8F98' }}>
                                Signing in as <span style={{ color: 'rgba(0, 230, 255, 0.9)', fontWeight: 600 }}>{verifiedUser}</span>
                            </p>
                        )}
                    </div>
                </div>

                {/* Error message */}
                {error && (
                    <div style={{
                        background: 'rgba(220, 38, 38, 0.15)',
                        border: '1px solid rgba(220, 38, 38, 0.4)',
                        color: '#fca5a5',
                        padding: '0.75rem',
                        borderRadius: '8px',
                        marginBottom: '1.25rem',
                        fontSize: '0.875rem',
                        textAlign: 'center',
                        animation: 'slideIn 0.25s ease-out',
                    }}>
                        {error}
                    </div>
                )}

                {/* ── Step 1: Username ── */}
                {step === 'username' && (
                    <form onSubmit={handleCheckUsername} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                        <div>
                            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '500', color: '#8A8F98', marginBottom: '0.5rem' }}>
                                Username
                            </label>
                            <input
                                type="text"
                                value={username}
                                onChange={(e) => { setUsername(e.target.value); setError(''); }}
                                autoFocus
                                required
                                style={inputStyle}
                                onFocus={(e) => { e.target.style.background = 'rgba(0,230,255,0.1)'; e.target.style.borderColor = 'rgba(0, 230, 255, 0.9)'; }}
                                onBlur={(e) => { e.target.style.background = 'rgba(255,255,255,0.04)'; e.target.style.borderColor = 'rgba(255,255,255,0.08)'; }}
                            />
                        </div>
                        <button
                            type="submit"
                            disabled={checking}
                            style={{
                                padding: '0.875rem',
                                background: checking ? 'rgba(0, 200, 220, 0.5)' : 'rgba(0, 200, 220, 0.85)',
                                color: 'white', border: 'none', borderRadius: '8px',
                                fontWeight: '700', fontSize: '1rem',
                                cursor: checking ? 'wait' : 'pointer',
                                marginTop: '0.5rem', transition: 'all 0.2s',
                                fontFamily: "'Inter', system-ui, sans-serif",
                                boxShadow: '0 0 0 1px rgba(0, 230, 255, 0.5), 0 4px 12px rgba(0, 230, 255, 0.3)',
                            }}
                            onMouseOver={(e) => { if (!checking) { e.target.style.background = 'rgba(0, 220, 240, 0.9)'; e.target.style.transform = 'translateY(-1px)'; } }}
                            onMouseOut={(e) => { e.target.style.background = checking ? 'rgba(0, 200, 220, 0.5)' : 'rgba(0, 200, 220, 0.85)'; e.target.style.transform = 'translateY(0)'; }}
                        >
                            {checking ? 'Verifying…' : 'Continue'}
                        </button>

                        <p style={{ textAlign: 'center', fontSize: '0.875rem', color: '#8A8F98', marginTop: '1rem' }}>
                            New doctor?{' '}
                            <span
                                onClick={() => navigate('/register')}
                                style={{ color: 'rgba(0, 230, 255, 0.9)', cursor: 'pointer', textDecoration: 'underline', fontWeight: '600', transition: 'color 0.2s' }}
                                onMouseEnter={(e) => e.target.style.color = '#EDEDEF'}
                                onMouseLeave={(e) => e.target.style.color = 'rgba(0, 230, 255, 0.9)'}
                            >
                                Sign Up
                            </span>
                        </p>
                    </form>
                )}

                {/* ── Step 2: Password ── */}
                {step === 'password' && (
                    <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', animation: 'slideIn 0.35s ease-out' }}>
                        <div>
                            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '500', color: '#8A8F98', marginBottom: '0.5rem' }}>
                                Password
                            </label>
                            <div style={{ position: 'relative' }}>
                                <input
                                    ref={passwordRef}
                                    type={showPassword ? 'text' : 'password'}
                                    value={password}
                                    onChange={(e) => { setPassword(e.target.value); setError(''); }}
                                    required
                                    style={{ ...inputStyle, paddingRight: '2.5rem' }}
                                    onFocus={(e) => { e.target.style.background = 'rgba(0,230,255,0.1)'; e.target.style.borderColor = 'rgba(0, 230, 255, 0.9)'; }}
                                    onBlur={(e) => { e.target.style.background = 'rgba(255,255,255,0.04)'; e.target.style.borderColor = 'rgba(255,255,255,0.08)'; }}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    style={{
                                        position: 'absolute', right: '0.75rem', top: '50%', transform: 'translateY(-50%)',
                                        background: 'none', border: 'none', cursor: 'pointer', color: '#8A8F98',
                                        display: 'flex', alignItems: 'center', transition: 'color 0.2s',
                                    }}
                                    onMouseEnter={(e) => e.currentTarget.style.color = 'rgba(0, 230, 255, 0.9)'}
                                    onMouseLeave={(e) => e.currentTarget.style.color = '#8A8F98'}
                                >
                                    {showPassword ? <MdVisibilityOff size={20} /> : <MdVisibility size={20} />}
                                </button>
                            </div>
                        </div>
                        <button
                            type="submit"
                            disabled={checking}
                            style={{
                                padding: '0.875rem',
                                background: checking ? 'rgba(0, 200, 220, 0.5)' : 'rgba(0, 200, 220, 0.85)',
                                color: 'white', border: 'none', borderRadius: '8px',
                                fontWeight: '700', fontSize: '1rem',
                                cursor: checking ? 'wait' : 'pointer',
                                marginTop: '0.5rem', transition: 'all 0.2s',
                                fontFamily: "'Inter', system-ui, sans-serif",
                                boxShadow: '0 0 0 1px rgba(0, 230, 255, 0.5), 0 4px 12px rgba(0, 230, 255, 0.3)',
                            }}
                            onMouseOver={(e) => { if (!checking) { e.target.style.background = 'rgba(0, 220, 240, 0.9)'; e.target.style.transform = 'translateY(-1px)'; } }}
                            onMouseOut={(e) => { e.target.style.background = checking ? 'rgba(0, 200, 220, 0.5)' : 'rgba(0, 200, 220, 0.85)'; e.target.style.transform = 'translateY(0)'; }}
                        >
                            {checking ? 'Signing In…' : 'Sign In'}
                        </button>
                    </form>
                )}
            </div>
        </div>
    );
};

export default Login;
