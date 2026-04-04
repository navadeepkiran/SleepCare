import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MdPerson, MdLogout } from 'react-icons/md';
import bgImage from '../assets/bg.png';
import { authFetch } from '../utils/auth';
import { logout } from '../utils/roleAuth';

const inputStyle = {
    width: '100%',
    padding: '0.75rem 1rem',
    borderRadius: '8px',
    border: '1px solid rgba(255,255,255,0.08)',
    background: 'rgba(0, 0, 0, 0.2)',
    color: '#F0F0F0',
    fontSize: '1rem',
    outline: 'none',
    transition: 'all 0.2s',
    boxSizing: 'border-box',
};

const labelStyle = {
    display: 'block', fontSize: '0.875rem', fontWeight: '500',
    color: '#8A8F98', marginBottom: '0.5rem'
};

const ProfileCompletion = () => {
    const [formData, setFormData] = useState({
        age: '',
        gender: 'Male',
        clinicName: '',
        hospitalLocation: ''
    });
    const [error, setError] = useState('');
    const [submitted, setSubmitted] = useState(false);
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleFocus = (e) => {
        e.target.style.background = 'rgba(0, 0, 0, 0.4)';
        e.target.style.borderColor = 'rgba(0, 230, 255, 0.9)';
    };
    const handleBlur = (e) => {
        e.target.style.background = 'rgba(0, 0, 0, 0.2)';
        e.target.style.borderColor = 'rgba(255,255,255,0.08)';
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        const errors = [];
        if (!formData.age || parseInt(formData.age) < 18 || parseInt(formData.age) > 100) {
            errors.push('Age must be between 18 and 100');
        }
        if (!formData.clinicName.trim()) errors.push('Clinic name is required');
        if (!formData.hospitalLocation.trim()) errors.push('Hospital location is required');

        if (errors.length > 0) {
            setError(errors);
            return;
        }

        setLoading(true);
        try {
            const response = await authFetch('/api/doctors/complete-profile', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    age: parseInt(formData.age),
                    gender: formData.gender,
                    clinicName: formData.clinicName,
                    hospitalLocation: formData.hospitalLocation
                })
            });

            const data = await response.json();

            if (response.ok) {
                // Update stored status so ProtectedRoute knows state changed
                const stored = JSON.parse(localStorage.getItem('authUser') || '{}');
                localStorage.setItem('authUser', JSON.stringify({ ...stored, status: 'pending_final_approval', requiresProfileCompletion: false }));
                setSubmitted(true);
            } else {
                setError(data.error || 'Failed to submit profile. Please try again.');
            }
        } catch (err) {
            setError('Connection error. Please check your internet connection.');
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const containerStyle = {
        display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center',
        minHeight: '100vh', width: '100vw',
        background: `url(${bgImage}) center/cover no-repeat fixed`,
        backgroundColor: '#050506', color: '#F0F0F0',
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
        padding: '2rem 1rem', overflowY: 'auto', position: 'relative'
    };

    const overlayStyle = {
        position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
        background: 'rgba(13, 17, 23, 0.3)', zIndex: 1, pointerEvents: 'none'
    };

    const cardStyle = {
        background: 'rgba(8, 8, 10, 0.72)', backdropFilter: 'blur(32px) saturate(160%)',
        WebkitBackdropFilter: 'blur(32px) saturate(160%)',
        border: '1px solid rgba(255, 255, 255, 0.10)', padding: '2.5rem',
        borderRadius: '20px', width: '100%', maxWidth: '560px',
        boxShadow: '0 8px 48px rgba(0,0,0,0.60), inset 0 1px 0 rgba(255,255,255,0.07)',
        margin: '2rem 0', zIndex: 10
    };

    if (submitted) {
        return (
            <div style={containerStyle}>
                <div style={overlayStyle} />
                <div style={{ ...cardStyle, textAlign: 'center' }}>
                    <div style={{ fontSize: '60px', marginBottom: '20px' }}>🕐</div>
                    <h2 style={{ color: 'rgba(0, 230, 255, 0.9)', fontFamily: "'Bricolage Grotesque', sans-serif", fontSize: '1.5rem', marginBottom: '1rem' }}>
                        Profile Submitted!
                    </h2>
                    <p style={{ color: '#F0F0F0', marginBottom: '1rem', lineHeight: 1.6 }}>
                        Your clinic details have been submitted for <strong>final admin approval</strong>.
                    </p>
                    <p style={{ color: '#8A8F98', fontSize: '14px', marginBottom: '2rem', lineHeight: 1.6 }}>
                        Once the admin reviews and approves your profile, you will receive full access to the doctor portal including your unique QR code.
                    </p>
                    <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
                        <button
                            onClick={() => { logout(); navigate('/login'); }}
                            style={{
                                padding: '0.75rem 1.5rem', background: 'rgba(239,68,68,0.12)',
                                color: '#f87171', border: '1px solid rgba(239,68,68,0.25)',
                                borderRadius: '8px', cursor: 'pointer', fontWeight: '600',
                                fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: '6px',
                                fontFamily: "'Inter', system-ui, sans-serif"
                            }}
                        >
                            <MdLogout size={16} /> Logout
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div style={containerStyle}>
            <div style={overlayStyle} />
            <div style={cardStyle}>
                {/* Step indicator */}
                <div style={{ display: 'flex', gap: '8px', marginBottom: '1.5rem' }}>
                    {[
                        { step: 1, label: 'Account Setup', done: true },
                        { step: 2, label: 'Profile Details', active: true },
                        { step: 3, label: 'Final Approval', active: false },
                    ].map(({ step, label, done, active }) => (
                        <div key={step} style={{ flex: 1, textAlign: 'center' }}>
                            <div style={{
                                width: '28px', height: '28px', borderRadius: '50%', margin: '0 auto 4px',
                                background: done ? 'rgba(16,185,129,0.9)' : active ? 'rgba(0, 200, 220, 0.9)' : 'rgba(255,255,255,0.08)',
                                color: (done || active) ? 'white' : '#8A8F98',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                fontSize: '12px', fontWeight: '700'
                            }}>{done ? '✓' : step}</div>
                            <p style={{ fontSize: '10px', color: done ? '#34d399' : active ? 'rgba(0, 230, 255, 0.9)' : '#8A8F98', margin: 0 }}>{label}</p>
                        </div>
                    ))}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '0.5rem' }}>
                    <MdPerson size={24} style={{ color: 'rgba(0, 200, 220, 0.9)' }} />
                    <h2 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 600, color: '#F0F0F0', fontFamily: "'Bricolage Grotesque', sans-serif" }}>
                        Complete Your Profile
                    </h2>
                </div>
                <p style={{ color: '#8A8F98', fontSize: '0.875rem', marginBottom: '1.5rem', lineHeight: 1.5 }}>
                    Step 2 of 3 — Your initial registration was approved! Please provide your clinic details to proceed for final activation.
                </p>

                {error && (
                    <div style={{
                        background: 'rgba(220, 38, 38, 0.15)', border: '1px solid rgba(220, 38, 38, 0.4)',
                        color: '#fca5a5', padding: '1rem', borderRadius: '8px', marginBottom: '1.5rem',
                        fontSize: '0.875rem', lineHeight: '1.6'
                    }}>
                        {Array.isArray(error) ? (
                            <div>
                                <p style={{ margin: '0 0 0.75rem 0', fontWeight: '600' }}>❌ Please fix the following:</p>
                                <ul style={{ margin: 0, paddingLeft: '1.5rem' }}>
                                    {error.map((err, idx) => <li key={idx} style={{ marginBottom: '0.5rem' }}>{err}</li>)}
                                </ul>
                            </div>
                        ) : (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <span>❌</span><span>{error}</span>
                            </div>
                        )}
                    </div>
                )}

                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    {/* Age & Gender */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                        <div>
                            <label style={labelStyle}>Age *</label>
                            <input
                                type="number" name="age" value={formData.age}
                                onChange={handleChange} required min="18" max="100"
                                style={inputStyle} onFocus={handleFocus} onBlur={handleBlur}
                                placeholder="e.g., 35"
                            />
                        </div>
                        <div>
                            <label style={labelStyle}>Gender *</label>
                            <select
                                name="gender" value={formData.gender}
                                onChange={handleChange} required
                                style={{ ...inputStyle, cursor: 'pointer' }}
                                onFocus={handleFocus} onBlur={handleBlur}
                            >
                                <option value="Male">Male</option>
                                <option value="Female">Female</option>
                                <option value="Other">Other</option>
                            </select>
                        </div>
                    </div>

                    {/* Clinic Name */}
                    <div>
                        <label style={labelStyle}>Clinic Name *</label>
                        <input
                            type="text" name="clinicName" value={formData.clinicName}
                            onChange={handleChange} required
                            style={inputStyle} onFocus={handleFocus} onBlur={handleBlur}
                            placeholder="e.g., Sleep Care Clinic"
                        />
                    </div>

                    {/* Hospital Location */}
                    <div>
                        <label style={labelStyle}>Hospital / Clinic Location *</label>
                        <input
                            type="text" name="hospitalLocation" value={formData.hospitalLocation}
                            onChange={handleChange} required
                            style={inputStyle} onFocus={handleFocus} onBlur={handleBlur}
                            placeholder="e.g., Apollo Hospital, Mumbai"
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        style={{
                            padding: '0.875rem', background: loading ? 'rgba(0,200,220,0.4)' : 'rgba(0, 200, 220, 0.85)',
                            color: 'white', border: 'none', borderRadius: '8px', fontWeight: '700',
                            fontSize: '1rem', cursor: loading ? 'not-allowed' : 'pointer', marginTop: '0.5rem',
                            transition: 'all 0.2s', fontFamily: "'Inter', system-ui, sans-serif",
                            boxShadow: '0 0 0 1px rgba(0, 230, 255, 0.5), 0 4px 12px rgba(0, 230, 255, 0.3)'
                        }}
                    >
                        {loading ? 'Submitting…' : 'Submit Profile for Approval'}
                    </button>

                    <div style={{ textAlign: 'center' }}>
                        <button
                            type="button"
                            onClick={() => { logout(); navigate('/login'); }}
                            style={{
                                background: 'none', border: 'none', color: '#8A8F98',
                                cursor: 'pointer', fontSize: '0.875rem', display: 'inline-flex',
                                alignItems: 'center', gap: '6px', fontFamily: "'Inter', system-ui, sans-serif"
                            }}
                        >
                            <MdLogout size={14} /> Logout
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default ProfileCompletion;
