import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { MdAdminPanelSettings, MdPeople, MdQrCode2, MdLogout, MdCheck, MdClose, MdRefresh, MdHistory, MdVerifiedUser } from 'react-icons/md';
import { logout } from '../utils/roleAuth';
import { authFetch } from '../utils/auth';
import sleepalfalogo from '../assets/sleepalfalogo.png';

/* ─── design tokens (shared with DoctorsListPage) ────── */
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

const AdminDashboard = () => {
    const [activeTab, setActiveTab] = useState('qr');
    const [activeSubTab, setActiveSubTab] = useState('initial'); // 'initial' or 'final'
    const [pendingRequests, setPendingRequests] = useState([]);
    const [pendingDoctors, setPendingDoctors] = useState([]);
    const [pendingFinalDoctors, setPendingFinalDoctors] = useState([]);
    const [totalDoctors, setTotalDoctors] = useState(0);
    const [formResponses, setFormResponses] = useState([]);
    const [allDoctors, setAllDoctors] = useState([]);
    const [selectedDoctorFilter, setSelectedDoctorFilter] = useState('all');
    const [loading, setLoading] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [showInputModal, setShowInputModal] = useState(false);
    const [inputModalConfig, setInputModalConfig] = useState({ title: '', message: '', onConfirm: null });
    const [inputValue, setInputValue] = useState('');
    const [logs, setLogs] = useState([]);
    const [patients, setPatients] = useState([]);
    const [showLogoutModal, setShowLogoutModal] = useState(false);
    const navigate = useNavigate();

    const fetchPendingRequests = async () => {
        try {
            const response = await authFetch('/api/admin/pending-requests');
            const data = await response.json();
            if (data.success) setPendingRequests(data.requests);
        } catch (error) { console.error('Error fetching requests:', error); }
    };

    const fetchPendingDoctors = async () => {
        try {
            const response = await authFetch('/api/admin/pending-doctors');
            const data = await response.json();
            if (data.success) setPendingDoctors(data.doctors);
        } catch (error) { console.error('Error fetching pending doctors:', error); }
    };

    const fetchPendingFinalDoctors = async () => {
        try {
            const response = await authFetch('/api/admin/pending-final-doctors');
            const data = await response.json();
            if (data.success) setPendingFinalDoctors(data.doctors);
        } catch (error) { console.error('Error fetching pending final doctors:', error); }
    };

    const fetchTotalDoctors = async () => {
        try {
            const response = await authFetch('/api/admin/doctors');
            const data = await response.json();
            if (data.success) {
            // Count all approved variants
                const approvedCount = data.doctors.filter(d => d.status === 'approved' || d.status === 'fully_approved' || d.status === 'approved_initial' || d.status === 'pending_final_approval').length;
                setTotalDoctors(approvedCount);
                setAllDoctors(data.doctors.filter(d => d.status === 'approved' || d.status === 'fully_approved'));
            }
        } catch (error) {
            console.error('Error fetching total doctors:', error);
        }
    };

    const fetchFormResponses = async () => {
        try {
            const response = await authFetch('/api/responses');
            const data = await response.json();
            if (data.success) {
                setFormResponses(data.responses);
            }
        } catch (error) {
            console.error('Error fetching form responses:', error);
        }
    };

    const fetchLogs = async () => {
        try {
            const response = await authFetch('/api/admin/logs');
            const data = await response.json();
            if (data.success) setLogs(data.logs);
        } catch (error) {
            console.error('Error fetching logs:', error);
        }
    };

    const fetchPatients = async () => {
        try {
            const response = await authFetch('/api/admin/patients');
            const data = await response.json();
            if (data.success) setPatients(data.patients);
        } catch (error) {
            console.error('Error fetching patients:', error);
        }
    };

    const refreshAll = async () => {
        setRefreshing(true);
        await Promise.all([
            fetchPendingRequests(),
            fetchPendingDoctors(),
            fetchPendingFinalDoctors(),
            fetchTotalDoctors(),
            fetchFormResponses(),
            fetchLogs(),
            fetchPatients(),
        ]);
        setRefreshing(false);
    };

    const approveRequest = async (request) => {
        setLoading(true);
        try {
            const body = { doctorId: request.doctorId };
            if (request.type === 'clinic' && request.clinicId) {
                body.clinicId = request.clinicId;
            }
            const response = await authFetch('/api/admin/approve-request', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });
            const data = await response.json();
            if (data.success) {
                fetchPendingRequests();
            } else {
                console.error('Approval failed:', data.message);
            }
        } catch (error) {
            console.error('Error approving request:', error);
        } finally {
            setLoading(false);
        }
    }; const rejectRequest = async (request) => {
        setInputModalConfig({
            title: 'Reject QR Request',
            message: 'Enter rejection reason (optional):',
            onConfirm: async (reason) => {
                setLoading(true);
                try {
                    const body = { doctorId: request.doctorId, reason };
                    if (request.type === 'clinic' && request.clinicId) {
                        body.clinicId = request.clinicId;
                    }
                    const response = await authFetch('/api/admin/reject-request', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(body)
                    });
                    const data = await response.json();
                    if (data.success) {
                        fetchPendingRequests();
                    }
                } catch (error) {
                    console.error('Error rejecting request:', error);
                } finally {
                    setLoading(false);
                }
                setShowInputModal(false);
                setInputValue('');
            }
        });
        setShowInputModal(true);
    }; const approveDoctor = async (doctorId) => {
        setLoading(true);
        try {
            const response = await authFetch('/api/admin/approve-doctor', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ doctorId })
            });
            const data = await response.json();
            if (data.success) {
                fetchPendingDoctors();
            }
        } catch (error) {
            console.error('Error approving doctor:', error);
        } finally {
            setLoading(false);
        }
    }; const rejectDoctor = async (doctorId) => {
        setInputModalConfig({
            title: 'Reject Doctor Registration',
            message: 'Enter rejection reason (optional):',
            onConfirm: async (reason) => {
                setLoading(true);
                try {
                    const response = await authFetch('/api/admin/reject-doctor', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ doctorId, reason })
                    });
                    const data = await response.json();
                    if (data.success) {
                        fetchPendingDoctors();
                    }
                } catch (error) {
                    console.error('Error rejecting doctor:', error);
                } finally {
                    setLoading(false);
                }
                setShowInputModal(false);
                setInputValue('');
            }
        });
        setShowInputModal(true);
    };

    useEffect(() => {
        fetchPendingRequests();
        fetchPendingDoctors();
        fetchPendingFinalDoctors();
        fetchTotalDoctors();
        fetchFormResponses();
        fetchLogs();
        fetchPatients();
        const interval = setInterval(() => {
            fetchPendingRequests();
            fetchPendingDoctors();
            fetchPendingFinalDoctors();
            fetchTotalDoctors();
            fetchFormResponses();
            fetchLogs();
            fetchPatients();
        }, 5000);
        return () => clearInterval(interval);
    }, []);

    const handleLogout = () => setShowLogoutModal(true);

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
                @keyframes adBlobFloat { 0%,100% { transform: translateX(-50%) translateY(0); } 50% { transform: translateX(-50%) translateY(-24px); } }
                @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
                select option { background: #0d0d10; color: #EDEDEF; }
            `}</style>

            {/* Ambient blobs */}
            <div style={{ position: 'fixed', top: '-200px', left: '50%', transform: 'translateX(-50%)', width: '1000px', height: '700px', background: 'radial-gradient(ellipse, rgba(0,200,220,0.18) 0%, transparent 70%)', filter: 'blur(100px)', borderRadius: '100%', pointerEvents: 'none', zIndex: 0, animation: 'adBlobFloat 10s ease-in-out infinite' }} />
            <div style={{ position: 'fixed', bottom: '0', right: '-100px', width: '500px', height: '400px', background: 'radial-gradient(ellipse, rgba(0,200,220,0.08) 0%, transparent 70%)', filter: 'blur(80px)', borderRadius: '100%', pointerEvents: 'none', zIndex: 0 }} />

            <div style={{ position: 'relative', zIndex: 1, padding: '32px 40px', maxWidth: '1600px', margin: '0 auto' }}>

                {/* ── Header ── */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                        <img
                            src={sleepalfalogo}
                            alt="SleepAlfa Logo"
                            style={{ height: '44px', width: 'auto', objectFit: 'contain', filter: 'brightness(1.6) drop-shadow(0 0 8px rgba(0,200,220,0.35))' }}
                        />
                        <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <MdAdminPanelSettings size={22} style={{ color: T.accent }} />
                                <h1 style={{ margin: 0, fontSize: '1.6rem', fontWeight: '700', letterSpacing: '-0.03em', background: 'linear-gradient(to bottom, #fff, rgba(255,255,255,0.7))', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>
                                    Admin Dashboard
                                </h1>
                            </div>
                            <p style={{ margin: '4px 0 0', fontSize: '0.8rem', color: T.fgMuted }}>Manage doctors, approvals, and system settings</p>
                        </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <button
                            onClick={() => navigate('/admin/sleep-coaches')}
                            style={{ padding: '9px 14px', background: 'rgba(0,200,220,0.12)', border: '1px solid rgba(0,200,220,0.35)', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '7px', color: 'rgba(0,230,255,0.95)', fontWeight: '600', fontSize: '0.85rem', fontFamily: "'Inter', system-ui, sans-serif", transition: 'all 0.2s' }}
                            onMouseOver={e => { e.currentTarget.style.background = 'rgba(0,200,220,0.22)'; }}
                            onMouseOut={e => { e.currentTarget.style.background = 'rgba(0,200,220,0.12)'; }}
                        >
                            <MdPeople size={16} /> Sleep Coaches
                        </button>
                        <button
                            onClick={handleLogout}
                            style={{ padding: '9px 18px', background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.25)', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '7px', color: '#f87171', fontWeight: '600', fontSize: '0.85rem', fontFamily: "'Inter', system-ui, sans-serif", transition: 'all 0.2s' }}
                            onMouseOver={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.22)'; e.currentTarget.style.borderColor = 'rgba(239,68,68,0.4)'; }}
                            onMouseOut={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.12)'; e.currentTarget.style.borderColor = 'rgba(239,68,68,0.25)'; }}
                        >
                            <MdLogout size={16} /> Logout
                        </button>
                    </div>
                </div>

                {/* ── Stats ── */}
                <div style={{ ...card, padding: '20px 28px', marginBottom: '24px' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '28px' }}>
                        {[
                            { label: 'Total Doctors', value: totalDoctors, color: T.accent, onClick: () => navigate('/admin/doctors') },
                            { label: 'Form Responses', value: formResponses.length, color: '#34d399', onClick: () => navigate('/admin/responses') },
                            { label: 'Patients', value: patients.length, color: '#c084fc', onClick: () => navigate('/admin/patients') },
                            { label: 'Additional QRs', value: pendingRequests.length, color: '#fbbf24', onClick: () => setActiveTab('qr') },
                            { label: 'Initial Pending', value: pendingDoctors.length, color: 'rgba(0,200,220,0.9)', onClick: () => { setActiveTab('approvals'); setActiveSubTab('initial'); } },
                            { label: 'Final Pending', value: pendingFinalDoctors.length, color: '#a78bfa', onClick: () => { setActiveTab('approvals'); setActiveSubTab('final'); } },
                        ].map(({ label, value, color, onClick }) => (
                            <div key={label} onClick={onClick} style={{ cursor: 'pointer' }}>
                                <p style={{ color: T.fgMuted, fontSize: '0.78rem', margin: '0 0 4px', fontWeight: '500', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{label}</p>
                                <p style={{ fontSize: '2rem', fontWeight: '700', color, margin: 0, letterSpacing: '-0.04em', lineHeight: 1 }}>{value}</p>
                            </div>
                        ))}
                    </div>
                </div>

                {/* ── Tab Navigation ── */}
                <div style={{ display: 'flex', gap: '2px', marginBottom: '24px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                    {[
                        { key: 'qr', icon: <MdQrCode2 size={16} />, label: `Additional QRs${pendingRequests.length > 0 ? ` (${pendingRequests.length})` : ''}` },
                        { key: 'approvals', icon: <MdPeople size={16} />, label: `Doctor Approvals${(pendingDoctors.length + pendingFinalDoctors.length) > 0 ? ` (${pendingDoctors.length + pendingFinalDoctors.length})` : ''}` },
                        { key: 'logs', icon: <MdHistory size={16} />, label: 'Logs' },
                    ].map(tab => (
                        <button
                            key={tab.key}
                            onClick={() => setActiveTab(tab.key)}
                            style={{
                                padding: '10px 20px',
                                background: 'transparent',
                                border: 'none',
                                borderBottom: activeTab === tab.key ? `2px solid ${T.accent}` : '2px solid transparent',
                                color: activeTab === tab.key ? T.fg : T.fgMuted,
                                cursor: 'pointer',
                                fontWeight: '600',
                                fontSize: '0.85rem',
                                fontFamily: "'Inter', system-ui, sans-serif",
                                display: 'flex',
                                alignItems: 'center',
                                gap: '7px',
                                transition: 'all 0.2s',
                            }}
                        >
                            {tab.icon} {tab.label}
                        </button>
                    ))}
                </div>

                {/* ── QR Requests Tab ── */}
                {activeTab === 'qr' && (
                    <div style={{ ...card, padding: '0', overflow: 'hidden' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '18px 24px', borderBottom: '1px solid rgba(255,255,255,0.06)', background: 'rgba(255,255,255,0.02)' }}>
                            <h2 style={{ fontSize: '1rem', color: T.fg, margin: 0, fontWeight: '700', letterSpacing: '-0.02em' }}>
                                Pending Additional QR Requests
                            </h2>
                            <button
                                onClick={refreshAll} disabled={refreshing}
                                style={{ padding: '7px 14px', background: T.surface, border: '1px solid rgba(255,255,255,0.07)', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', color: T.fgMuted, fontSize: '0.8rem', fontWeight: '500', fontFamily: "'Inter', system-ui, sans-serif", transition: 'all 0.2s' }}
                                onMouseOver={e => e.currentTarget.style.background = T.surfaceHover}
                                onMouseOut={e => e.currentTarget.style.background = T.surface}
                            >
                                <MdRefresh size={15} style={{ animation: refreshing ? 'spin 0.7s linear infinite' : 'none' }} /> {refreshing ? 'Refreshing…' : 'Refresh'}
                            </button>
                        </div>

                        {loading && <div style={{ padding: '24px', color: T.fgMuted, fontSize: '0.85rem' }}>Processing…</div>}

                        {pendingRequests.length === 0 ? (
                            <div style={{ textAlign: 'center', padding: '64px 24px', color: T.fgMuted }}>
                                <MdQrCode2 size={48} style={{ opacity: 0.15, display: 'block', margin: '0 auto 16px' }} />
                                <p style={{ fontSize: '0.95rem', margin: 0 }}>No pending requests</p>
                            </div>
                        ) : (
                            <div>
                                {pendingRequests.map((request, i) => (
                                    <div
                                        key={request.id}
                                        style={{
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            alignItems: 'center',
                                            padding: '16px 24px',
                                            borderBottom: i < pendingRequests.length - 1 ? '1px solid rgba(255,255,255,0.04)' : 'none',
                                            transition: 'background 0.15s',
                                        }}
                                        onMouseOver={e => e.currentTarget.style.background = 'rgba(255,255,255,0.025)'}
                                        onMouseOut={e => e.currentTarget.style.background = 'transparent'}
                                    >
                                        <div>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '4px' }}>
                                                <span style={{ color: T.fg, fontWeight: '600', fontSize: '0.9rem' }}>{request.doctorName}</span>
                                                {request.type === 'clinic' && (
                                                    <span style={{ fontSize: '0.68rem', padding: '2px 8px', borderRadius: '99px', background: 'rgba(0,200,220,0.12)', color: 'rgba(0,230,255,0.9)', fontWeight: 600, border: '1px solid rgba(0,200,220,0.25)' }}>
                                                        Clinic QR
                                                    </span>
                                                )}
                                            </div>
                                            {request.type === 'clinic' && (
                                                <p style={{ margin: '2px 0', color: T.fg, fontSize: '0.85rem', fontWeight: 500 }}>
                                                    {request.clinicName} — {request.location}
                                                </p>
                                            )}
                                            <p style={{ margin: '2px 0 0', color: T.fgMuted, fontSize: '0.78rem' }}>
                                                {new Date(request.requestedAt).toLocaleDateString('en-GB')} · {new Date(request.requestedAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
                                            </p>
                                        </div>
                                        <div style={{ display: 'flex', gap: '8px' }}>
                                            <button
                                                onClick={() => approveRequest(request)}
                                                disabled={loading}
                                                style={{ padding: '7px 16px', background: 'rgba(16,185,129,0.12)', color: '#34d399', border: '1px solid rgba(16,185,129,0.25)', borderRadius: '7px', cursor: loading ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: '5px', fontWeight: '600', fontSize: '0.8rem', opacity: loading ? 0.5 : 1, fontFamily: "'Inter', system-ui, sans-serif", transition: 'all 0.2s' }}
                                                onMouseOver={e => { if (!loading) { e.currentTarget.style.background = 'rgba(16,185,129,0.22)'; } }}
                                                onMouseOut={e => { e.currentTarget.style.background = 'rgba(16,185,129,0.12)'; }}
                                            >
                                                <MdCheck size={16} /> Approve
                                            </button>
                                            <button
                                                onClick={() => rejectRequest(request)}
                                                disabled={loading}
                                                style={{ padding: '7px 16px', background: 'rgba(239,68,68,0.12)', color: '#f87171', border: '1px solid rgba(239,68,68,0.25)', borderRadius: '7px', cursor: loading ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: '5px', fontWeight: '600', fontSize: '0.8rem', opacity: loading ? 0.5 : 1, fontFamily: "'Inter', system-ui, sans-serif", transition: 'all 0.2s' }}
                                                onMouseOver={e => { if (!loading) { e.currentTarget.style.background = 'rgba(239,68,68,0.22)'; } }}
                                                onMouseOut={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.12)'; }}
                                            >
                                                <MdClose size={16} /> Reject
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* ── Doctor Approvals (Consolidated) ── */}
                {activeTab === 'approvals' && (
                    <div style={{ ...card, padding: '0', overflow: 'hidden' }}>
                        {/* Sub-navigation for Approvals */}
                        <div style={{ display: 'flex', borderBottom: '1px solid rgba(255,255,255,0.06)', background: 'rgba(255,255,255,0.01)' }}>
                            <button
                                onClick={() => setActiveSubTab('initial')}
                                style={{
                                    flex: 1, padding: '14px', background: 'transparent', border: 'none',
                                    borderBottom: activeSubTab === 'initial' ? `2px solid ${T.accent}` : '2px solid transparent',
                                    color: activeSubTab === 'initial' ? T.fg : T.fgMuted,
                                    cursor: 'pointer', fontWeight: '600', fontSize: '0.82rem', transition: 'all 0.2s',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px'
                                }}
                            >
                                <span style={{ width: '20px', height: '20px', borderRadius: '50%', background: activeSubTab === 'initial' ? T.accent : T.surface, color: activeSubTab === 'initial' ? T.bg : T.fgMuted, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem' }}>1</span>
                                Step 1: Initial Review {pendingDoctors.length > 0 && <span style={{ fontSize: '0.7rem', background: T.accent, color: T.bg, padding: '1px 6px', borderRadius: '10px' }}>{pendingDoctors.length}</span>}
                            </button>
                            <button
                                onClick={() => setActiveSubTab('final')}
                                style={{
                                    flex: 1, padding: '14px', background: 'transparent', border: 'none',
                                    borderBottom: activeSubTab === 'final' ? `2px solid ${T.accent}` : '2px solid transparent',
                                    color: activeSubTab === 'final' ? T.fg : T.fgMuted,
                                    cursor: 'pointer', fontWeight: '600', fontSize: '0.82rem', transition: 'all 0.2s',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px'
                                }}
                            >
                                <span style={{ width: '20px', height: '20px', borderRadius: '50%', background: activeSubTab === 'final' ? T.accent : T.surface, color: activeSubTab === 'final' ? T.bg : T.fgMuted, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem' }}>2</span>
                                Step 2: Final Registry {pendingFinalDoctors.length > 0 && <span style={{ fontSize: '0.7rem', background: '#a78bfa', color: '#fff', padding: '1px 6px', borderRadius: '10px' }}>{pendingFinalDoctors.length}</span>}
                            </button>
                        </div>

                        {/* Step 1: Initial Approvals Content */}
                        {activeSubTab === 'initial' && (
                            <>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '18px 24px', borderBottom: '1px solid rgba(255,255,255,0.06)', background: 'rgba(255,255,255,0.02)' }}>
                                    <div>
                                        <h2 style={{ fontSize: '1rem', color: T.fg, margin: '0 0 2px', fontWeight: '700' }}>Pending Initial Review</h2>
                                        <p style={{ margin: 0, fontSize: '0.75rem', color: T.fgMuted }}>Basic information submitted by new doctors</p>
                                    </div>
                                    <button
                                        onClick={refreshAll} disabled={refreshing}
                                        style={{ padding: '7px 14px', background: T.surface, border: '1px solid rgba(255,255,255,0.07)', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', color: T.fgMuted, fontSize: '0.8rem', fontWeight: '500', transition: 'all 0.2s' }}
                                    >
                                        <MdRefresh size={15} style={{ animation: refreshing ? 'spin 0.7s linear infinite' : 'none' }} /> {refreshing ? 'Refreshing…' : 'Refresh'}
                                    </button>
                                </div>
                                {loading && <div style={{ padding: '24px', color: T.fgMuted, fontSize: '0.85rem' }}>Processing…</div>}
                                {pendingDoctors.length === 0 ? (
                                    <div style={{ textAlign: 'center', padding: '64px 24px', color: T.fgMuted }}>
                                        <MdPeople size={48} style={{ opacity: 0.15, display: 'block', margin: '0 auto 16px' }} />
                                        <p style={{ fontSize: '0.95rem', margin: 0 }}>No pending initial registrations</p>
                                    </div>
                                ) : (
                                    <div>
                                        {pendingDoctors.map((doctor, i) => (
                                            <div
                                                key={doctor.id}
                                                style={{
                                                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                                    padding: '16px 24px',
                                                    borderBottom: i < pendingDoctors.length - 1 ? '1px solid rgba(255,255,255,0.04)' : 'none',
                                                    transition: 'background 0.15s',
                                                }}
                                                onMouseOver={e => e.currentTarget.style.background = 'rgba(255,255,255,0.025)'}
                                                onMouseOut={e => e.currentTarget.style.background = 'transparent'}
                                            >
                                                <div>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                                                        <p style={{ margin: 0, color: T.fg, fontWeight: '600', fontSize: '0.9rem' }}>
                                                            Dr. {doctor.firstName} {doctor.middleName} {doctor.lastName}
                                                        </p>
                                                        <span style={{ fontSize: '0.65rem', padding: '2px 8px', borderRadius: '99px', background: 'rgba(0,200,220,0.12)', color: 'rgba(0,230,255,0.9)', border: '1px solid rgba(0,200,220,0.25)', fontWeight: 600 }}>Basic Info Review</span>
                                                    </div>
                                                    <p style={{ margin: '2px 0', color: T.fgMuted, fontSize: '0.82rem' }}>{doctor.email} · {doctor.phoneNumber}</p>
                                                    <p style={{ margin: '2px 0', color: T.fgMuted, fontSize: '0.82rem' }}>@{doctor.username}</p>
                                                    <p style={{ margin: '6px 0 0', color: T.fgMuted, fontSize: '0.75rem' }}>
                                                        {new Date(doctor.createdAt).toLocaleDateString('en-GB')} · {new Date(doctor.createdAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
                                                    </p>
                                                </div>
                                                <div style={{ display: 'flex', gap: '8px' }}>
                                                    <button
                                                        onClick={() => approveDoctor(doctor.id)}
                                                        disabled={loading}
                                                        style={{ padding: '7px 16px', background: 'rgba(16,185,129,0.12)', color: '#34d399', border: '1px solid rgba(16,185,129,0.25)', borderRadius: '7px', cursor: loading ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: '5px', fontWeight: '600', fontSize: '0.8rem', opacity: loading ? 0.5 : 1, transition: 'all 0.2s' }}
                                                    >
                                                        <MdCheck size={16} /> Approve Step 1
                                                    </button>
                                                    <button
                                                        onClick={() => rejectDoctor(doctor.id)}
                                                        disabled={loading}
                                                        style={{ padding: '7px 16px', background: 'rgba(245,158,11,0.12)', color: '#fbbf24', border: '1px solid rgba(245,158,11,0.25)', borderRadius: '7px', cursor: loading ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: '5px', fontWeight: '600', fontSize: '0.8rem', opacity: loading ? 0.5 : 1, transition: 'all 0.2s' }}
                                                    >
                                                        <MdClose size={16} /> Reject
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </>
                        )}

                        {/* Step 2: Final Approvals Content */}
                        {activeSubTab === 'final' && (
                            <>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '18px 24px', borderBottom: '1px solid rgba(255,255,255,0.06)', background: 'rgba(255,255,255,0.02)' }}>
                                    <div>
                                        <h2 style={{ fontSize: '1rem', color: T.fg, margin: '0 0 2px', fontWeight: '700' }}>Pending Final Approvals</h2>
                                        <p style={{ margin: 0, fontSize: '0.75rem', color: T.fgMuted }}>Doctors who completed their profile — approve to grant full access & issue QR</p>
                                    </div>
                                    <button
                                        onClick={refreshAll} disabled={refreshing}
                                        style={{ padding: '7px 14px', background: T.surface, border: '1px solid rgba(255,255,255,0.07)', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', color: T.fgMuted, fontSize: '0.8rem', fontWeight: '500', transition: 'all 0.2s' }}
                                    >
                                        <MdRefresh size={15} style={{ animation: refreshing ? 'spin 0.7s linear infinite' : 'none' }} /> {refreshing ? 'Refreshing…' : 'Refresh'}
                                    </button>
                                </div>
                                {loading && <div style={{ padding: '24px', color: T.fgMuted, fontSize: '0.85rem' }}>Processing…</div>}
                                {pendingFinalDoctors.length === 0 ? (
                                    <div style={{ textAlign: 'center', padding: '64px 24px', color: T.fgMuted }}>
                                        <MdVerifiedUser size={48} style={{ opacity: 0.15, display: 'block', margin: '0 auto 16px' }} />
                                        <p style={{ fontSize: '0.95rem', margin: 0 }}>No pending final approvals</p>
                                    </div>
                                ) : (
                                    <div>
                                        {pendingFinalDoctors.map((doctor, i) => {
                                            const clinic = doctor.clinics?.[0];
                                            return (
                                                <div
                                                    key={doctor.id}
                                                    style={{
                                                        display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start',
                                                        padding: '16px 24px',
                                                        borderBottom: i < pendingFinalDoctors.length - 1 ? '1px solid rgba(255,255,255,0.04)' : 'none',
                                                        transition: 'background 0.15s', gap: '16px',
                                                    }}
                                                    onMouseOver={e => e.currentTarget.style.background = 'rgba(255,255,255,0.025)'}
                                                    onMouseOut={e => e.currentTarget.style.background = 'transparent'}
                                                >
                                                    <div style={{ flex: 1 }}>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                                                            <p style={{ margin: 0, color: T.fg, fontWeight: '600', fontSize: '0.9rem' }}>
                                                                Dr. {doctor.firstName} {doctor.middleName} {doctor.lastName}
                                                            </p>
                                                            <span style={{ fontSize: '0.65rem', padding: '2px 8px', borderRadius: '99px', background: 'rgba(167,139,250,0.12)', color: '#a78bfa', border: '1px solid rgba(167,139,250,0.25)', fontWeight: 600 }}>Profile Review</span>
                                                        </div>
                                                        <p style={{ margin: '2px 0', color: T.fgMuted, fontSize: '0.82rem' }}>{doctor.email} · {doctor.phoneNumber}</p>
                                                        <div style={{ display: 'flex', gap: '16px', marginTop: '6px', flexWrap: 'wrap' }}>
                                                            <span style={{ fontSize: '0.78rem', color: T.fgMuted }}>Age: <span style={{ color: T.fg }}>{doctor.age}</span></span>
                                                            <span style={{ fontSize: '0.78rem', color: T.fgMuted }}>Gender: <span style={{ color: T.fg }}>{doctor.gender}</span></span>
                                                            {clinic && <span style={{ fontSize: '0.78rem', color: T.fgMuted }}>Clinic: <span style={{ color: T.fg }}>{clinic.clinicName}</span></span>}
                                                            <span style={{ fontSize: '0.78rem', color: T.fgMuted }}>Location: <span style={{ color: T.fg }}>{doctor.hospitalLocation}</span></span>
                                                        </div>
                                                        <p style={{ margin: '6px 0 0', color: T.fgMuted, fontSize: '0.75rem' }}>
                                                            Submitted {new Date(doctor.createdAt).toLocaleDateString('en-GB')}
                                                        </p>
                                                    </div>
                                                    <div style={{ display: 'flex', gap: '8px', flexShrink: 0 }}>
                                                        <button
                                                            onClick={() => approveDoctor(doctor.id)}
                                                            disabled={loading}
                                                            style={{ padding: '7px 16px', background: 'rgba(16,185,129,0.12)', color: '#34d399', border: '1px solid rgba(16,185,129,0.25)', borderRadius: '7px', cursor: loading ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: '5px', fontWeight: '600', fontSize: '0.8rem', opacity: loading ? 0.5 : 1, transition: 'all 0.2s' }}
                                                        >
                                                            <MdCheck size={16} /> Approve & Issue QR
                                                        </button>
                                                        <button
                                                            onClick={() => rejectDoctor(doctor.id)}
                                                            disabled={loading}
                                                            style={{ padding: '7px 16px', background: 'rgba(239,68,68,0.12)', color: '#f87171', border: '1px solid rgba(239,68,68,0.25)', borderRadius: '7px', cursor: loading ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: '5px', fontWeight: '600', fontSize: '0.8rem', opacity: loading ? 0.5 : 1, transition: 'all 0.2s' }}
                                                        >
                                                            <MdClose size={16} /> Send Back
                                                        </button>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                )}

                {/* ── Logs Tab ── */}
                {activeTab === 'logs' && (
                    <div style={{ ...card, padding: '0', overflow: 'hidden' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '18px 24px', borderBottom: '1px solid rgba(255,255,255,0.06)', background: 'rgba(255,255,255,0.02)' }}>
                            <h2 style={{ fontSize: '1rem', color: T.fg, margin: 0, fontWeight: '700', letterSpacing: '-0.02em' }}>
                                Admin Action Logs
                            </h2>
                            <button
                                onClick={refreshAll} disabled={refreshing}
                                style={{ padding: '7px 14px', background: T.surface, border: '1px solid rgba(255,255,255,0.07)', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', color: T.fgMuted, fontSize: '0.8rem', fontWeight: '500', fontFamily: "'Inter', system-ui, sans-serif", transition: 'all 0.2s' }}
                                onMouseOver={e => e.currentTarget.style.background = T.surfaceHover}
                                onMouseOut={e => e.currentTarget.style.background = T.surface}
                            >
                                <MdRefresh size={15} style={{ animation: refreshing ? 'spin 0.7s linear infinite' : 'none' }} /> {refreshing ? 'Refreshing…' : 'Refresh'}
                            </button>
                        </div>
                        {logs.length === 0 ? (
                            <div style={{ textAlign: 'center', padding: '64px 24px', color: T.fgMuted }}>
                                <MdHistory size={48} style={{ opacity: 0.15, display: 'block', margin: '0 auto 16px' }} />
                                <p style={{ fontSize: '0.95rem', margin: 0 }}>No actions logged yet</p>
                            </div>
                        ) : (
                            <div>
                                {logs.map((log, i) => {
                                    const colors = {
                                        qr_approve: { bg: 'rgba(16,185,129,0.12)', text: '#34d399', label: 'QR Approved' },
                                        qr_reject: { bg: 'rgba(239,68,68,0.12)', text: '#f87171', label: 'QR Rejected' },
                                        qr_revoke: { bg: 'rgba(245,158,11,0.12)', text: '#fbbf24', label: 'QR Revoked' },
                                        clinic_revoke: { bg: 'rgba(245,158,11,0.12)', text: '#fbbf24', label: 'Clinic Revoked' },
                                        doctor_initial_approve: { bg: 'rgba(0,200,220,0.12)', text: 'rgba(0,230,255,0.9)', label: 'Initial Approved' },
                                        doctor_final_approve: { bg: 'rgba(16,185,129,0.12)', text: '#34d399', label: 'Fully Approved' },
                                        doctor_approve: { bg: 'rgba(0,200,220,0.12)', text: 'rgba(0,230,255,0.9)', label: 'Doctor Approved' },
                                        doctor_reject: { bg: 'rgba(239,68,68,0.12)', text: '#f87171', label: 'Doctor Rejected' },
                                        doctor_final_reject: { bg: 'rgba(245,158,11,0.12)', text: '#fbbf24', label: 'Profile Sent Back' },
                                        doctor_delete: { bg: 'rgba(168,85,247,0.12)', text: '#c084fc', label: 'Doctor Deleted' },
                                    };
                                    const c = colors[log.action] || { bg: T.surface, text: T.fgMuted, label: log.action };
                                    return (
                                        <div key={log.id} style={{
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            alignItems: 'center',
                                            padding: '14px 24px',
                                            borderBottom: i < logs.length - 1 ? '1px solid rgba(255,255,255,0.04)' : 'none',
                                            gap: '16px',
                                            flexWrap: 'wrap',
                                            transition: 'background 0.15s',
                                        }}
                                            onMouseOver={e => e.currentTarget.style.background = 'rgba(255,255,255,0.025)'}
                                            onMouseOut={e => e.currentTarget.style.background = 'transparent'}
                                        >
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: 0 }}>
                                                <span style={{ padding: '3px 10px', borderRadius: '99px', fontSize: '0.7rem', fontWeight: '700', background: c.bg, color: c.text, border: `1px solid ${c.text}25`, whiteSpace: 'nowrap' }}>{c.label}</span>
                                                <span style={{ fontWeight: '500', color: T.fg, fontSize: '0.85rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                    {log.doctorName || log.doctorId}
                                                </span>
                                                {log.clinicName && (
                                                    <span style={{ color: T.fgMuted, fontSize: '0.78rem' }}>— {log.clinicName}</span>
                                                )}
                                                {log.reason && log.reason !== 'No reason provided' && (
                                                    <span style={{ color: T.fgMuted, fontSize: '0.72rem', fontStyle: 'italic' }}>"{log.reason}"</span>
                                                )}
                                            </div>
                                            <span style={{ fontSize: '0.72rem', color: T.fgMuted, whiteSpace: 'nowrap' }}>
                                                {new Date(log.timestamp).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* ── Logout Confirmation Modal ── */}
            {showLogoutModal && (
                <div
                    onClick={() => setShowLogoutModal(false)}
                    style={{ position: 'fixed', inset: 0, background: 'rgba(2,2,3,0.82)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000, backdropFilter: 'blur(8px)' }}
                >
                    <div onClick={(e) => e.stopPropagation()} style={{ ...card, padding: '32px', maxWidth: '420px', width: '90%' }}>
                        <h2 style={{ margin: '0 0 12px', color: T.fg, fontSize: '1.25rem', fontWeight: '700', letterSpacing: '-0.02em' }}>
                            Are you sure you want to logout?
                        </h2>
                        <p style={{ margin: '0 0 24px', color: T.fgMuted, fontSize: '0.9rem', lineHeight: '1.5' }}>
                            You will be redirected to the login page.
                        </p>
                        <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                            <button
                                onClick={() => setShowLogoutModal(false)}
                                style={{ padding: '9px 22px', background: T.surface, color: T.fg, border: '1px solid rgba(255,255,255,0.07)', borderRadius: '8px', cursor: 'pointer', fontWeight: '600', fontSize: '0.875rem', fontFamily: "'Inter', system-ui, sans-serif" }}
                            >
                                Cancel
                            </button>
                            <button
                                onClick={() => { logout(); navigate('/'); }}
                                style={{ padding: '9px 22px', background: '#ef4444', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: '600', fontSize: '0.875rem', fontFamily: "'Inter', system-ui, sans-serif", boxShadow: '0 0 0 1px rgba(239,68,68,0.5), 0 4px 12px rgba(239,68,68,0.3)' }}
                            >
                                Yes, Logout
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Input Modal ── */}
            {showInputModal && (
                <div
                    onClick={() => { setShowInputModal(false); setInputValue(''); }}
                    style={{ position: 'fixed', inset: 0, background: 'rgba(2,2,3,0.82)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)' }}
                >
                    <div onClick={(e) => e.stopPropagation()} style={{ ...card, padding: '32px', maxWidth: '500px', width: '90%' }}>
                        <h2 style={{ margin: '0 0 12px', color: T.fg, fontSize: '1.25rem', fontWeight: '700', letterSpacing: '-0.02em' }}>
                            {inputModalConfig.title}
                        </h2>
                        <p style={{ margin: '0 0 16px', color: T.fgMuted, fontSize: '0.9rem', lineHeight: '1.5' }}>
                            {inputModalConfig.message}
                        </p>
                        <input
                            type="text"
                            value={inputValue}
                            onChange={(e) => setInputValue(e.target.value)}
                            placeholder="Enter reason..."
                            autoFocus
                            style={{
                                width: '100%', padding: '12px', marginBottom: '24px',
                                border: '1px solid rgba(255,255,255,0.08)', borderRadius: '8px',
                                background: 'rgba(255,255,255,0.03)', color: T.fg,
                                fontSize: '0.875rem', outline: 'none', boxSizing: 'border-box',
                                fontFamily: "'Inter', system-ui, sans-serif",
                            }}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') inputModalConfig.onConfirm(inputValue);
                                else if (e.key === 'Escape') { setShowInputModal(false); setInputValue(''); }
                            }}
                        />
                        <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                            <button
                                onClick={() => { setShowInputModal(false); setInputValue(''); }}
                                style={{ padding: '9px 22px', background: T.surface, color: T.fg, border: '1px solid rgba(255,255,255,0.07)', borderRadius: '8px', cursor: 'pointer', fontWeight: '600', fontSize: '0.875rem', fontFamily: "'Inter', system-ui, sans-serif" }}
                            >
                                Cancel
                            </button>
                            <button
                                onClick={() => inputModalConfig.onConfirm(inputValue)}
                                style={{ padding: '9px 22px', background: 'rgba(245,158,11,0.15)', color: '#fbbf24', border: '1px solid rgba(245,158,11,0.3)', borderRadius: '8px', cursor: 'pointer', fontWeight: '600', fontSize: '0.875rem', fontFamily: "'Inter', system-ui, sans-serif" }}
                            >
                                Submit
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AdminDashboard;
