
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { MdAdminPanelSettings, MdPeople, MdQrCode2, MdLogout, MdCheck, MdClose, MdRefresh } from 'react-icons/md';
import { logout } from '../utils/roleAuth';

const AdminDashboard = () => {
    const [darkMode, setDarkMode] = useState(false);
    const [activeTab, setActiveTab] = useState('qr'); // 'qr' or 'doctors'
    const [pendingRequests, setPendingRequests] = useState([]);
    const [pendingDoctors, setPendingDoctors] = useState([]);
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();    const fetchPendingRequests = async () => {
        try {
            const response = await fetch('http://localhost:3001/api/admin/pending-requests');
            const data = await response.json();
            if (data.success) {
                setPendingRequests(data.requests);
            }
        } catch (error) {
            console.error('Error fetching requests:', error);
        }
    };    const fetchPendingDoctors = async () => {
        try {
            const response = await fetch('http://localhost:3001/api/admin/pending-doctors');
            const data = await response.json();
            if (data.success) {
                setPendingDoctors(data.doctors);
            }
        } catch (error) {
            console.error('Error fetching pending doctors:', error);
        }
    };    const approveRequest = async (doctorId) => {
        setLoading(true);
        try {
            const response = await fetch('http://localhost:3001/api/admin/approve-request', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ doctorId })
            });
            const data = await response.json();
            if (data.success) {
                alert(`✅ QR request approved for Doctor ID: ${doctorId}`);
                fetchPendingRequests();
            }
        } catch (error) {
            alert('Error approving request');
        } finally {
            setLoading(false);
        }
    };    const rejectRequest = async (doctorId) => {
        const reason = prompt('Enter rejection reason (optional):');
        setLoading(true);
        try {
            const response = await fetch('http://localhost:3001/api/admin/reject-request', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ doctorId, reason })
            });
            const data = await response.json();
            if (data.success) {
                alert(`❌ QR request rejected for Doctor ID: ${doctorId}`);
                fetchPendingRequests();
            }
        } catch (error) {
            alert('Error rejecting request');
        } finally {
            setLoading(false);
        }
    };    const approveDoctor = async (doctorId) => {
        setLoading(true);
        try {
            const response = await fetch('http://localhost:3001/api/admin/approve-doctor', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ doctorId })
            });
            const data = await response.json();
            if (data.success) {
                alert(`✅ Doctor approved: ${data.doctor.name}`);
                fetchPendingDoctors();
            }
        } catch (error) {
            alert('Error approving doctor');
        } finally {
            setLoading(false);
        }
    };    const rejectDoctor = async (doctorId) => {
        const reason = prompt('Enter rejection reason (optional):');
        setLoading(true);
        try {
            const response = await fetch('http://localhost:3001/api/admin/reject-doctor', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ doctorId, reason })
            });
            const data = await response.json();
            if (data.success) {
                alert(`❌ Doctor registration rejected`);
                fetchPendingDoctors();
            }
        } catch (error) {
            alert('Error rejecting doctor');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchPendingRequests();
        fetchPendingDoctors();
        // Poll every 5 seconds for new requests
        const interval = setInterval(() => {
            fetchPendingRequests();
            fetchPendingDoctors();
        }, 5000);
        return () => clearInterval(interval);
    }, []);

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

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
                }}>
                    {/* Header */}
                    <div style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: '40px',
                        padding: '20px',
                        background: darkMode ? '#0f172a' : '#f8fafc',
                        borderRadius: '16px'
                    }}>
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
                        <div style={{
                            background: darkMode ? '#0f172a' : 'white',
                            padding: '24px',
                            borderRadius: '16px',
                            border: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`,
                            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)'
                        }}>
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
                                12
                            </p>
                            <p style={{
                                color: '#10b981',
                                fontSize: '0.875rem',
                                margin: 0
                            }}>
                                +3 this month
                            </p>
                        </div>

                        <div style={{
                            background: darkMode ? '#0f172a' : 'white',
                            padding: '24px',
                            borderRadius: '16px',
                            border: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`,
                            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)'
                        }}>
                            <div style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '12px',
                                marginBottom: '12px'
                            }}>
                                <MdQrCode2 size={32} style={{ color: '#f59e0b' }} />
                                <h3 style={{
                                    margin: 0,
                                    color: darkMode ? '#f1f5f9' : '#1e293b'
                                }}>
                                    Pending QR Requests
                                </h3>
                            </div>
                            <p style={{
                                fontSize: '2.5rem',
                                fontWeight: '700',
                                color: darkMode ? '#f1f5f9' : '#1e293b',
                                margin: '8px 0'
                            }}>
                                {pendingRequests.length}
                            </p>
                            <p style={{
                                color: pendingRequests.length > 0 ? '#f59e0b' : '#64748b',
                                fontSize: '0.875rem',
                                margin: 0
                            }}>
                                Awaiting approval
                            </p>
                        </div>

                        <div style={{
                            background: darkMode ? '#0f172a' : 'white',
                            padding: '24px',
                            borderRadius: '16px',
                            border: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`,
                            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)'
                        }}>
                            <div style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '12px',
                                marginBottom: '12px'
                            }}>
                                <MdPeople size={32} style={{ color: '#8b5cf6' }} />
                                <h3 style={{
                                    margin: 0,
                                    color: darkMode ? '#f1f5f9' : '#1e293b'
                                }}>
                                    Pending Doctor Registrations
                                </h3>
                            </div>
                            <p style={{
                                fontSize: '2.5rem',
                                fontWeight: '700',
                                color: darkMode ? '#f1f5f9' : '#1e293b',
                                margin: '8px 0'
                            }}>
                                {pendingDoctors.length}
                            </p>
                            <p style={{
                                color: pendingDoctors.length > 0 ? '#8b5cf6' : '#64748b',
                                fontSize: '0.875rem',
                                margin: 0
                            }}>
                                Awaiting approval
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
                            <MdQrCode2 size={20} /> QR Code Requests ({pendingRequests.length})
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
                                            </h3>
                                            <p style={{
                                                margin: '4px 0',
                                                color: darkMode ? '#94a3b8' : '#64748b',
                                                fontSize: '0.875rem'
                                            }}>
                                                Doctor ID: <code>{request.doctorId}</code>
                                            </p>
                                            <p style={{
                                                margin: '4px 0',
                                                color: darkMode ? '#94a3b8' : '#64748b',
                                                fontSize: '0.875rem'
                                            }}>
                                                Requested: {new Date(request.requestedAt).toLocaleString()}
                                            </p>
                                        </div>
                                        <div style={{ display: 'flex', gap: '12px' }}>
                                            <button
                                                onClick={() => approveRequest(request.doctorId)}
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
                                                onClick={() => rejectRequest(request.doctorId)}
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
                                                📧 {doctor.email} | 📞 {doctor.phoneNumber}
                                            </p>
                                            <p style={{
                                                margin: '4px 0',
                                                color: darkMode ? '#94a3b8' : '#64748b',
                                                fontSize: '0.875rem'
                                            }}>
                                                🏥 {doctor.hospitalLocation} | 👤 {doctor.username}
                                            </p>
                                            <p style={{
                                                margin: '4px 0',
                                                color: darkMode ? '#94a3b8' : '#64748b',
                                                fontSize: '0.875rem'
                                            }}>
                                                Registered: {new Date(doctor.createdAt).toLocaleString()}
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

                    {/* Coming Soon Section - Hidden for now */}
                    <div style={{
                        background: darkMode ? '#0f172a' : 'white',
                        padding: '48px',
                        borderRadius: '16px',
                        border: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`,
                        textAlign: 'center',
                        marginTop: '24px',
                        display: 'none'
                    }}>
                        <h2 style={{
                            fontSize: '2rem',
                            color: darkMode ? '#f1f5f9' : '#1e293b',
                            marginBottom: '16px'
                        }}>
                            Admin Features Coming Soon
                        </h2>
                        <p style={{
                            color: darkMode ? '#94a3b8' : '#64748b',
                            fontSize: '1.1rem',
                            maxWidth: '600px',
                            margin: '0 auto'
                        }}>
                            Doctor approval system, user management, and analytics dashboard
                            will be available in the next sprint.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AdminDashboard;
