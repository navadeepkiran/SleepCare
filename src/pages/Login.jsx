import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MdVisibility, MdVisibilityOff } from 'react-icons/md';
import { login } from '../utils/roleAuth';
import '../index.css';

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
            const response = await fetch('http://localhost:3001/api/auth/login', {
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
            background: '#020617',
            backgroundImage: `
                radial-gradient(at 0% 0%, hsla(253,16%,7%,1) 0, transparent 50%), 
                radial-gradient(at 50% 0%, hsla(225,39%,30%,1) 0, transparent 50%), 
                radial-gradient(at 100% 0%, hsla(339,49%,30%,1) 0, transparent 50%), 
                radial-gradient(circle at 60% 50%, rgba(45, 212, 191, 0.15) 0%, rgba(15, 23, 42, 0) 60%),
                radial-gradient(ellipse at 50% 50%, rgba(56, 189, 248, 0.15) 0%, rgba(2, 6, 23, 1) 100%)
            `, // Complex dark blue/cyan gradient
            color: '#fff',
            fontFamily: "'Bricolage Grotesque', sans-serif",
            position: 'relative',
            overflow: 'hidden'
        }}>
            {/* Wave effect overlay (simulated with CSS) */}
            <div style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                background: 'linear-gradient(45deg, transparent 40%, rgba(6, 182, 212, 0.1) 45%, rgba(56, 189, 248, 0.1) 55%, transparent 60%)',
                filter: 'blur(40px)',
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
                    fontSize: '7rem',
                    fontWeight: '800',
                    lineHeight: 1,
                    marginBottom: '0.2rem',
                    letterSpacing: '-3px',
                    textShadow: '0 10px 30px rgba(0,0,0,0.5)'
                }}>
                    SleepAlfa
                </h1>
                <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    width: '100%',
                    padding: '0 10px', // Minor adjustment
                    fontSize: '1.5rem',
                    fontWeight: '300',
                    opacity: 0.9,
                    textShadow: '0 2px 4px rgba(0,0,0,0.5)'
                }}>
                    <span>Sleep.</span>
                    <span>Heal.</span>
                    <span>Thrive.</span>
                </div>
            </div>

            {/* Login Form Container */}
            <div style={{
                background: 'rgba(15, 23, 42, 0.6)',
                backdropFilter: 'blur(20px)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                padding: '2.5rem',
                borderRadius: '24px',
                width: '400px',
                boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
                zIndex: 20,
                animation: 'fadeInUp 0.8s ease-out'
            }}>
                <h3 style={{
                    textAlign: 'center',
                    marginBottom: '1.5rem',
                    fontSize: '1.75rem',
                    fontWeight: 600,
                    color: '#fff'
                }}>
                    Welcome Back
                </h3>

                {error && (
                    <div style={{
                        background: 'rgba(239, 68, 68, 0.2)',
                        border: '1px solid rgba(239, 68, 68, 0.5)',
                        color: '#fecaca',
                        padding: '0.75rem',
                        borderRadius: '12px',
                        marginBottom: '1.5rem',
                        fontSize: '0.875rem',
                        textAlign: 'center'
                    }}>
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                    <div>
                        <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '500', color: 'rgba(255, 255, 255, 0.8)', marginBottom: '0.5rem' }}>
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
                                borderRadius: '12px',
                                border: '1px solid rgba(255, 255, 255, 0.2)',
                                background: 'rgba(0, 0, 0, 0.2)',
                                color: '#fff',
                                fontSize: '1rem',
                                outline: 'none',
                                transition: 'all 0.2s',
                            }}
                            onFocus={(e) => e.target.style.background = 'rgba(0, 0, 0, 0.4)'}
                            onBlur={(e) => e.target.style.background = 'rgba(0, 0, 0, 0.2)'}
                        />
                    </div>
                    <div>
                        <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '500', color: 'rgba(255, 255, 255, 0.8)', marginBottom: '0.5rem' }}>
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
                                    borderRadius: '12px',
                                    border: '1px solid rgba(255, 255, 255, 0.2)',
                                    background: 'rgba(0, 0, 0, 0.2)',
                                    color: '#fff',
                                    fontSize: '1rem',
                                    outline: 'none',
                                    transition: 'all 0.2s',
                                    paddingRight: '2.5rem'
                                }}
                                onFocus={(e) => e.target.style.background = 'rgba(0, 0, 0, 0.4)'}
                                onBlur={(e) => e.target.style.background = 'rgba(0, 0, 0, 0.2)'}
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
                                    color: 'rgba(255, 255, 255, 0.6)',
                                    display: 'flex',
                                    alignItems: 'center'
                                }}
                            >
                                {showPassword ? <MdVisibilityOff size={20} /> : <MdVisibility size={20} />}
                            </button>
                        </div>
                    </div>
                    <button
                        type="submit"
                        style={{
                            padding: '0.875rem',
                            background: '#fff',
                            color: '#0f766e',
                            border: 'none',
                            borderRadius: '12px',
                            fontWeight: '700',
                            fontSize: '1rem',
                            cursor: 'pointer',
                            marginTop: '0.5rem',
                            transition: 'transform 0.2s',
                            fontFamily: "'Bricolage Grotesque', sans-serif",
                        }}
                        onMouseOver={(e) => e.target.style.transform = 'scale(1.02)'}
                        onMouseOut={(e) => e.target.style.transform = 'scale(1)'}
                    >
                        Sign In
                    </button>

                    <p style={{ textAlign: 'center', fontSize: '0.875rem', color: 'rgba(255, 255, 255, 0.7)', marginTop: '1rem' }}>
                        New doctor?{' '}
                        <span
                            onClick={() => navigate('/register')}
                            style={{
                                color: '#10b981',
                                cursor: 'pointer',
                                textDecoration: 'underline',
                                fontWeight: '600'
                            }}
                        >
                            Register here
                        </span>
                    </p>
                </form>
            </div>
        </div>
    );
};

export default Login;
