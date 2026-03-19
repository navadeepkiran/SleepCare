import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MdVisibility, MdVisibilityOff, MdArrowBack } from 'react-icons/md';
import '../index.css';
import bgImage from '../assets/bg.png';

const API_BASE = import.meta.env.VITE_API_URL || '';

const Register = () => {
    const [formData, setFormData] = useState({
        firstName: '',
        middleName: '',
        lastName: '',
        phoneNumber: '',
        email: '',
        age: '',
        gender: 'Male',
        clinicName: '',
        hospitalLocation: '',
        username: '',
        password: '',
        confirmPassword: ''
    });
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(false);
    // GDPR Art. 7 – explicit consent before storing personal data
    const [privacyConsent, setPrivacyConsent] = useState(false);
    const navigate = useNavigate();

    const handleChange = (e) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        // Collect all validation errors
        const errors = [];

        // Comprehensive Validation - collect all errors
        if (!formData.firstName.trim()) {
            errors.push('First name is required');
        }

        if (!formData.lastName.trim()) {
            errors.push('Last name is required');
        }

        if (!formData.email.trim()) {
            errors.push('Email is required');
        } else {
            // Email validation
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(formData.email)) {
                errors.push('Please enter a valid email address');
            }
        }

        if (!formData.phoneNumber.trim()) {
            errors.push('Phone number is required');
        } else {
            // Phone validation (basic Indian format)
            const phoneRegex = /^[\+]?[(]?[0-9]{3}[)]?[-\s\.]?[0-9]{3}[-\s\.]?[0-9]{4,6}$/;
            if (!phoneRegex.test(formData.phoneNumber)) {
                errors.push('Please enter a valid phone number (e.g., +91XXXXXXXXXX)');
            }
        }

        if (!formData.age || parseInt(formData.age) < 18) {
            errors.push('You must be at least 18 years old to register');
        }

        if (!formData.clinicName.trim()) {
            errors.push('Clinic name is required');
        }

        if (!formData.hospitalLocation.trim()) {
            errors.push('Hospital location is required');
        }

        if (!formData.username.trim()) {
            errors.push('Username is required');
        } else if (formData.username.length < 3) {
            errors.push('Username must be at least 3 characters long');
        } else if (!/^[a-zA-Z0-9_-]+$/.test(formData.username)) {
            errors.push('Username can only contain letters, numbers, hyphens, and underscores');
        }

        if (!formData.password) {
            errors.push('Password is required');
        } else {
            if (formData.password.length < 6) {
                errors.push('Password must be at least 6 characters long');
            }
            if (formData.password.length > 128) {
                errors.push('Password is too long (max 128 characters)');
            }
        }

        if (!formData.confirmPassword) {
            errors.push('Please confirm your password');
        } else if (formData.password !== formData.confirmPassword) {
            errors.push('Passwords do not match. Please check and try again');
        }

        // If there are validation errors, display all of them and return
        if (errors.length > 0) {
            setError(errors);
            return;
        }

        // GDPR Art. 7 – consent must be verified before processing personal data
        if (!privacyConsent) {
            setError('You must accept the Privacy Policy and consent to data processing before registering.');
            return;
        }

        try {
            const response = await fetch(`${API_BASE}/api/doctors/register`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    firstName: formData.firstName,
                    middleName: formData.middleName,
                    lastName: formData.lastName,
                    phoneNumber: formData.phoneNumber,
                    email: formData.email,
                    age: parseInt(formData.age),
                    gender: formData.gender,
                    clinicName: formData.clinicName,
                    hospitalLocation: formData.hospitalLocation,
                    username: formData.username,
                    password: formData.password
                }),
            });

            const data = await response.json();

            if (response.ok) {
                setSuccess(true);
                setTimeout(() => {
                    navigate('/login');
                }, 5000);
            } else {
                // Parse specific backend errors
                const errMsg = data.error || '';
                if (errMsg === 'email already registered') {
                    setError('❌ This email is already registered. Please use a different email or try logging in');
                } else if (errMsg === 'username already taken') {
                    setError('❌ This username is already taken. Please choose a different username');
                } else if (errMsg === 'phone number already registered') {
                    setError('❌ This phone number is already registered');
                } else {
                    setError(`❌ ${errMsg || 'Registration failed. Please try again'}`);
                }
            }
        } catch (err) {
            setError('❌ Connection error: Unable to reach the server. Please check your internet connection and try again');
            console.error(err);
        }
    };

    if (success) {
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
                    background: 'rgba(13, 17, 23, 0.3)',
                    zIndex: 1,
                    pointerEvents: 'none'
                }} />
                <div style={{
                    background: 'rgba(10, 10, 12, 0.88)',
                    backdropFilter: 'blur(10px)',
                    border: '1px solid rgba(255, 255, 255, 0.08)',
                    padding: '3rem',
                    borderRadius: '16px',
                    maxWidth: '500px',
                    textAlign: 'center',
                    boxShadow: '0 4px 20px rgba(0, 0, 0, 0.2)',
                    zIndex: 10
                }}>
                    <div style={{ fontSize: '64px', marginBottom: '20px' }}>✅</div>
                    <h2 style={{ marginBottom: '1rem', color: 'rgba(0, 230, 255, 0.9)', fontFamily: "'Bricolage Grotesque', sans-serif", fontSize: '1.5rem', fontWeight: 600 }}>Registration Successful!</h2>
                    <p style={{ marginBottom: '1.5rem', color: '#F0F0F0' }}>
                        Your account has been created and is pending admin approval.
                    </p>
                    <p style={{ fontSize: '14px', color: '#8A8F98', marginBottom: '1.5rem' }}>
                        You will not be able to login until an administrator approves your account.
                        Please contact the administrator to approve your registration.
                    </p>
                    <p style={{ fontSize: '14px', color: '#8A8F98' }}>
                        Redirecting to login page...
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
            minHeight: '100vh',
            width: '100vw',
            background: `url(${bgImage}) center/cover no-repeat fixed`,
            backgroundColor: '#050506',
            color: '#F0F0F0',
            fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
            padding: '2rem 1rem',
            overflowY: 'auto',
            position: 'relative'
        }}>
            {/* Dark overlay for better text contrast */}
            <div style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                background: 'rgba(13, 17, 23, 0.3)',
                zIndex: 1,
                pointerEvents: 'none'
            }} />
            <div style={{
                background: 'rgba(8, 8, 10, 0.72)',
                backdropFilter: 'blur(32px) saturate(160%)',
                WebkitBackdropFilter: 'blur(32px) saturate(160%)',
                border: '1px solid rgba(255, 255, 255, 0.10)',
                padding: '2.5rem',
                borderRadius: '20px',
                width: '100%',
                maxWidth: '600px',
                boxShadow: '0 8px 48px rgba(0,0,0,0.60), inset 0 1px 0 rgba(255,255,255,0.07)',
                margin: '2rem 0',
                zIndex: 10
            }}>
                <button
                    onClick={() => navigate('/login')}
                    style={{
                        background: 'none',
                        border: 'none',
                        color: '#8A8F98',
                        fontSize: '0.9rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        padding: '0.5rem 0',
                        marginBottom: '1rem',
                        transition: 'color 0.2s'
                    }}
                    onMouseEnter={(e) => e.target.style.color = 'rgba(0, 230, 255, 0.9)'}
                    onMouseLeave={(e) => e.target.style.color = '#8A8F98'}
                >
                    <MdArrowBack /> Back to Login
                </button>

                <h2 style={{
                    textAlign: 'center',
                    marginBottom: '0.5rem',
                    fontSize: '1.5rem',
                    fontWeight: 600,
                    color: '#F0F0F0',
                    fontFamily: "'Bricolage Grotesque', sans-serif"
                }}>
                    Doctor Registration
                </h2>
                <p style={{
                    textAlign: 'center',
                    marginBottom: '2rem',
                    color: '#8A8F98',
                    fontSize: '0.9rem'
                }}>
                    Create your account - requires admin approval
                </p>

                {error && (
                    <div style={{
                        background: 'rgba(220, 38, 38, 0.15)',
                        border: '1px solid rgba(220, 38, 38, 0.4)',
                        color: '#fca5a5',
                        padding: '1rem',
                        borderRadius: '8px',
                        marginBottom: '1.5rem',
                        fontSize: '0.875rem',
                        textAlign: 'left',
                        lineHeight: '1.6',
                        backdropFilter: 'blur(10px)'
                    }}>
                        {Array.isArray(error) ? (
                            <div>
                                <p style={{ margin: '0 0 0.75rem 0', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    ❌ Please fix the following issues:
                                </p>
                                <ul style={{ margin: 0, paddingLeft: '1.5rem' }}>
                                    {error.map((err, idx) => (
                                        <li key={idx} style={{ marginBottom: '0.5rem' }}>
                                            {err}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ) : (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <span style={{ fontSize: '1.2rem' }}>❌</span>
                                <span>{error}</span>
                            </div>
                        )}
                    </div>
                )}

                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                        <div>
                            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '500', color: '#8A8F98', marginBottom: '0.5rem' }}>
                                First Name *
                            </label>
                            <input
                                type="text"
                                name="firstName"
                                value={formData.firstName}
                                onChange={handleChange}
                                required
                                style={{
                                    width: '100%',
                                    padding: '0.75rem 1rem',
                                    borderRadius: '8px',
                                    border: '1px solid rgba(255,255,255,0.08)',
                                    background: 'rgba(0, 0, 0, 0.2)',
                                    color: '#F0F0F0',
                                    fontSize: '1rem',
                                    outline: 'none',
                                    transition: 'all 0.2s'
                                }}
                                onFocus={(e) => {
                                    e.target.style.background = 'rgba(0, 0, 0, 0.4)';
                                    e.target.style.borderColor = 'rgba(0, 230, 255, 0.9)';
                                }}
                                onBlur={(e) => {
                                    e.target.style.background = 'rgba(0, 0, 0, 0.2)';
                                    e.target.style.borderColor = rgba(255,255,255,0.08);
                                }}
                            />
                        </div>
                        <div>
                            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '500', color: '#8A8F98', marginBottom: '0.5rem' }}>
                                Last Name *
                            </label>
                            <input
                                type="text"
                                name="lastName"
                                value={formData.lastName}
                                onChange={handleChange}
                                required
                                style={{
                                    width: '100%',
                                    padding: '0.75rem 1rem',
                                    borderRadius: '8px',
                                    border: '1px solid rgba(255,255,255,0.08)',
                                    background: 'rgba(0, 0, 0, 0.2)',
                                    color: '#F0F0F0',
                                    fontSize: '1rem',
                                    outline: 'none',
                                    transition: 'all 0.2s'
                                }}
                                onFocus={(e) => {
                                    e.target.style.background = 'rgba(0, 0, 0, 0.4)';
                                    e.target.style.borderColor = 'rgba(0, 230, 255, 0.9)';
                                }}
                                onBlur={(e) => {
                                    e.target.style.background = 'rgba(0, 0, 0, 0.2)';
                                    e.target.style.borderColor = rgba(255,255,255,0.08);
                                }}
                            />
                        </div>
                    </div>

                    <div>
                        <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '500', color: '#8A8F98', marginBottom: '0.5rem' }}>
                            Middle Name (Optional)
                        </label>
                        <input
                            type="text"
                            name="middleName"
                            value={formData.middleName}
                            onChange={handleChange}
                            style={{
                                width: '100%',
                                padding: '0.75rem 1rem',
                                borderRadius: '8px',
                                border: '1px solid rgba(255,255,255,0.08)',
                                background: 'rgba(0, 0, 0, 0.2)',
                                color: '#F0F0F0',
                                fontSize: '1rem',
                                outline: 'none',
                                transition: 'all 0.2s'
                            }}
                            onFocus={(e) => {
                                e.target.style.background = 'rgba(0, 0, 0, 0.4)';
                                e.target.style.borderColor = 'rgba(0, 230, 255, 0.9)';
                            }}
                            onBlur={(e) => {
                                e.target.style.background = 'rgba(0, 0, 0, 0.2)';
                                e.target.style.borderColor = rgba(255,255,255,0.08);
                            }}
                        />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                        <div>
                            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '500', color: '#8A8F98', marginBottom: '0.5rem' }}>
                                Email *
                            </label>
                            <input
                                type="email"
                                name="email"
                                value={formData.email}
                                onChange={handleChange}
                                required
                                style={{
                                    width: '100%',
                                    padding: '0.75rem 1rem',
                                    borderRadius: '8px',
                                    border: '1px solid rgba(255,255,255,0.08)',
                                    background: 'rgba(0, 0, 0, 0.2)',
                                    color: '#F0F0F0',
                                    fontSize: '1rem',
                                    outline: 'none',
                                    transition: 'all 0.2s'
                                }}
                                onFocus={(e) => {
                                    e.target.style.background = 'rgba(0, 0, 0, 0.4)';
                                    e.target.style.borderColor = 'rgba(0, 230, 255, 0.9)';
                                }}
                                onBlur={(e) => {
                                    e.target.style.background = 'rgba(0, 0, 0, 0.2)';
                                    e.target.style.borderColor = rgba(255,255,255,0.08);
                                }}
                            />
                        </div>
                        <div>
                            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '500', color: '#8A8F98', marginBottom: '0.5rem' }}>
                                Phone Number *
                            </label>
                            <input
                                type="tel"
                                name="phoneNumber"
                                value={formData.phoneNumber}
                                onChange={handleChange}
                                required
                                placeholder="+91XXXXXXXXXX"
                                style={{
                                    width: '100%',
                                    padding: '0.75rem 1rem',
                                    borderRadius: '8px',
                                    border: '1px solid rgba(255,255,255,0.08)',
                                    background: 'rgba(0, 0, 0, 0.2)',
                                    color: '#F0F0F0',
                                    fontSize: '1rem',
                                    outline: 'none',
                                    transition: 'all 0.2s'
                                }}
                                onFocus={(e) => {
                                    e.target.style.background = 'rgba(0, 0, 0, 0.4)';
                                    e.target.style.borderColor = 'rgba(0, 230, 255, 0.9)';
                                }}
                                onBlur={(e) => {
                                    e.target.style.background = 'rgba(0, 0, 0, 0.2)';
                                    e.target.style.borderColor = rgba(255,255,255,0.08);
                                }}
                            />
                        </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                        <div>
                            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '500', color: '#8A8F98', marginBottom: '0.5rem' }}>
                                Age *
                            </label>
                            <input
                                type="number"
                                name="age"
                                value={formData.age}
                                onChange={handleChange}
                                required
                                min="18"
                                max="100"
                                style={{
                                    width: '100%',
                                    padding: '0.75rem 1rem',
                                    borderRadius: '8px',
                                    border: '1px solid rgba(255,255,255,0.08)',
                                    background: 'rgba(0, 0, 0, 0.2)',
                                    color: '#F0F0F0',
                                    fontSize: '1rem',
                                    outline: 'none',
                                    transition: 'all 0.2s'
                                }}
                                onFocus={(e) => {
                                    e.target.style.background = 'rgba(0, 0, 0, 0.4)';
                                    e.target.style.borderColor = 'rgba(0, 230, 255, 0.9)';
                                }}
                                onBlur={(e) => {
                                    e.target.style.background = 'rgba(0, 0, 0, 0.2)';
                                    e.target.style.borderColor = rgba(255,255,255,0.08);
                                }}
                            />
                        </div>
                        <div>
                            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '500', color: '#8A8F98', marginBottom: '0.5rem' }}>
                                Gender *
                            </label>
                            <select
                                name="gender"
                                value={formData.gender}
                                onChange={handleChange}
                                required
                                style={{
                                    width: '100%',
                                    padding: '0.75rem 1rem',
                                    borderRadius: '8px',
                                    border: '1px solid rgba(255,255,255,0.08)',
                                    background: 'rgba(0, 0, 0, 0.2)',
                                    color: '#F0F0F0',
                                    fontSize: '1rem',
                                    outline: 'none',
                                    transition: 'all 0.2s'
                                }}
                                onFocus={(e) => {
                                    e.target.style.background = 'rgba(0, 0, 0, 0.4)';
                                    e.target.style.borderColor = 'rgba(0, 230, 255, 0.9)';
                                }}
                                onBlur={(e) => {
                                    e.target.style.background = 'rgba(0, 0, 0, 0.2)';
                                    e.target.style.borderColor = rgba(255,255,255,0.08);
                                }}
                            >
                                <option value="Male">Male</option>
                                <option value="Female">Female</option>
                                <option value="Other">Other</option>
                            </select>
                        </div>
                    </div>

                    <div>
                        <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '500', color: '#8A8F98', marginBottom: '0.5rem' }}>
                            Clinic Name *
                        </label>
                        <input
                            type="text"
                            name="clinicName"
                            value={formData.clinicName}
                            onChange={handleChange}
                            required
                            placeholder="e.g., Sleep Care Clinic"
                            style={{
                                width: '100%',
                                padding: '0.75rem 1rem',
                                borderRadius: '8px',
                                border: '1px solid rgba(255,255,255,0.08)',
                                background: 'rgba(0, 0, 0, 0.2)',
                                color: '#F0F0F0',
                                fontSize: '1rem',
                                outline: 'none',
                                transition: 'all 0.2s'
                            }}
                            onFocus={(e) => {
                                e.target.style.background = 'rgba(0, 0, 0, 0.4)';
                                e.target.style.borderColor = 'rgba(0, 230, 255, 0.9)';
                            }}
                            onBlur={(e) => {
                                e.target.style.background = 'rgba(0, 0, 0, 0.2)';
                                e.target.style.borderColor = rgba(255,255,255,0.08);
                            }}
                        />
                    </div>

                    <div>
                        <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '500', color: '#8A8F98', marginBottom: '0.5rem' }}>
                            Hospital Location *
                        </label>
                        <input
                            type="text"
                            name="hospitalLocation"
                            value={formData.hospitalLocation}
                            onChange={handleChange}
                            required
                            placeholder="e.g., Apollo Hospital, Mumbai"
                            style={{
                                width: '100%',
                                padding: '0.75rem 1rem',
                                borderRadius: '8px',
                                border: '1px solid rgba(255,255,255,0.08)',
                                background: 'rgba(0, 0, 0, 0.2)',
                                color: '#F0F0F0',
                                fontSize: '1rem',
                                outline: 'none',
                                transition: 'all 0.2s'
                            }}
                            onFocus={(e) => {
                                e.target.style.background = 'rgba(0, 0, 0, 0.4)';
                                e.target.style.borderColor = 'rgba(0, 230, 255, 0.9)';
                            }}
                            onBlur={(e) => {
                                e.target.style.background = 'rgba(0, 0, 0, 0.2)';
                                e.target.style.borderColor = rgba(255,255,255,0.08);
                            }}
                        />
                    </div>

                    <div>
                        <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '500', color: '#8A8F98', marginBottom: '0.5rem' }}>
                            Username *
                        </label>
                        <input
                            type="text"
                            name="username"
                            value={formData.username}
                            onChange={handleChange}
                            required
                            placeholder="Choose a unique username"
                            style={{
                                width: '100%',
                                padding: '0.75rem 1rem',
                                borderRadius: '8px',
                                border: '1px solid rgba(255,255,255,0.08)',
                                background: 'rgba(0, 0, 0, 0.2)',
                                color: '#F0F0F0',
                                fontSize: '1rem',
                                outline: 'none',
                                transition: 'all 0.2s'
                            }}
                            onFocus={(e) => {
                                e.target.style.background = 'rgba(0, 0, 0, 0.4)';
                                e.target.style.borderColor = 'rgba(0, 230, 255, 0.9)';
                            }}
                            onBlur={(e) => {
                                e.target.style.background = 'rgba(0, 0, 0, 0.2)';
                                e.target.style.borderColor = rgba(255,255,255,0.08);
                            }}
                        />
                    </div>

                    <div>
                        <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '500', color: '#8A8F98', marginBottom: '0.5rem' }}>
                            Password *
                        </label>
                        <div style={{ position: 'relative' }}>
                            <input
                                type={showPassword ? 'text' : 'password'}
                                name="password"
                                value={formData.password}
                                onChange={handleChange}
                                required
                                placeholder="Minimum 6 characters"
                                style={{
                                    width: '100%',
                                    padding: '0.75rem 1rem',
                                    borderRadius: '8px',
                                    border: '1px solid rgba(255,255,255,0.08)',
                                    background: 'rgba(0, 0, 0, 0.2)',
                                    color: '#F0F0F0',
                                    fontSize: '1rem',
                                    outline: 'none',
                                    transition: 'all 0.2s',
                                    paddingRight: '2.5rem'
                                }}
                                onFocus={(e) => {
                                    e.target.style.background = 'rgba(0, 0, 0, 0.4)';
                                    e.target.style.borderColor = 'rgba(0, 230, 255, 0.9)';
                                }}
                                onBlur={(e) => {
                                    e.target.style.background = 'rgba(0, 0, 0, 0.2)';
                                    e.target.style.borderColor = rgba(255,255,255,0.08);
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

                    <div>
                        <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '500', color: '#8A8F98', marginBottom: '0.5rem' }}>
                            Confirm Password *
                        </label>
                        <div style={{ position: 'relative' }}>
                            <input
                                type={showConfirmPassword ? 'text' : 'password'}
                                name="confirmPassword"
                                value={formData.confirmPassword}
                                onChange={handleChange}
                                required
                                placeholder="Re-enter password"
                                style={{
                                    width: '100%',
                                    padding: '0.75rem 1rem',
                                    borderRadius: '8px',
                                    border: '1px solid rgba(255,255,255,0.08)',
                                    background: 'rgba(0, 0, 0, 0.2)',
                                    color: '#F0F0F0',
                                    fontSize: '1rem',
                                    outline: 'none',
                                    transition: 'all 0.2s',
                                    paddingRight: '2.5rem'
                                }}
                                onFocus={(e) => {
                                    e.target.style.background = 'rgba(0, 0, 0, 0.4)';
                                    e.target.style.borderColor = 'rgba(0, 230, 255, 0.9)';
                                }}
                                onBlur={(e) => {
                                    e.target.style.background = 'rgba(0, 0, 0, 0.2)';
                                    e.target.style.borderColor = rgba(255,255,255,0.08);
                                }}
                            />
                            <button
                                type="button"
                                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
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
                                {showConfirmPassword ? <MdVisibilityOff size={20} /> : <MdVisibility size={20} />}
                            </button>
                        </div>
                    </div>

                    {/* GDPR Art. 13 – privacy notice and consent (required before registration) */}
                    <div style={{ padding: '14px 16px', background: 'rgba(0,191,165,0.08)', border: '1px solid rgba(0,191,165,0.25)', borderRadius: '8px', marginTop: '0.5rem' }}>
                        <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer', color: '#c9d1d9', fontSize: '13px', lineHeight: '1.6' }}>
                            <input
                                type="checkbox"
                                checked={privacyConsent}
                                onChange={(e) => setPrivacyConsent(e.target.checked)}
                                style={{ marginTop: '3px', flexShrink: 0, accentColor: '#00bfa5' }}
                            />
                            <span>
                                I have read and agree to the{' '}
                                <a href="/privacy-policy" target="_blank" rel="noopener noreferrer" style={{ color: '#00bfa5' }}>Privacy Policy</a>.
                                I consent to the collection and processing of my personal data (name, email, phone, age, gender) for the purpose of operating this doctor portal. I understand I can request erasure of my data at any time.
                            </span>
                        </label>
                    </div>

                    <button
                        type="submit"
                        disabled={!privacyConsent}
                        style={{
                            padding: '0.875rem',
                            background: 'rgba(0, 200, 220, 0.85)',
                            color: 'white',
                            border: 'none',
                            borderRadius: '8px',
                            fontWeight: '700',
                            fontSize: '1rem',
                            cursor: 'pointer',
                            marginTop: '1rem',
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
                        Register
                    </button>

                    <p style={{ textAlign: 'center', fontSize: '0.875rem', color: 'rgba(255, 255, 255, 0.7)', marginTop: '1rem' }}>
                        Already have an account?{' '}
                        <span
                            onClick={() => navigate('/login')}
                            style={{
                                color: '#10b981',
                                cursor: 'pointer',
                                textDecoration: 'underline'
                            }}
                        >
                            Sign In
                        </span>
                    </p>
                </form>
            </div>
        </div>
    );
};

export default Register;
