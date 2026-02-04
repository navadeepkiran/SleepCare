import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { MdAdminPanelSettings, MdPeople, MdQrCode2, MdLogout, MdCheck, MdClose, MdRefresh } from 'react-icons/md';
import { logout } from '../utils/roleAuth';

const AdminDashboard = () => {
    const [darkMode, setDarkMode] = useState(false);
    const [pendingRequests, setPendingRequests] = useState([]);
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    const fetchPendingRequests = async () => {
        try {
            const response = await fetch('http://localhost:5001/api/admin/pending-requests');
            const data = await response.json();
            if (data.success) {
                setPendingRequests(data.requests);
            }
        } catch (error) {
            console.error('Error fetching requests:', error);
        }
    };

    const approveRequest = async (doctorId) => {
        setLoading(true);
        try {
            const response = await fetch('http://localhost:5001/api/admin/approve-request', {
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
    };

    const rejectRequest = async (doctorId) => {
        const reason = prompt('Enter rejection reason (optional):');
        setLoading(true);
        try {
            const response = await fetch('http://localhost:5001/api/admin/reject-request', {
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
    };

    useEffect(() => {
        fetchPendingRequests();
        // Poll every 5 seconds for new requests
        const interval = setInterval(fetchPendingRequests, 5000);
        return () => clearInterval(interval);
    }, []);

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    return (
        <div className={`app ${darkMode ? 'dark' : ''}`}>
            <div style={{
                background: darkMode ? '#1e293b' : '#fff',
                minHeight: '100vh',
                padding: '40px'
            }}>
                <div style={{
                    maxWidth: '1200px',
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
                                    QR Codes Generated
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
                                Pending approval
                            </p>
                        </div>
                    </div>

                    {/* Pending Requests Section */}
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
