import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MdVisibility, MdVisibilityOff } from 'react-icons/md';
import { login } from '../utils/roleAuth';
import '../index.css';
import bgImage from '../assets/bg.png';

const Login = () => {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        try {
            const response = await fetch('/api/auth/login', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ username, password }),
            });

            const data = await response.json();

            if (data.success) {
                login(data.token, data.user, data.userType);
                // Store user ID for dashboard
                if (data.userId) {
                    localStorage.setItem('userId', data.userId);
                }
                if (data.userType) {
                    localStorage.setItem('userType', data.userType);
                }

                // Navigate based on user type
                if (data.userType === 'admin') {
                    navigate('/admin/dashboard');
                } else {
                    navigate('/doctor/dashboard');
                }
            } else {
                setError(data.message || 'Login failed');
            }
        } catch (err) {
            setError('An error occurred during login.');
            console.error(err);
        }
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
            {/* Dark overlay for better text contrast */}
            <div style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                background: 'rgba(5, 5, 6, 0.4)',
                zIndex: 1,
                pointerEvents: 'none'
            }} />

            {/* Branding */}
            <div style={{
                textAlign: 'center',
                marginBottom: '2rem',
                zIndex: 10,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center'
            }}>
                <h1 style={{
                    fontSize: '5rem',
                    fontWeight: '700',
                    lineHeight: 1,
                    marginBottom: '0.5rem',
                    letterSpacing: '-2px',
                    color: '#FFFFFF',
                    fontFamily: "'Bricolage Grotesque', sans-serif"
                }}>
                    SleepAlfa
                </h1>
                <div style={{
                    display: 'flex',
                    justifyContent: 'center',
                    gap: '1rem',
                    fontSize: '1rem',
                    fontWeight: '400',
                    color: '#F0F0F0',
                    opacity: 0.9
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
                <h3 style={{
                    textAlign: 'center',
                    marginBottom: '1.5rem',
                    fontSize: '1.5rem',
                    fontWeight: 600,
                    color: '#F0F0F0',
                    fontFamily: "'Bricolage Grotesque', sans-serif"
                }}>
                    Sign In
                </h3>

                {error && (
                    <div style={{
                        background: 'rgba(220, 38, 38, 0.15)',
                        border: '1px solid rgba(220, 38, 38, 0.4)',
                        color: '#fca5a5',
                        padding: '0.75rem',
                        borderRadius: '8px',
                        marginBottom: '1.5rem',
                        fontSize: '0.875rem',
                        textAlign: 'center'
                    }}>
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                    <div>
                        <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '500', color: '#8A8F98', marginBottom: '0.5rem' }}>
                            Username
                        </label>
                        <input
                            type="text"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            required
                            style={{
                                width: '100%',
                                padding: '0.75rem 1rem',
                                borderRadius: '8px',
                                border: '1px solid rgba(255,255,255,0.08)',
                                background: 'rgba(255,255,255,0.04)',
                                color: '#EDEDEF',
                                fontSize: '1rem',
                                outline: 'none',
                                transition: 'all 0.2s',
                            }}
                            onFocus={(e) => {
                                e.target.style.background = 'rgba(0,230,255,0.1)';
                                e.target.style.borderColor = 'rgba(0, 230, 255, 0.9)';
                            }}
                            onBlur={(e) => {
                                e.target.style.background = 'rgba(255,255,255,0.04)';
                                e.target.style.borderColor = 'rgba(255,255,255,0.08)';
                            }}
                        />
                    </div>
                    <div>
                        <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '500', color: '#8A8F98', marginBottom: '0.5rem' }}>
                            Password
                        </label>
                        <div style={{ position: 'relative' }}>
                            <input
                                type={showPassword ? 'text' : 'password'}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                                style={{
                                    width: '100%',
                                    padding: '0.75rem 1rem',
                                    borderRadius: '8px',
                                    border: '1px solid rgba(255,255,255,0.08)',
                                    background: 'rgba(255,255,255,0.04)',
                                    color: '#EDEDEF',
                                    fontSize: '1rem',
                                    outline: 'none',
                                    transition: 'all 0.2s',
                                    paddingRight: '2.5rem'
                                }}
                                onFocus={(e) => {
                                    e.target.style.background = 'rgba(0,230,255,0.1)';
                                    e.target.style.borderColor = 'rgba(0, 230, 255, 0.9)';
                                }}
                                onBlur={(e) => {
                                    e.target.style.background = 'rgba(255,255,255,0.04)';
                                    e.target.style.borderColor = 'rgba(255,255,255,0.08)';
                                }}
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                style={{
                                    position: 'absolute',
                                    right: '0.75rem',
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                    background: 'none',
                                    border: 'none',
                                    cursor: 'pointer',
                                    color: '#8A8F98',
                                    display: 'flex',
                                    alignItems: 'center',
                                    transition: 'color 0.2s'
                                }}
                                onMouseEnter={(e) => e.target.style.color = 'rgba(0, 230, 255, 0.9)'}
                                onMouseLeave={(e) => e.target.style.color = '#8A8F98'}
                            >
                                {showPassword ? <MdVisibilityOff size={20} /> : <MdVisibility size={20} />}
                            </button>
                        </div>
                    </div>
                    <button
                        type="submit"
                        style={{
                            padding: '0.875rem',
                            background: 'rgba(0, 200, 220, 0.85)',
                            color: 'white',
                            border: 'none',
                            borderRadius: '8px',
                            fontWeight: '700',
                            fontSize: '1rem',
                            cursor: 'pointer',
                            marginTop: '0.5rem',
                            transition: 'all 0.2s',
                            fontFamily: "'Inter', system-ui, sans-serif",
                            boxShadow: '0 0 0 1px rgba(0, 230, 255, 0.5), 0 4px 12px rgba(0, 230, 255, 0.3)'
                        }}
                        onMouseOver={(e) => {
                            e.target.style.background = 'rgba(0, 220, 240, 0.9)';
                            e.target.style.transform = 'translateY(-1px)';
                        }}
                        onMouseOut={(e) => {
                            e.target.style.background = 'rgba(0, 200, 220, 0.85)';
                            e.target.style.transform = 'translateY(0)';
                        }}
                    >
                        Sign In
                    </button>

                    <p style={{ textAlign: 'center', fontSize: '0.875rem', color: '#8A8F98', marginTop: '1rem' }}>
                        New doctor?{' '}
                        <span
                            onClick={() => navigate('/register')}
                            style={{
                                color: 'rgba(0, 230, 255, 0.9)',
                                cursor: 'pointer',
                                textDecoration: 'underline',
                                fontWeight: '600',
                                transition: 'color 0.2s'
                            }}
                            onMouseEnter={(e) => e.target.style.color = '#EDEDEF'}
                            onMouseLeave={(e) => e.target.style.color = 'rgba(0, 230, 255, 0.9)'}
                        >
                            Sign Up
                        </span>
                    </p>
                </form>
            </div>
        </div>
    );
};

export default Login;
