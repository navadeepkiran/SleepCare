import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { MdArrowBack, MdPerson, MdOpenInNew } from 'react-icons/md';
import { authFetch } from '../utils/auth';
import { printPDFReport, downloadPDFReport } from '../utils/pdfGenerator';

const T = {
    bg: '#050506',
    bgElevated: '#0a0a0c',
    surface: 'linear-gradient(to bottom, rgba(255,255,255,0.07), rgba(255,255,255,0.02))',
    border: 'rgba(255,255,255,0.06)',
    borderHover: 'rgba(255,255,255,0.10)',
    fg: '#EDEDEF',
    fgMuted: '#8A8F98',
    accent: 'rgba(0,200,220,0.9)',
    accentLight: 'rgba(0,230,255,0.9)',
    card: {
        background: 'linear-gradient(to bottom, rgba(255,255,255,0.07), rgba(255,255,255,0.02))',
        border: '1px solid rgba(255,255,255,0.06)',
        borderRadius: '14px',
        boxShadow: '0 0 0 1px rgba(255,255,255,0.06), 0 4px 24px rgba(0,0,0,0.4)',
    },
};

const PatientResponsesPage = () => {
    const [patient, setPatient] = useState(null);
    const [responses, setResponses] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const { patientId } = useParams();
    const navigate = useNavigate();
    const doctorId = localStorage.getItem('userId');

    useEffect(() => {
        if (!doctorId || !patientId) {
            setError('Missing required information');
            return;
        }

        setLoading(true);
        authFetch(`/api/doctors/${doctorId}/patients/${patientId}/responses`)
            .then(r => r.json())
            .then(data => {
                if (data.success) {
                    setPatient(data.patient);
                    setResponses(data.responses);
                } else {
                    setError(data.error || 'Failed to load patient responses');
                }
            })
            .catch(err => {
                setError('Access denied or failed to load patient responses');
                console.error(err);
            })
            .finally(() => setLoading(false));
    }, [doctorId, patientId]);

    const renderFormData = (formData) => {
        if (!formData || typeof formData !== 'object') return null;

        return (
            <div style={{ display: 'grid', gap: '8px', marginTop: '16px' }}>
                {Object.entries(formData).map(([key, value]) => (
                    <div key={key} style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        padding: '10px 14px',
                        background: 'rgba(255,255,255,0.04)',
                        borderRadius: '8px',
                        border: '1px solid rgba(255,255,255,0.05)',
                        gap: '12px',
                    }}>
                        <span style={{
                            fontWeight: '600',
                            color: T.fgMuted,
                            fontSize: '0.8rem',
                            minWidth: '160px',
                            paddingTop: '1px',
                            flexShrink: 0,
                        }}>
                            {key.replace(/([A-Z])/g, ' $1').replace(/^./, s => s.toUpperCase())}
                        </span>
                        <span style={{ color: T.fg, fontSize: '0.875rem', wordBreak: 'break-word' }}>
                            {typeof value === 'object' ? JSON.stringify(value) : String(value)}
                        </span>
                    </div>
                ))}
            </div>
        );
    };

    return (
        <div style={{
            minHeight: '100vh',
            background: T.bg,
            fontFamily: "'Inter', system-ui, sans-serif",
            padding: '32px 40px',
        }}>
            <div style={{ maxWidth: '960px', margin: '0 auto' }}>

                {/* Header */}
                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '16px',
                    marginBottom: '32px',
                }}>
                    <button
                        onClick={() => navigate('/doctor/responses')}
                        style={{
                            padding: '10px',
                            background: 'rgba(255,255,255,0.05)',
                            border: '1px solid rgba(255,255,255,0.08)',
                            borderRadius: '10px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            color: T.fgMuted,
                            transition: 'all 0.15s',
                            flexShrink: 0,
                        }}
                        onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.09)'; e.currentTarget.style.color = T.fg; }}
                        onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.05)'; e.currentTarget.style.color = T.fgMuted; }}
                    >
                        <MdArrowBack size={20} />
                    </button>
                    <div>
                        <h1 style={{
                            fontSize: '1.5rem',
                            fontWeight: '700',
                            color: T.fg,
                            margin: '0 0 4px 0',
                            letterSpacing: '-0.03em',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '10px',
                        }}>
                            <MdPerson size={24} style={{ color: T.accentLight }} /> Patient Response History
                        </h1>
                        {patient && (
                            <p style={{ color: T.fgMuted, margin: 0, fontSize: '0.875rem' }}>
                                {[patient.firstName, patient.middleName, patient.lastName].filter(Boolean).join(' ')}
                                {patient.email && <> &middot; {patient.email}</>}
                                {patient.phoneNumber && <> &middot; {patient.phoneNumber}</>}
                            </p>
                        )}
                    </div>
                </div>

                {/* Loading */}
                {loading && (
                    <div style={{ textAlign: 'center', padding: '48px', color: T.fgMuted }}>
                        Loading...
                    </div>
                )}

                {/* Error */}
                {error && (
                    <div style={{
                        padding: '16px 20px',
                        background: 'rgba(239, 68, 68, 0.12)',
                        border: '1px solid rgba(239, 68, 68, 0.25)',
                        color: '#f87171',
                        borderRadius: '12px',
                        marginBottom: '24px',
                        fontSize: '0.875rem',
                    }}>
                        {error}
                    </div>
                )}

                {/* Empty State */}
                {!loading && !error && responses.length === 0 && (
                    <div style={{
                        ...T.card,
                        padding: '48px 24px',
                        textAlign: 'center',
                        color: T.fgMuted,
                    }}>
                        <p style={{ fontSize: '1.05rem', margin: 0 }}>No responses found for this patient</p>
                    </div>
                )}

                {/* Responses List */}
                {!loading && !error && responses.length > 0 && (
                    <div>
                        <h2 style={{ fontSize: '1rem', fontWeight: '700', color: T.fg, marginBottom: '16px', letterSpacing: '-0.01em' }}>
                            Form Responses
                            <span style={{ marginLeft: '8px', fontSize: '0.8rem', fontWeight: '500', color: T.fgMuted }}>({responses.length})</span>
                        </h2>
                        <div style={{ display: 'grid', gap: '14px' }}>
                            {responses.map((response, idx) => (
                                <div key={response.id} style={{ ...T.card, padding: '20px 24px', transition: 'box-shadow 0.2s' }}>
                                    <div style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        marginBottom: '12px',
                                        paddingBottom: '12px',
                                        borderBottom: '1px solid rgba(255,255,255,0.06)',
                                    }}>
                                        <h3 style={{ fontSize: '0.95rem', color: T.fg, margin: 0, fontWeight: '700' }}>
                                            Response #{responses.length - idx}
                                        </h3>
                                        <span style={{ color: T.fgMuted, fontSize: '0.8rem' }}>
                                            {new Date(response.submittedAt).toLocaleString()}
                                        </span>
                                    </div>
                                    {renderFormData(response.formData)}
                                    <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                                        <button
                                            onClick={async (e) => {
                                                const btn = e.currentTarget;
                                                btn.disabled = true; btn.textContent = 'Loading…';
                                                try {
                                                    const pName = response.formData?.firstName ? `${response.formData.firstName} ${response.formData.lastName || ''}`.trim() : 'Patient Report';
                                                    await printPDFReport(pName, response.submittedAt || response.date || new Date().toISOString(), response.formData || {});
                                                } catch { alert('Print failed. Please try again.'); }
                                                finally { btn.disabled = false; btn.innerHTML = '🖨️ Print Report'; }
                                            }}
                                            style={{
                                                display: 'inline-flex', alignItems: 'center', gap: '6px',
                                                padding: '8px 16px',
                                                background: 'rgba(100,116,139,0.1)', color: '#94a3b8',
                                                border: '1px solid rgba(100,116,139,0.2)',
                                                borderRadius: '8px', cursor: 'pointer',
                                                fontSize: '0.8rem', fontWeight: '600',
                                            }}
                                        >
                                            🖨️ Print Report
                                        </button>
                                        <button
                                            onClick={async (e) => {
                                                const pName = response.formData?.firstName ? `${response.formData.firstName} ${response.formData.lastName || ''}`.trim() : 'Patient Report';
                                                const btn = e.currentTarget;
                                                btn.disabled = true; btn.textContent = 'Generating…';
                                                try {
                                                    await downloadPDFReport(pName, response.submittedAt || response.date || new Date().toISOString(), response.formData || {});
                                                } catch { alert('PDF generation failed. Please try Print instead.'); }
                                                finally { btn.disabled = false; btn.innerHTML = '⬇️ Download Report'; }
                                            }}
                                            style={{
                                                display: 'inline-flex', alignItems: 'center', gap: '6px',
                                                padding: '8px 16px',
                                                background: 'rgba(16,185,129,0.1)', color: '#34d399',
                                                border: '1px solid rgba(16,185,129,0.2)',
                                                borderRadius: '8px', cursor: 'pointer',
                                                fontSize: '0.8rem', fontWeight: '600',
                                            }}
                                        >
                                            ⬇️ Download Report
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default PatientResponsesPage;
