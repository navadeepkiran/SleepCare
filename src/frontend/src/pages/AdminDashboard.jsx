import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { MdAdminPanelSettings, MdPeople, MdQrCode2, MdLogout, MdCheck, MdClose, MdRefresh, MdAssignment, MdHistory } from 'react-icons/md';
import { logout } from '../utils/roleAuth';
import sleepalfalogo from '../assets/sleepalfalogo.png';

const AdminDashboard = () => {
    const [darkMode, setDarkMode] = useState(false);
    const [activeTab, setActiveTab] = useState('qr'); // 'qr' or 'doctors'
    const [pendingRequests, setPendingRequests] = useState([]);
    const [pendingDoctors, setPendingDoctors] = useState([]);
    const [totalDoctors, setTotalDoctors] = useState(0);
    const [formResponses, setFormResponses] = useState([]);
    const [allDoctors, setAllDoctors] = useState([]);
    const [selectedDoctorFilter, setSelectedDoctorFilter] = useState('all');
    const [loading, setLoading] = useState(false);
    const [showInputModal, setShowInputModal] = useState(false);
    const [inputModalConfig, setInputModalConfig] = useState({ title: '', message: '', onConfirm: null });
    const [inputValue, setInputValue] = useState('');
    const [logs, setLogs] = useState([]);
    const [showLogoutModal, setShowLogoutModal] = useState(false);
    const navigate = useNavigate(); const fetchPendingRequests = async () => {
        try {
            const response = await fetch('/api/admin/pending-requests');
            const data = await response.json();
            if (data.success) {
                setPendingRequests(data.requests);
            }
        } catch (error) {
            console.error('Error fetching requests:', error);
        }
    }; const fetchPendingDoctors = async () => {
        try {
            const response = await fetch('/api/admin/pending-doctors');
            const data = await response.json();
            if (data.success) {
                setPendingDoctors(data.doctors);
            }
        } catch (error) {
            console.error('Error fetching pending doctors:', error);
        }
    };

    const fetchTotalDoctors = async () => {
        try {
            const response = await fetch('/api/admin/doctors');
            const data = await response.json();
            if (data.success) {
                // Only count approved doctors
                const approvedCount = data.doctors.filter(d => d.status === 'approved').length;
                setTotalDoctors(approvedCount);
                setAllDoctors(data.doctors.filter(d => d.status === 'approved'));
            }
        } catch (error) {
            console.error('Error fetching total doctors:', error);
        }
    };

    const fetchFormResponses = async () => {
        try {
            const response = await fetch('/api/responses');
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
            const response = await fetch('/api/admin/logs');
            const data = await response.json();
            if (data.success) setLogs(data.logs);
        } catch (error) {
            console.error('Error fetching logs:', error);
        }
    }; const approveRequest = async (request) => {
        setLoading(true);
        try {
            const body = { doctorId: request.doctorId };
            if (request.type === 'clinic' && request.clinicId) {
                body.clinicId = request.clinicId;
            }
            const response = await fetch('/api/admin/approve-request', {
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
                    const response = await fetch('/api/admin/reject-request', {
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
            const response = await fetch('/api/admin/approve-doctor', {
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
                    const response = await fetch('/api/admin/reject-doctor', {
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
        fetchTotalDoctors();
        fetchFormResponses();
        fetchLogs();
        const interval = setInterval(() => {
            fetchPendingRequests();
            fetchPendingDoctors();
            fetchTotalDoctors();
            fetchFormResponses();
            fetchLogs();
        }, 5000);
        return () => clearInterval(interval);
    }, []);

    const handleLogout = () => setShowLogoutModal(true);

    return (
        <div className={`app ${darkMode ? 'dark' : ''}`} style={{
            minHeight: '100vh',
            width: '100vw',
            background: darkMode ? '#0f172a' : '#f8fafc'
        }}>
            <div style={{
                background: darkMode ? '#1e293b' : '#fff',
                minHeight: '100vh',
                width: '100%',
                padding: '40px'
            }}>
                <div style={{
                    width: '100%',
                    maxWidth: '1600px',
                    margin: '0 auto'
                }}>                    {/* Header */}
                    <div style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: '40px',
                        padding: '20px',
                        background: darkMode ? '#0f172a' : '#f8fafc',
                        borderRadius: '16px'
                    }}>
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '20px'
                        }}>
                            <img 
                                src={sleepalfalogo} 
                                alt="SleepAlfa Logo" 
                                style={{
                                    height: '60px',
                                    width: 'auto',
                                    objectFit: 'contain'
                                }}
                            />
                            <div>
                                <h1 style={{
                                    fontSize: '2.5rem',
                                    fontWeight: '700',
                                    color: darkMode ? '#f1f5f9' : '#1e293b',
                                    margin: '0 0 8px 0',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '12px'
                                }}>
                                    <MdAdminPanelSettings /> Admin Dashboard
                                </h1>
                                <p style={{
                                    color: darkMode ? '#94a3b8' : '#64748b',
                                    margin: 0
                                }}>
                                    Manage doctors, approvals, and system settings
                                </p>
                            </div>
                        </div>
                        <button
                            onClick={handleLogout}
                            style={{
                                padding: '12px 24px',
                                background: '#ef4444',
                                color: 'white',
                                border: 'none',
                                borderRadius: '8px',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                                fontWeight: '600',
                                transition: 'all 0.2s'
                            }}
                            onMouseOver={(e) => e.target.style.background = '#dc2626'}
                            onMouseOut={(e) => e.target.style.background = '#ef4444'}
                        >
                            <MdLogout /> Logout
                        </button>
                    </div>

                    {/* Stats Cards */}
                    <div style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                        gap: '20px',
                        marginBottom: '40px'
                    }}>
                        <div
                            onClick={() => navigate('/admin/doctors')}
                            style={{
                                background: darkMode ? '#0f172a' : 'white',
                                padding: '24px',
                                borderRadius: '16px',
                                border: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`,
                                boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
                                cursor: 'pointer',
                                transition: 'all 0.2s'
                            }}
                            onMouseOver={(e) => {
                                e.currentTarget.style.transform = 'translateY(-2px)';
                                e.currentTarget.style.boxShadow = '0 4px 16px rgba(0, 0, 0, 0.08)';
                            }}
                            onMouseOut={(e) => {
                                e.currentTarget.style.transform = 'translateY(0)';
                                e.currentTarget.style.boxShadow = '0 2px 8px rgba(0, 0, 0, 0.04)';
                            }}
                        >
                            <div style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '12px',
                                marginBottom: '12px'
                            }}>
                                <MdPeople size={32} style={{ color: '#3b82f6' }} />
                                <h3 style={{
                                    margin: 0,
                                    color: darkMode ? '#f1f5f9' : '#1e293b'
                                }}>
                                    Total Doctors
                                </h3>
                            </div>
                            <p style={{
                                fontSize: '2.5rem',
                                fontWeight: '700',
                                color: darkMode ? '#f1f5f9' : '#1e293b',
                                margin: '8px 0'
                            }}>
                                {totalDoctors}
                            </p>
                            <p style={{
                                color: darkMode ? '#64748b' : '#94a3b8',
                                fontSize: '0.875rem',
                                margin: 0
                            }}>
                                Approved doctors
                            </p>
                        </div>

                        <div
                            onClick={() => navigate('/admin/responses')}
                            style={{
                                background: darkMode ? '#0f172a' : 'white',
                                padding: '24px',
                                borderRadius: '16px',
                                border: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`,
                                boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
                                cursor: 'pointer',
                                transition: 'all 0.2s'
                            }}
                            onMouseOver={(e) => {
                                e.currentTarget.style.transform = 'translateY(-2px)';
                                e.currentTarget.style.boxShadow = '0 4px 16px rgba(0, 0, 0, 0.08)';
                            }}
                            onMouseOut={(e) => {
                                e.currentTarget.style.transform = 'translateY(0)';
                                e.currentTarget.style.boxShadow = '0 2px 8px rgba(0, 0, 0, 0.04)';
                            }}
                        >
                            <div style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '12px',
                                marginBottom: '12px'
                            }}>
                                <MdAssignment size={32} style={{ color: '#10b981' }} />
                                <h3 style={{
                                    margin: 0,
                                    color: darkMode ? '#f1f5f9' : '#1e293b'
                                }}>
                                    Total Form Responses
                                </h3>
                            </div>
                            <p style={{
                                fontSize: '2.5rem',
                                fontWeight: '700',
                                color: darkMode ? '#f1f5f9' : '#1e293b',
                                margin: '8px 0'
                            }}>
                                {formResponses.length}
                            </p>
                            <p style={{
                                color: darkMode ? '#64748b' : '#94a3b8',
                                fontSize: '0.875rem',
                                margin: 0
                            }}>
                                All submissions
                            </p>
                        </div>
                    </div>

                    {/* Tab Navigation */}
                    <div style={{
                        display: 'flex',
                        gap: '16px',
                        marginBottom: '24px',
                        borderBottom: `2px solid ${darkMode ? '#334155' : '#e2e8f0'}`
                    }}>
                        <button
                            onClick={() => setActiveTab('qr')}
                            style={{
                                padding: '12px 24px',
                                background: 'transparent',
                                border: 'none',
                                borderBottom: activeTab === 'qr' ? '3px solid #3b82f6' : '3px solid transparent',
                                color: activeTab === 'qr' ? (darkMode ? '#60a5fa' : '#3b82f6') : (darkMode ? '#94a3b8' : '#64748b'),
                                cursor: 'pointer',
                                fontWeight: '600',
                                fontSize: '1rem',
                                transition: 'all 0.2s',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px'
                            }}
                        >
                            <MdQrCode2 size={20} /> Pending QR Requests ({pendingRequests.length})
                        </button>
                        <button
                            onClick={() => setActiveTab('doctors')}
                            style={{
                                padding: '12px 24px',
                                background: 'transparent',
                                border: 'none',
                                borderBottom: activeTab === 'doctors' ? '3px solid #8b5cf6' : '3px solid transparent',
                                color: activeTab === 'doctors' ? (darkMode ? '#a78bfa' : '#8b5cf6') : (darkMode ? '#94a3b8' : '#64748b'),
                                cursor: 'pointer',
                                fontWeight: '600',
                                fontSize: '1rem',
                                transition: 'all 0.2s',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px'
                            }}
                        >
                            <MdPeople size={20} /> Doctor Registrations ({pendingDoctors.length})
                        </button>
                        <button
                            onClick={() => setActiveTab('logs')}
                            style={{
                                padding: '12px 24px',
                                background: 'transparent',
                                border: 'none',
                                borderBottom: activeTab === 'logs' ? '3px solid #10b981' : '3px solid transparent',
                                color: activeTab === 'logs' ? (darkMode ? '#34d399' : '#10b981') : (darkMode ? '#94a3b8' : '#64748b'),
                                cursor: 'pointer',
                                fontWeight: '600',
                                fontSize: '1rem',
                                transition: 'all 0.2s',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px'
                            }}
                        >
                            <MdHistory size={20} /> Action Logs ({logs.length})
                        </button>
                    </div>

                    {/* QR Requests Tab */}
                    {activeTab === 'qr' && (
                        <div style={{
                            background: darkMode ? '#0f172a' : 'white',
                            padding: '32px',
                            borderRadius: '16px',
                            border: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`
                        }}>
                            <div style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                marginBottom: '24px'
                            }}>
                                <h2 style={{
                                    fontSize: '1.5rem',
                                    color: darkMode ? '#f1f5f9' : '#1e293b',
                                    margin: 0
                                }}>
                                    Pending QR Requests
                                </h2>
                                <button
                                    onClick={fetchPendingRequests}
                                    style={{
                                        padding: '8px 16px',
                                        background: darkMode ? '#334155' : '#f1f5f9',
                                        border: 'none',
                                        borderRadius: '8px',
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '6px',
                                        color: darkMode ? '#e2e8f0' : '#64748b'
                                    }}
                                >
                                    <MdRefresh /> Refresh
                                </button>
                            </div>

                            {loading && <p style={{ color: darkMode ? '#94a3b8' : '#64748b' }}>Processing...</p>}

                            {pendingRequests.length === 0 ? (
                                <div style={{
                                    textAlign: 'center',
                                    padding: '48px 24px',
                                    color: darkMode ? '#94a3b8' : '#64748b'
                                }}>
                                    <p style={{ fontSize: '1.1rem' }}>No pending requests</p>
                                </div>
                            ) : (
                                <div style={{
                                    display: 'grid',
                                    gap: '16px'
                                }}>
                                    {pendingRequests.map((request) => (
                                        <div
                                            key={request.id}
                                            style={{
                                                background: darkMode ? '#1e293b' : '#f8fafc',
                                                padding: '20px',
                                                borderRadius: '12px',
                                                border: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`,
                                                display: 'flex',
                                                justifyContent: 'space-between',
                                                alignItems: 'center'
                                            }}
                                        >
                                            <div>
                                                <h3 style={{
                                                    margin: '0 0 8px 0',
                                                    color: darkMode ? '#f1f5f9' : '#1e293b',
                                                    fontSize: '1.1rem'
                                                }}>
                                                    {request.doctorName}
                                                    {request.type === 'clinic' && (
                                                        <span style={{
                                                            marginLeft: '10px',
                                                            fontSize: '0.75rem',
                                                            padding: '2px 8px',
                                                            borderRadius: '999px',
                                                            background: darkMode ? '#1e3a5f' : '#dbeafe',
                                                            color: darkMode ? '#93c5fd' : '#2563eb',
                                                            fontWeight: 600
                                                        }}>
                                                            Clinic QR
                                                        </span>
                                                    )}
                                                </h3>
                                                {request.type === 'clinic' && (
                                                    <p style={{
                                                        margin: '4px 0',
                                                        color: darkMode ? '#e2e8f0' : '#334155',
                                                        fontSize: '0.875rem',
                                                        fontWeight: 500
                                                    }}>
                                                        {request.clinicName} &mdash; {request.location}
                                                    </p>
                                                )}
                                                <p style={{
                                                    margin: '4px 0',
                                                    color: darkMode ? '#94a3b8' : '#64748b',
                                                    fontSize: '0.875rem'
                                                }}>
                                                    Doctor ID: <code>{request.doctorId}</code>
                                                </p>
                                                <p style={{
                                                    margin: '8px 0 0 0',
                                                    display: 'inline-block',
                                                    padding: '4px 12px',
                                                    borderRadius: '99px',
                                                    background: darkMode ? '#1e3a5f' : '#dbeafe',
                                                    color: darkMode ? '#60a5fa' : '#2563eb',
                                                    fontSize: '0.8rem',
                                                    fontWeight: '600'
                                                }}>
                                                    {new Date(request.requestedAt).toLocaleDateString('en-GB')} · {new Date(request.requestedAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
                                                </p>
                                            </div>
                                            <div style={{ display: 'flex', gap: '12px' }}>
                                                <button
                                                    onClick={() => approveRequest(request)}
                                                    disabled={loading}
                                                    style={{
                                                        padding: '10px 20px',
                                                        background: '#10b981',
                                                        color: 'white',
                                                        border: 'none',
                                                        borderRadius: '8px',
                                                        cursor: loading ? 'not-allowed' : 'pointer',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        gap: '6px',
                                                        fontWeight: '600',
                                                        opacity: loading ? 0.5 : 1
                                                    }}
                                                >
                                                    <MdCheck size={20} /> Approve
                                                </button>
                                                <button
                                                    onClick={() => rejectRequest(request)}
                                                    disabled={loading}
                                                    style={{
                                                        padding: '10px 20px',
                                                        background: '#ef4444',
                                                        color: 'white',
                                                        border: 'none',
                                                        borderRadius: '8px',
                                                        cursor: loading ? 'not-allowed' : 'pointer',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        gap: '6px',
                                                        fontWeight: '600',
                                                        opacity: loading ? 0.5 : 1
                                                    }}
                                                >
                                                    <MdClose size={20} /> Reject
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Doctor Registrations Tab */}
                    {activeTab === 'doctors' && (
                        <div style={{
                            background: darkMode ? '#0f172a' : 'white',
                            padding: '32px',
                            borderRadius: '16px',
                            border: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`
                        }}>
                            <div style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                marginBottom: '24px'
                            }}>
                                <h2 style={{
                                    fontSize: '1.5rem',
                                    color: darkMode ? '#f1f5f9' : '#1e293b',
                                    margin: 0
                                }}>
                                    Pending Doctor Registrations
                                </h2>
                                <button
                                    onClick={fetchPendingDoctors}
                                    style={{
                                        padding: '8px 16px',
                                        background: darkMode ? '#334155' : '#f1f5f9',
                                        border: 'none',
                                        borderRadius: '8px',
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '6px',
                                        color: darkMode ? '#e2e8f0' : '#64748b'
                                    }}
                                >
                                    <MdRefresh /> Refresh
                                </button>
                            </div>

                            {loading && <p style={{ color: darkMode ? '#94a3b8' : '#64748b' }}>Processing...</p>}

                            {pendingDoctors.length === 0 ? (
                                <div style={{
                                    textAlign: 'center',
                                    padding: '48px 24px',
                                    color: darkMode ? '#94a3b8' : '#64748b'
                                }}>
                                    <p style={{ fontSize: '1.1rem' }}>No pending doctor registrations</p>
                                </div>
                            ) : (
                                <div style={{
                                    display: 'grid',
                                    gap: '16px'
                                }}>
                                    {pendingDoctors.map((doctor) => (
                                        <div
                                            key={doctor.id}
                                            style={{
                                                background: darkMode ? '#1e293b' : '#f8fafc',
                                                padding: '20px',
                                                borderRadius: '12px',
                                                border: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`,
                                                display: 'flex',
                                                justifyContent: 'space-between',
                                                alignItems: 'center'
                                            }}
                                        >
                                            <div>
                                                <h3 style={{
                                                    margin: '0 0 8px 0',
                                                    color: darkMode ? '#f1f5f9' : '#1e293b',
                                                    fontSize: '1.1rem'
                                                }}>
                                                    Dr. {doctor.firstName} {doctor.middleName} {doctor.lastName}
                                                </h3>
                                                <p style={{
                                                    margin: '4px 0',
                                                    color: darkMode ? '#94a3b8' : '#64748b',
                                                    fontSize: '0.875rem'
                                                }}>
                                                    {doctor.email} | {doctor.phoneNumber}
                                                </p>
                                                <p style={{
                                                    margin: '4px 0',
                                                    color: darkMode ? '#94a3b8' : '#64748b',
                                                    fontSize: '0.875rem'
                                                }}>
                                                    {doctor.hospitalLocation} | {doctor.username}
                                                </p>
                                                <p style={{
                                                    margin: '8px 0 0 0',
                                                    display: 'inline-block',
                                                    padding: '4px 12px',
                                                    borderRadius: '99px',
                                                    background: darkMode ? '#3b0764' : '#f3e8ff',
                                                    color: darkMode ? '#c084fc' : '#7c3aed',
                                                    fontSize: '0.8rem',
                                                    fontWeight: '600'
                                                }}>
                                                    {new Date(doctor.createdAt).toLocaleDateString('en-GB')} · {new Date(doctor.createdAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
                                                </p>
                                            </div>
                                            <div style={{ display: 'flex', gap: '12px' }}>
                                                <button
                                                    onClick={() => approveDoctor(doctor.id)}
                                                    disabled={loading}
                                                    style={{
                                                        padding: '10px 20px',
                                                        background: '#10b981',
                                                        color: 'white',
                                                        border: 'none',
                                                        borderRadius: '8px',
                                                        cursor: loading ? 'not-allowed' : 'pointer',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        gap: '6px',
                                                        fontWeight: '600',
                                                        opacity: loading ? 0.5 : 1
                                                    }}
                                                >
                                                    <MdCheck size={20} /> Approve
                                                </button>
                                                <button
                                                    onClick={() => rejectDoctor(doctor.id)}
                                                    disabled={loading}
                                                    style={{
                                                        padding: '10px 20px',
                                                        background: '#f59e0b',
                                                        color: 'white',
                                                        border: 'none',
                                                        borderRadius: '8px',
                                                        cursor: loading ? 'not-allowed' : 'pointer',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        gap: '6px',
                                                        fontWeight: '600',
                                                        opacity: loading ? 0.5 : 1
                                                    }}
                                                >
                                                    <MdClose size={20} /> Reject
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Logs Tab */}
                    {activeTab === 'logs' && (
                        <div style={{
                            background: darkMode ? '#0f172a' : 'white',
                            padding: '32px',
                            borderRadius: '16px',
                            border: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`
                        }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                                <h2 style={{ fontSize: '1.5rem', color: darkMode ? '#f1f5f9' : '#1e293b', margin: 0 }}>
                                    Admin Action Logs
                                </h2>
                                <button onClick={fetchLogs} style={{ padding: '8px 16px', background: darkMode ? '#334155' : '#f1f5f9', border: 'none', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', color: darkMode ? '#e2e8f0' : '#64748b' }}>
                                    <MdRefresh /> Refresh
                                </button>
                            </div>
                            {logs.length === 0 ? (
                                <div style={{ textAlign: 'center', padding: '48px 24px', color: darkMode ? '#94a3b8' : '#64748b' }}>
                                    <p style={{ fontSize: '1.1rem' }}>No actions logged yet</p>
                                </div>
                            ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                    {logs.map((log) => {
                                        const colors = {
                                            qr_approve:    { bg: darkMode ? '#14532d' : '#dcfce7', text: '#16a34a', label: 'QR Approved' },
                                            qr_reject:     { bg: darkMode ? '#450a0a' : '#fee2e2', text: '#dc2626', label: 'QR Rejected' },
                                            qr_revoke:     { bg: darkMode ? '#451a03' : '#fef3c7', text: '#d97706', label: 'QR Revoked' },
                                            clinic_revoke:  { bg: darkMode ? '#451a03' : '#fef3c7', text: '#d97706', label: 'Clinic Revoked' },
                                            doctor_approve: { bg: darkMode ? '#1e3a5f' : '#dbeafe', text: '#2563eb', label: 'Doctor Approved' },
                                            doctor_reject:  { bg: darkMode ? '#450a0a' : '#fee2e2', text: '#dc2626', label: 'Doctor Rejected' },
                                            doctor_delete:  { bg: darkMode ? '#3b0764' : '#f3e8ff', text: '#7c3aed', label: 'Doctor Deleted' },
                                        };
                                        const c = colors[log.action] || { bg: darkMode ? '#1e293b' : '#f8fafc', text: '#64748b', label: log.action };
                                        return (
                                            <div key={log.id} style={{
                                                background: c.bg,
                                                padding: '14px 18px',
                                                borderRadius: '10px',
                                                display: 'flex',
                                                justifyContent: 'space-between',
                                                alignItems: 'center',
                                                gap: '16px',
                                                flexWrap: 'wrap'
                                            }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flex: 1 }}>
                                                    <span style={{ fontWeight: '700', fontSize: '0.875rem', color: c.text, whiteSpace: 'nowrap' }}>{c.label}</span>
                                                    <span style={{ fontWeight: '600', color: darkMode ? '#f1f5f9' : '#1e293b', fontSize: '0.95rem' }}>
                                                        {log.doctorName || log.doctorId}
                                                    </span>
                                                    {log.clinicName && (
                                                        <span style={{ color: darkMode ? '#94a3b8' : '#64748b', fontSize: '0.875rem' }}>— {log.clinicName}</span>
                                                    )}
                                                    {log.reason && log.reason !== 'No reason provided' && (
                                                        <span style={{ color: darkMode ? '#94a3b8' : '#64748b', fontSize: '0.8rem', fontStyle: 'italic' }}>Reason: {log.reason}</span>
                                                    )}
                                                </div>
                                                <span style={{ fontSize: '0.8rem', color: darkMode ? '#64748b' : '#94a3b8', whiteSpace: 'nowrap' }}>
                                                    {new Date(log.timestamp).toLocaleString()}
                                                </span>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Hidden Coming Soon */}
                    <div style={{ display: 'none' }}></div>
                </div>
            </div>

            {/* Logout Confirmation Modal */}
            {showLogoutModal && (
                <div style={{
                    position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
                    background: 'rgba(0,0,0,0.5)', display: 'flex',
                    alignItems: 'center', justifyContent: 'center', zIndex: 2000
                }}>
                    <div style={{
                        background: darkMode ? '#1e293b' : 'white',
                        borderRadius: '16px', padding: '32px', maxWidth: '420px',
                        width: '90%', border: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`,
                        boxShadow: '0 20px 50px rgba(0,0,0,0.3)'
                    }}>
                        <h2 style={{ margin: '0 0 12px 0', color: darkMode ? '#f1f5f9' : '#1e293b', fontSize: '1.4rem' }}>
                            Are you sure you want to logout?
                        </h2>
                        <p style={{ margin: '0 0 24px 0', color: darkMode ? '#94a3b8' : '#64748b' }}>
                            You will be redirected to the login page.
                        </p>
                        <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
                            <button
                                onClick={() => setShowLogoutModal(false)}
                                style={{ padding: '10px 24px', background: darkMode ? '#334155' : '#e2e8f0', color: darkMode ? '#f1f5f9' : '#1e293b', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: '600' }}
                            >
                                Cancel
                            </button>
                            <button
                                onClick={() => { logout(); navigate('/'); }}
                                style={{ padding: '10px 24px', background: '#ef4444', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: '600' }}
                            >
                                Yes, Logout
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Input Modal for Rejection Reasons */}
            {showInputModal && (
                <div style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    background: 'rgba(0, 0, 0, 0.5)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 1000
                }}>
                    <div style={{
                        background: darkMode ? '#1e293b' : 'white',
                        borderRadius: '16px',
                        padding: '32px',
                        maxWidth: '500px',
                        width: '90%',
                        border: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`,
                        boxShadow: '0 20px 50px rgba(0, 0, 0, 0.3)'
                    }}>
                        <h2 style={{
                            margin: '0 0 16px 0',
                            color: darkMode ? '#f1f5f9' : '#1e293b',
                            fontSize: '1.5rem'
                        }}>
                            {inputModalConfig.title}
                        </h2>
                        <p style={{
                            margin: '0 0 16px 0',
                            color: darkMode ? '#94a3b8' : '#64748b',
                            fontSize: '1rem'
                        }}>
                            {inputModalConfig.message}
                        </p>
                        <input
                            type="text"
                            value={inputValue}
                            onChange={(e) => setInputValue(e.target.value)}
                            placeholder="Enter reason..."
                            autoFocus
                            style={{
                                width: '100%',
                                padding: '12px',
                                marginBottom: '24px',
                                border: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`,
                                borderRadius: '8px',
                                background: darkMode ? '#0f172a' : '#f8fafc',
                                color: darkMode ? '#f1f5f9' : '#1e293b',
                                fontSize: '1rem',
                                outline: 'none',
                                boxSizing: 'border-box'
                            }}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    inputModalConfig.onConfirm(inputValue);
                                } else if (e.key === 'Escape') {
                                    setShowInputModal(false);
                                    setInputValue('');
                                }
                            }}
                        />
                        <div style={{
                            display: 'flex',
                            gap: '12px',
                            justifyContent: 'flex-end'
                        }}>
                            <button
                                onClick={() => {
                                    setShowInputModal(false);
                                    setInputValue('');
                                }}
                                style={{
                                    padding: '10px 24px',
                                    background: darkMode ? '#334155' : '#e2e8f0',
                                    color: darkMode ? '#f1f5f9' : '#1e293b',
                                    border: 'none',
                                    borderRadius: '8px',
                                    cursor: 'pointer',
                                    fontWeight: '600',
                                    fontSize: '0.875rem',
                                    transition: 'all 0.2s'
                                }}
                            >
                                Cancel
                            </button>
                            <button
                                onClick={() => inputModalConfig.onConfirm(inputValue)}
                                style={{
                                    padding: '10px 24px',
                                    background: '#f59e0b',
                                    color: 'white',
                                    border: 'none',
                                    borderRadius: '8px',
                                    cursor: 'pointer',
                                    fontWeight: '600',
                                    fontSize: '0.875rem',
                                    transition: 'all 0.2s'
                                }}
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
