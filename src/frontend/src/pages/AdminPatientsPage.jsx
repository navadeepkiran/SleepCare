import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { MdArrowBack, MdPeople, MdRefresh, MdPrint, MdDownload } from 'react-icons/md';
import { authFetch } from '../utils/auth';
import { printPDFReport, downloadPDFReport } from '../utils/pdfGenerator';

/* ─── design tokens (mirrors DoctorsListPage) ─────────────── */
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

const subColors = {
    none:      { bg: 'rgba(255,255,255,0.06)', text: '#8A8F98',              border: 'rgba(255,255,255,0.08)' },
    Essential: { bg: 'rgba(0,200,220,0.12)',   text: 'rgba(0,230,255,0.9)', border: 'rgba(0,200,220,0.25)'  },
    Pro:       { bg: 'rgba(99,102,241,0.15)',  text: '#a5b4fc',             border: 'rgba(99,102,241,0.3)'   },
    Supreme:   { bg: 'rgba(245,158,11,0.15)',  text: '#fbbf24',             border: 'rgba(245,158,11,0.3)'   },
};

const fmtDate = (d) => {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

const AdminPatientsPage = () => {
    const [patients, setPatients] = useState([]);
    const [loading, setLoading] = useState(false);
    const [updatingId, setUpdatingId] = useState(null);
    const navigate = useNavigate();

    const fetchPatients = async () => {
        setLoading(true);
        try {
            const res = await authFetch('/api/admin/patients');
            const data = await res.json();
            if (data.success) setPatients(data.patients);
        } catch (err) {
            console.error('Error fetching patients:', err);
        } finally {
            setLoading(false);
        }
    };

    const updateSubscription = async (patientId, subscription) => {
        setUpdatingId(patientId);
        try {
            const res = await authFetch('/api/admin/update-patient-subscription', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ patientId, subscription }),
            });
            const data = await res.json();
            if (data.success) {
                setPatients(prev => prev.map(p =>
                    p.id === patientId
                        ? { ...p, subscription, subscriptionDate: data.patient.subscriptionDate }
                        : p
                ));
            } else {
                alert('Error: ' + (data.message || 'Failed to update subscription'));
            }
        } catch (err) {
            console.error('Error updating subscription:', err);
            alert('Failed to update subscription: ' + err.message);
        } finally {
            setUpdatingId(null);
        }
    };

    useEffect(() => { fetchPatients(); }, []);

    /* ─── render ──────────────────────────────────────────── */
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
                @keyframes apBlobFloat { 0%,100% { transform: translateX(-50%) translateY(0); } 50% { transform: translateX(-50%) translateY(-24px); } }
                select { appearance: none; }
                select option { background: #0d0d10; color: #EDEDEF; }
            `}</style>

            {/* Ambient blobs */}
            <div style={{ position: 'fixed', top: '-200px', left: '50%', transform: 'translateX(-50%)', width: '1000px', height: '700px', background: 'radial-gradient(ellipse, rgba(94,106,210,0.18) 0%, transparent 70%)', filter: 'blur(100px)', borderRadius: '100%', pointerEvents: 'none', zIndex: 0, animation: 'apBlobFloat 10s ease-in-out infinite' }} />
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
                                    All Patients
                                </h1>
                            </div>
                            <p style={{ margin: '4px 0 0', fontSize: '0.8rem', color: T.fgMuted }}>Manage patient subscriptions</p>
                        </div>
                    </div>
                    <button
                        onClick={fetchPatients}
                        disabled={loading}
                        style={{ padding: '9px 18px', background: T.surface, border: '1px solid rgba(255,255,255,0.07)', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '7px', color: T.fgMuted, fontWeight: '600', fontSize: '0.85rem', fontFamily: "'Inter', system-ui, sans-serif", transition: 'all 0.2s', opacity: loading ? 0.6 : 1 }}
                        onMouseOver={e => e.currentTarget.style.background = T.surfaceHover}
                        onMouseOut={e => e.currentTarget.style.background = T.surface}
                    >
                        <MdRefresh /> {loading ? 'Loading…' : 'Refresh'}
                    </button>
                </div>

                {/* ── Stats ── */}
                <div style={{ ...card, padding: '20px 28px', marginBottom: '24px' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '28px' }}>
                        {[
                            { label: 'Total Patients', value: patients.length, color: T.accent },
                            { label: 'Essential', value: patients.filter(p => p.subscription === 'Essential').length, color: 'rgba(0,230,255,0.9)' },
                            { label: 'Pro', value: patients.filter(p => p.subscription === 'Pro').length, color: '#a5b4fc' },
                            { label: 'Supreme', value: patients.filter(p => p.subscription === 'Supreme').length, color: '#fbbf24' },
                        ].map(({ label, value, color }) => (
                            <div key={label}>
                                <p style={{ color: T.fgMuted, fontSize: '0.78rem', margin: '0 0 4px', fontWeight: '500', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{label}</p>
                                <p style={{ fontSize: '2rem', fontWeight: '700', color, margin: 0, letterSpacing: '-0.04em', lineHeight: 1 }}>{value}</p>
                            </div>
                        ))}
                    </div>
                </div>

                {/* ── Patients Table ── */}
                <div style={{ ...card, padding: '0', overflow: 'hidden' }}>
                    {loading && (
                        <div style={{ padding: '32px 28px', color: T.fgMuted, fontSize: '0.9rem' }}>Loading patients…</div>
                    )}
                    {!loading && patients.length === 0 && (
                        <div style={{ textAlign: 'center', padding: '64px 24px', color: T.fgMuted }}>
                            <MdPeople size={48} style={{ opacity: 0.15, marginBottom: '16px', display: 'block', margin: '0 auto 16px' }} />
                            <p style={{ fontSize: '1rem', margin: 0 }}>No patients found</p>
                        </div>
                    )}
                    {!loading && patients.length > 0 && (
                        <div style={{ overflowX: 'auto' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                <thead>
                                    <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                                        {['Name', 'Email', 'Phone', 'Doctor', 'Booked Date', 'Submitted Date', 'Subscription', 'Report'].map((h, i) => (
                                            <th key={h} style={{ padding: '14px 16px', textAlign: i >= 6 ? 'center' : 'left', color: T.fgMuted, fontWeight: '600', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.06em', background: 'rgba(255,255,255,0.02)' }}>{h}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {patients.map((patient) => {
                                        const sub = patient.subscription || 'none';
                                        const col = subColors[sub] ?? subColors.none;
                                        const isUpdating = updatingId === patient.id;
                                        return (
                                            <tr
                                                key={patient.id}
                                                style={{ borderBottom: '1px solid rgba(255,255,255,0.04)', transition: 'background 0.15s' }}
                                                onMouseOver={e => e.currentTarget.style.background = 'rgba(255,255,255,0.025)'}
                                                onMouseOut={e => e.currentTarget.style.background = 'transparent'}
                                            >
                                                <td style={{ padding: '14px 16px', color: T.fg, fontWeight: '500', fontSize: '0.9rem', whiteSpace: 'nowrap' }}>
                                                    {[patient.firstName, patient.lastName].filter(Boolean).join(' ') || '—'}
                                                </td>
                                                <td style={{ padding: '14px 16px', color: T.fgMuted, fontSize: '0.85rem', whiteSpace: 'nowrap' }}>
                                                    {patient.email || '—'}
                                                </td>
                                                <td style={{ padding: '14px 16px', color: T.fgMuted, fontSize: '0.85rem', whiteSpace: 'nowrap' }}>
                                                    {patient.phoneNumber || '—'}
                                                </td>
                                                <td style={{ padding: '14px 16px', fontSize: '0.85rem', whiteSpace: 'nowrap' }}>
                                                    {patient.doctorName
                                                        ? <span style={{ color: T.accent }}>{patient.doctorName}</span>
                                                        : <span style={{ color: T.fgMuted }}>—</span>
                                                    }
                                                </td>
                                                <td style={{ padding: '14px 16px', color: T.fgMuted, fontSize: '0.85rem', whiteSpace: 'nowrap' }}>
                                                    {fmtDate(patient.bookedDate)}
                                                </td>
                                                <td style={{ padding: '14px 16px', color: T.fgMuted, fontSize: '0.85rem', whiteSpace: 'nowrap' }}>
                                                    {fmtDate(patient.submittedDate)}
                                                </td>
                                                <td style={{ padding: '14px 16px', textAlign: 'center' }}>
                                                    <select
                                                        value={sub}
                                                        disabled={isUpdating}
                                                        onChange={e => updateSubscription(patient.id, e.target.value)}
                                                        style={{
                                                            padding: '6px 10px',
                                                            borderRadius: '6px',
                                                            fontSize: '0.8rem',
                                                            fontWeight: '600',
                                                            fontFamily: "'Inter', system-ui, sans-serif",
                                                            background: col.bg,
                                                            color: col.text,
                                                            border: `1px solid ${col.border}`,
                                                            cursor: isUpdating ? 'wait' : 'pointer',
                                                            opacity: isUpdating ? 0.5 : 1,
                                                            outline: 'none',
                                                        }}
                                                    >
                                                        <option value="none">None</option>
                                                        <option value="Essential">Essential</option>
                                                        <option value="Pro">Pro</option>
                                                        <option value="Supreme">Supreme</option>
                                                    </select>
                                                </td>
                                                <td style={{ padding: '14px 16px', textAlign: 'center' }}>
                                                    {patient.latestFormData ? (
                                                        <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                                                            <button
                                                                title="Print Report"
                                                                onClick={() => printPDFReport(
                                                                    [patient.firstName, patient.lastName].filter(Boolean).join(' '),
                                                                    patient.submittedDate,
                                                                    patient.latestFormData
                                                                )}
                                                                style={{ padding: '6px 8px', borderRadius: '6px', background: 'rgba(99,102,241,0.15)', border: '1px solid rgba(99,102,241,0.3)', color: '#a5b4fc', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                                                            >
                                                                <MdPrint size={16} />
                                                            </button>
                                                            <button
                                                                title="Download Report"
                                                                onClick={() => downloadPDFReport(
                                                                    [patient.firstName, patient.lastName].filter(Boolean).join(' '),
                                                                    patient.submittedDate,
                                                                    patient.latestFormData
                                                                )}
                                                                style={{ padding: '6px 8px', borderRadius: '6px', background: 'rgba(0,200,220,0.12)', border: '1px solid rgba(0,200,220,0.25)', color: 'rgba(0,230,255,0.9)', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                                                            >
                                                                <MdDownload size={16} />
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <span style={{ color: T.fgMuted, fontSize: '0.8rem' }}>—</span>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

            </div>
        </div>
    );
};

export default AdminPatientsPage;
