import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { MdArrowBack, MdPeople, MdRefresh, MdToggleOn, MdToggleOff, MdBlock, MdDelete, MdExpandMore, MdExpandLess, MdLocalHospital } from 'react-icons/md';
import { authFetch } from '../utils/auth';

/* ─── design tokens ─────────────────────────────────────── */
const T = {
    bg: '#050506',
    bgElevated: '#0a0a0c',
    surface: 'rgba(255,255,255,0.05)',
    surfaceHover: 'rgba(255,255,255,0.08)',
    border: 'rgba(255,255,255,0.06)',
    borderHover: 'rgba(255,255,255,0.10)',
    fg: '#EDEDEF',
    fgMuted: '#8A8F98',
    accent: 'rgba(0,200,220,0.9)',
    accentBright: 'rgba(0,230,255,1)',
    accentGlow: 'rgba(0,200,220,0.3)',
};

const card = {
    background: 'linear-gradient(to bottom, rgba(255,255,255,0.07), rgba(255,255,255,0.02))',
    border: '1px solid rgba(255,255,255,0.06)',
    borderRadius: '16px',
    boxShadow: '0 0 0 1px rgba(255,255,255,0.06), 0 4px 24px rgba(0,0,0,0.4)',
};

const statusColors = {
    approved:                  { bg: 'rgba(16,185,129,0.12)',   text: '#34d399',              border: 'rgba(16,185,129,0.25)'  },
    approved_initial:          { bg: 'rgba(0,200,220,0.12)',    text: 'rgba(0,230,255,0.9)',   border: 'rgba(0,200,220,0.25)'   },
    fully_approved:            { bg: 'rgba(16,185,129,0.18)',   text: '#6ee7b7',              border: 'rgba(16,185,129,0.35)'  },
    pending:                   { bg: 'rgba(245,158,11,0.12)',   text: '#fbbf24',              border: 'rgba(245,158,11,0.25)'  },
    pending_initial_approval:  { bg: 'rgba(245,158,11,0.12)',   text: '#fbbf24',              border: 'rgba(245,158,11,0.25)'  },
    pending_final_approval:    { bg: 'rgba(99,102,241,0.15)',   text: '#a5b4fc',              border: 'rgba(99,102,241,0.3)'   },
    rejected:                  { bg: 'rgba(239,68,68,0.12)',    text: '#f87171',              border: 'rgba(239,68,68,0.25)'   },
};

const clinicStatusColors = {
    generated: { bg: 'rgba(16,185,129,0.12)', text: '#34d399', border: 'rgba(16,185,129,0.2)' },
    pending: { bg: 'rgba(245,158,11,0.12)', text: '#fbbf24', border: 'rgba(245,158,11,0.2)' },
    rejected: { bg: 'rgba(239,68,68,0.12)', text: '#f87171', border: 'rgba(239,68,68,0.2)' },
};

const DoctorsListPage = () => {
    const [doctors, setDoctors] = useState([]);
    const [loading, setLoading] = useState(false);
    const [showModal, setShowModal] = useState(false);
    const [modalConfig, setModalConfig] = useState({ title: '', message: '', onConfirm: null });
    const [expandedDoctors, setExpandedDoctors] = useState(new Set());
    const [doctorClinics, setDoctorClinics] = useState({});
    const navigate = useNavigate();

    const fetchDoctors = async () => {
        setLoading(true);
        try {
            const response = await authFetch('/api/admin/doctors');
            const data = await response.json();
            if (data.success) setDoctors(data.doctors);
        } catch (error) { console.error('Error fetching doctors:', error); }
        finally { setLoading(false); }
    };

    const toggleAccess = async (doctorId) => {
        try {
            const response = await authFetch(`/api/admin/doctors/${doctorId}/toggle-access`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' }
            });
            const data = await response.json();
            if (data.success) {
                setDoctors(doctors.map(doc =>
                    doc.id === doctorId ? { ...doc, allowAccess: data.allowAccess } : doc
                ));
            }
        } catch (error) { console.error('Error toggling access:', error); }
    };

    const updateSubscription = async (doctorId, newSubscription) => {
        try {
            const response = await authFetch('/api/admin/update-subscription', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ doctorId, subscription: newSubscription })
            });
            const data = await response.json();
            console.log('Subscription response:', response.status, data);
            
            if (data.success) {
                setDoctors(doctors.map(doc =>
                    doc.id === doctorId ? { ...doc, subscription: newSubscription, subscriptionDate: new Date().toISOString() } : doc
                ));
            } else {
                alert('Error: ' + (data.message || 'Failed to update subscription'));
            }
        } catch (error) { 
            console.error('Error updating subscription:', error);
            alert('Failed to update subscription: ' + error.message);
        }
    };

    const revokeQR = async (doctorId, doctorName) => {
        setModalConfig({
            title: 'Revoke QR Code',
            message: `Revoke the QR code for ${doctorName}? They will need to request a new one.`,
            onConfirm: async () => {
                try {
                    const response = await authFetch(`/api/admin/doctors/${doctorId}/revoke-qr`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' }
                    });
                    const data = await response.json();
                    if (data.success) fetchDoctors();
                } catch (error) { console.error('Error revoking QR:', error); }
                setShowModal(false);
            }
        });
        setShowModal(true);
    };

    const deleteDoctor = async (doctorId, doctorName) => {
        setModalConfig({
            title: 'Delete Doctor',
            message: `Permanently delete ${doctorName}? This action cannot be undone.`,
            onConfirm: async () => {
                try {
                    const response = await authFetch(`/api/admin/doctors/${doctorId}`, {
                        method: 'DELETE',
                        headers: { 'Content-Type': 'application/json' }
                    });
                    const data = await response.json();
                    if (data.success) fetchDoctors();
                } catch (error) { console.error('Error deleting doctor:', error); }
                setShowModal(false);
            }
        });
        setShowModal(true);
    };

    const toggleExpandDoctor = async (doctorId) => {
        const next = new Set(expandedDoctors);
        if (next.has(doctorId)) {
            next.delete(doctorId);
            setExpandedDoctors(next);
        } else {
            next.add(doctorId);
            setExpandedDoctors(next);
            if (!doctorClinics[doctorId]) {
                try {
                    const res = await authFetch(`/api/admin/doctors/${doctorId}/clinics`);
                    const data = await res.json();
                    if (data.success) setDoctorClinics(prev => ({ ...prev, [doctorId]: data.clinics }));
                } catch (e) { console.error('Error fetching clinics:', e); }
            }
        }
    };

    // doctorId is passed so we can remove the deleted clinic from local state directly
    const revokeClinic = (clinicId, clinicName, doctorId, doctorName) => {
        setModalConfig({
            title: 'Revoke Clinic QR',
            message: `Revoke the QR code for clinic "${clinicName}" (${doctorName})? This will permanently delete the clinic.`,
            onConfirm: async () => {
                try {
                    const res = await authFetch(`/api/admin/clinics/${clinicId}/revoke`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' }
                    });
                    const data = await res.json();
                    if (data.success) {
                        // Row is deleted — remove it from local state directly (no re-fetch needed)
                        setDoctorClinics(prev => ({
                            ...prev,
                            [doctorId]: (prev[doctorId] || []).filter(c => c.id !== clinicId)
                        }));
                    } else {
                        console.error('Revoke failed:', data.message);
                    }
                } catch (e) { console.error('Error revoking clinic:', e); }
                setShowModal(false);
            }
        });
        setShowModal(true);
    };

    useEffect(() => { fetchDoctors(); }, []);

    /* ─── render ─────────────────────────────────────────── */
    return (
        <div style={{
            minHeight: '100vh',
            width: '100vw',
            background: T.bg,
            fontFamily: "'Inter', system-ui, sans-serif",
            color: T.fg,
            position: 'relative',
            overflow: 'hidden',
        }}>
            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap');
                @keyframes dlBlobFloat { 0%,100% { transform: translateX(-50%) translateY(0); } 50% { transform: translateX(-50%) translateY(-24px); } }
            `}</style>

            {/* Ambient blobs */}
            <div style={{ position: 'fixed', top: '-200px', left: '50%', transform: 'translateX(-50%)', width: '1000px', height: '700px', background: 'radial-gradient(ellipse, rgba(94,106,210,0.18) 0%, transparent 70%)', filter: 'blur(100px)', borderRadius: '100%', pointerEvents: 'none', zIndex: 0, animation: 'dlBlobFloat 10s ease-in-out infinite' }} />
            <div style={{ position: 'fixed', bottom: '0', right: '-100px', width: '500px', height: '400px', background: 'radial-gradient(ellipse, rgba(129,140,248,0.08) 0%, transparent 70%)', filter: 'blur(80px)', borderRadius: '100%', pointerEvents: 'none', zIndex: 0 }} />

            <div style={{ position: 'relative', zIndex: 1, padding: '32px 40px', maxWidth: '1600px', margin: '0 auto' }}>

                {/* ── Header ── */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                        <button
                            onClick={() => navigate('/admin/dashboard')}
                            style={{ width: '38px', height: '38px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: T.surface, border: '1px solid rgba(255,255,255,0.07)', borderRadius: '8px', cursor: 'pointer', color: T.fgMuted, transition: 'all 0.2s' }}
                            onMouseOver={e => { e.currentTarget.style.background = T.surfaceHover; e.currentTarget.style.color = T.fg; }}
                            onMouseOut={e => { e.currentTarget.style.background = T.surface; e.currentTarget.style.color = T.fgMuted; }}
                        >
                            <MdArrowBack size={20} />
                        </button>
                        <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <MdPeople size={22} style={{ color: T.accent }} />
                                <h1 style={{ margin: 0, fontSize: '1.6rem', fontWeight: '700', letterSpacing: '-0.03em', background: 'linear-gradient(to bottom, #fff, rgba(255,255,255,0.7))', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>
                                    All Doctors
                                </h1>
                            </div>
                            <p style={{ margin: '4px 0 0', fontSize: '0.8rem', color: T.fgMuted }}>Manage doctor access permissions</p>
                        </div>
                    </div>
                    <button
                        onClick={fetchDoctors}
                        style={{ padding: '9px 18px', background: T.surface, border: '1px solid rgba(255,255,255,0.07)', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '7px', color: T.fgMuted, fontWeight: '600', fontSize: '0.85rem', fontFamily: "'Inter', system-ui, sans-serif", transition: 'all 0.2s' }}
                        onMouseOver={e => e.currentTarget.style.background = T.surfaceHover}
                        onMouseOut={e => e.currentTarget.style.background = T.surface}
                    >
                        <MdRefresh /> Refresh
                    </button>
                </div>

                {/* ── Stats ── */}
                <div style={{ ...card, padding: '20px 28px', marginBottom: '24px' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '28px' }}>
                        {[
                            { label: 'Total Doctors', value: doctors.length, color: T.accent },
                            { label: 'Approved', value: doctors.filter(d => d.status === 'approved' || d.status === 'fully_approved').length, color: '#34d399' },
                            { label: 'Access Enabled', value: doctors.filter(d => d.allowAccess).length, color: 'rgba(0,230,255,0.9)' },
                        ].map(({ label, value, color }) => (
                            <div key={label}>
                                <p style={{ color: T.fgMuted, fontSize: '0.78rem', margin: '0 0 4px', fontWeight: '500', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{label}</p>
                                <p style={{ fontSize: '2rem', fontWeight: '700', color, margin: 0, letterSpacing: '-0.04em', lineHeight: 1 }}>{value}</p>
                            </div>
                        ))}
                    </div>
                </div>

                {/* ── Doctors Table ── */}
                <div style={{ ...card, padding: '0', overflow: 'hidden' }}>
                    {loading && (
                        <div style={{ padding: '32px 28px', color: T.fgMuted, fontSize: '0.9rem' }}>Loading doctors…</div>
                    )}
                    {!loading && doctors.length === 0 && (
                        <div style={{ textAlign: 'center', padding: '64px 24px', color: T.fgMuted }}>
                            <MdPeople size={48} style={{ opacity: 0.15, marginBottom: '16px', display: 'block', margin: '0 auto 16px' }} />
                            <p style={{ fontSize: '1rem', margin: 0 }}>No doctors found</p>
                        </div>
                    )}
                    {!loading && doctors.length > 0 && (
                        <div style={{ overflowX: 'auto' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                <thead>
                                    <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                                        {['Name', 'Email', 'Hospital', 'Status', 'Subscription', 'Access', 'Actions', 'Clinics'].map((h, i) => (
                                            <th key={h} style={{ padding: '14px 16px', textAlign: i >= 4 ? 'center' : 'left', color: T.fgMuted, fontWeight: '600', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.06em', background: 'rgba(255,255,255,0.02)' }}>{h}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {doctors.map((doctor) => {
                                        const sc = statusColors[doctor.status] || statusColors.pending;
                                        return (
                                            <>
                                                <tr key={doctor.id} style={{ borderBottom: expandedDoctors.has(doctor.id) ? 'none' : '1px solid rgba(255,255,255,0.04)', transition: 'background 0.15s' }}
                                                    onMouseOver={e => e.currentTarget.style.background = 'rgba(255,255,255,0.025)'}
                                                    onMouseOut={e => e.currentTarget.style.background = 'transparent'}
                                                >
                                                    <td style={{ padding: '14px 16px', color: T.fg, fontWeight: '500', fontSize: '0.9rem' }}>
                                                        Dr. {doctor.firstName} {doctor.middleName} {doctor.lastName}
                                                    </td>
                                                    <td style={{ padding: '14px 16px', color: T.fgMuted, fontSize: '0.85rem' }}>{doctor.email}</td>
                                                    <td style={{ padding: '14px 16px', color: T.fgMuted, fontSize: '0.85rem' }}>{doctor.hospitalLocation}</td>
                                                    <td style={{ padding: '14px 16px' }}>
                                                        <span style={{ padding: '3px 10px', borderRadius: '99px', fontSize: '0.72rem', fontWeight: '700', background: sc.bg, color: sc.text, border: `1px solid ${sc.border}` }}>
                                                            {doctor.status}
                                                        </span>
                                                    </td>
                                                    <td style={{ padding: '14px 16px', textAlign: 'center' }}>
                                                        <select
                                                            value={doctor.subscription || 'none'}
                                                            onChange={(e) => updateSubscription(doctor.id, e.target.value)}
                                                            disabled={doctor.status !== 'approved' && doctor.status !== 'fully_approved'}
                                                            style={{
                                                                padding: '6px 10px',
                                                                borderRadius: '6px',
                                                                fontSize: '0.8rem',
                                                                fontWeight: '600',
                                                                fontFamily: "'Inter', system-ui, sans-serif",
                                                                background: doctor.subscription === 'none' ? 'rgba(255,255,255,0.05)' : 'rgba(0,200,220,0.12)',
                                                                color: doctor.subscription === 'none' ? T.fgMuted : 'rgba(0,230,255,0.9)',
                                                                border: `1px solid ${doctor.subscription === 'none' ? 'rgba(255,255,255,0.07)' : 'rgba(0,200,220,0.3)'}`,
                                                                cursor: (doctor.status === 'approved' || doctor.status === 'fully_approved') ? 'pointer' : 'not-allowed',
                                                                opacity: (doctor.status === 'approved' || doctor.status === 'fully_approved') ? 1 : 0.5,
                                                            }}
                                                        >
                                                            <option value="none">None</option>
                                                            <option value="Essential">Essential</option>
                                                            <option value="Pro">Pro</option>
                                                            <option value="Supreme">Supreme</option>
                                                        </select>
                                                    </td>
                                                    <td style={{ padding: '14px 16px', textAlign: 'center' }}>
                                                        <button onClick={() => toggleAccess(doctor.id)} disabled={doctor.status !== 'approved' && doctor.status !== 'fully_approved'} style={{ background: 'transparent', border: 'none', cursor: (doctor.status === 'approved' || doctor.status === 'fully_approved') ? 'pointer' : 'not-allowed', display: 'inline-flex', alignItems: 'center', opacity: (doctor.status === 'approved' || doctor.status === 'fully_approved') ? 1 : 0.35 }}>
                                                            {doctor.allowAccess
                                                                ? <MdToggleOn size={38} style={{ color: '#34d399', filter: 'drop-shadow(0 0 6px rgba(52,211,153,0.5))' }} />
                                                                : <MdToggleOff size={38} style={{ color: T.fgMuted }} />
                                                            }
                                                        </button>
                                                    </td>
                                                    <td style={{ padding: '14px 16px', textAlign: 'center' }}>
                                                        <button
                                                            onClick={() => deleteDoctor(doctor.id, `Dr. ${doctor.firstName} ${doctor.lastName}`)}
                                                            style={{ padding: '6px 14px', background: 'rgba(239,68,68,0.12)', color: '#f87171', border: '1px solid rgba(239,68,68,0.25)', borderRadius: '7px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '0.8rem', fontWeight: '600', transition: 'all 0.2s', fontFamily: "'Inter', system-ui, sans-serif" }}
                                                            onMouseOver={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.22)'; e.currentTarget.style.borderColor = 'rgba(239,68,68,0.4)'; }}
                                                            onMouseOut={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.12)'; e.currentTarget.style.borderColor = 'rgba(239,68,68,0.25)'; }}
                                                        >
                                                            <MdDelete size={14} /> Delete
                                                        </button>
                                                    </td>
                                                    <td style={{ padding: '14px 16px', textAlign: 'center' }}>
                                                        <button
                                                            onClick={() => toggleExpandDoctor(doctor.id)}
                                                            style={{ padding: '6px 12px', background: expandedDoctors.has(doctor.id) ? 'rgba(0,200,220,0.12)' : T.surface, border: `1px solid ${expandedDoctors.has(doctor.id) ? 'rgba(0,200,220,0.3)' : 'rgba(255,255,255,0.07)'}`, borderRadius: '7px', cursor: 'pointer', color: expandedDoctors.has(doctor.id) ? 'rgba(0,230,255,0.9)' : T.fgMuted, display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.8rem', fontFamily: "'Inter', system-ui, sans-serif", fontWeight: '500', transition: 'all 0.2s' }}
                                                        >
                                                            <MdLocalHospital size={14} /> QRs
                                                            {expandedDoctors.has(doctor.id) ? <MdExpandLess size={14} /> : <MdExpandMore size={14} />}
                                                        </button>
                                                    </td>
                                                </tr>
                                                {expandedDoctors.has(doctor.id) && (
                                                    <tr key={`${doctor.id}-clinics`} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                                                        <td colSpan={7} style={{ padding: '0 16px 16px 48px', background: 'rgba(94,106,210,0.03)' }}>
                                                            {!doctorClinics[doctor.id] ? (
                                                                <p style={{ color: T.fgMuted, fontSize: '0.85rem', margin: '14px 0' }}>Loading clinics…</p>
                                                            ) : doctorClinics[doctor.id].length === 0 ? (
                                                                <p style={{ color: T.fgMuted, fontSize: '0.85rem', margin: '14px 0' }}>No clinics registered for this doctor.</p>
                                                            ) : (
                                                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', paddingTop: '14px' }}>
                                                                    {doctorClinics[doctor.id].map(clinic => {
                                                                        const cc = clinicStatusColors[clinic.status] || clinicStatusColors.pending;
                                                                        return (
                                                                            <div key={clinic.id} style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: '12px', padding: '12px 16px', minWidth: '220px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', transition: 'border-color 0.2s' }}
                                                                                onMouseOver={e => e.currentTarget.style.borderColor = 'rgba(255,255,255,0.12)'}
                                                                                onMouseOut={e => e.currentTarget.style.borderColor = 'rgba(255,255,255,0.07)'}
                                                                            >
                                                                                <div>
                                                                                    <p style={{ margin: 0, fontWeight: '600', color: T.fg, fontSize: '0.9rem' }}>{clinic.clinicName}</p>
                                                                                    <p style={{ margin: '2px 0 6px', color: T.fgMuted, fontSize: '0.78rem' }}>{clinic.location}</p>
                                                                                    <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: '99px', fontSize: '0.7rem', fontWeight: '700', background: cc.bg, color: cc.text, border: `1px solid ${cc.border}` }}>{clinic.status}</span>
                                                                                </div>
                                                                                <button
                                                                                    onClick={() => revokeClinic(clinic.id, clinic.clinicName, doctor.id, `Dr. ${doctor.firstName} ${doctor.lastName}`)}
                                                                                    disabled={clinic.status !== 'generated' && clinic.status !== 'rejected'}
                                                                                    style={{ padding: '6px 12px', background: clinic.status === 'generated' ? 'rgba(245,158,11,0.15)' : 'rgba(255,255,255,0.04)', color: clinic.status === 'generated' ? '#fbbf24' : T.fgMuted, border: `1px solid ${clinic.status === 'generated' ? 'rgba(245,158,11,0.3)' : 'rgba(255,255,255,0.06)'}`, borderRadius: '7px', cursor: clinic.status === 'generated' ? 'pointer' : 'not-allowed', display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.78rem', fontWeight: '600', whiteSpace: 'nowrap', fontFamily: "'Inter', system-ui, sans-serif" }}
                                                                                >
                                                                                    <MdBlock size={12} /> Revoke QR
                                                                                </button>
                                                                            </div>
                                                                        );
                                                                    })}
                                                                </div>
                                                            )}
                                                        </td>
                                                    </tr>
                                                )}
                                            </>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>

            {/* ── Confirm Modal ── */}
            {showModal && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(2,2,3,0.82)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)' }}>
                    <div style={{ ...card, padding: '32px', maxWidth: '500px', width: '90%' }}>
                        <h2 style={{ margin: '0 0 12px', color: T.fg, fontSize: '1.25rem', fontWeight: '700', letterSpacing: '-0.02em' }}>{modalConfig.title}</h2>
                        <p style={{ margin: '0 0 24px', color: T.fgMuted, fontSize: '0.9rem', lineHeight: '1.5' }}>{modalConfig.message}</p>
                        <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                            <button onClick={() => setShowModal(false)} style={{ padding: '9px 22px', background: T.surface, color: T.fg, border: '1px solid rgba(255,255,255,0.07)', borderRadius: '8px', cursor: 'pointer', fontWeight: '600', fontSize: '0.875rem', fontFamily: "'Inter', system-ui, sans-serif" }}>
                                Cancel
                            </button>
                            <button onClick={modalConfig.onConfirm} style={{ padding: '9px 22px', background: '#ef4444', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: '600', fontSize: '0.875rem', fontFamily: "'Inter', system-ui, sans-serif", boxShadow: '0 0 0 1px rgba(239,68,68,0.5), 0 4px 12px rgba(239,68,68,0.3)' }}>
                                Confirm
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default DoctorsListPage;
