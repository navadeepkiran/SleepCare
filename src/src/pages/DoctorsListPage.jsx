import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { MdArrowBack, MdPeople, MdRefresh, MdToggleOn, MdToggleOff, MdBlock, MdDelete } from 'react-icons/md';

const DoctorsListPage = () => {
    const [darkMode, setDarkMode] = useState(false);
    const [doctors, setDoctors] = useState([]);
    const [loading, setLoading] = useState(false);
    const [showModal, setShowModal] = useState(false);
    const [modalConfig, setModalConfig] = useState({ title: '', message: '', onConfirm: null });
    const navigate = useNavigate();

    const fetchDoctors = async () => {
        setLoading(true);
        try {
            const response = await fetch('http://localhost:3001/api/admin/doctors');
            const data = await response.json();
            if (data.success) {
                setDoctors(data.doctors);
            }
        } catch (error) {
            console.error('Error fetching doctors:', error);
        } finally {
            setLoading(false);
        }
    };

    const toggleAccess = async (doctorId) => {
        try {
            const response = await fetch(`http://localhost:3001/api/admin/doctors/${doctorId}/toggle-access`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' }
            });
            const data = await response.json();
            if (data.success) {
                // Update the doctor in local state
                setDoctors(doctors.map(doc => 
                    doc.id === doctorId 
                        ? { ...doc, allowAccess: data.allowAccess }
                        : doc
                ));
            }
        } catch (error) {
            console.error('Error toggling access:', error);
        }
    };

    const revokeQR = async (doctorId, doctorName) => {
        setModalConfig({
            title: 'Revoke QR Code',
            message: `Are you sure you want to revoke the QR code for ${doctorName}? They will need to request a new one.`,
            onConfirm: async () => {
                try {
                    const response = await fetch(`http://localhost:3001/api/admin/doctors/${doctorId}/revoke-qr`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' }
                    });
                    const data = await response.json();
                    if (data.success) {
                        fetchDoctors();
                    }
                } catch (error) {
                    console.error('Error revoking QR:', error);
                }
                setShowModal(false);
            }
        });
        setShowModal(true);
    };

    const deleteDoctor = async (doctorId, doctorName) => {
        setModalConfig({
            title: 'Delete Doctor',
            message: `Are you sure you want to permanently delete ${doctorName}? This action cannot be undone.`,
            onConfirm: async () => {
                try {
                    const response = await fetch(`http://localhost:3001/api/admin/doctors/${doctorId}`, {
                        method: 'DELETE',
                        headers: { 'Content-Type': 'application/json' }
                    });
                    const data = await response.json();
                    if (data.success) {
                        fetchDoctors();
                    }
                } catch (error) {
                    console.error('Error deleting doctor:', error);
                }
                setShowModal(false);
            }
        });
        setShowModal(true);
    };

    useEffect(() => {
        fetchDoctors();
    }, []);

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
                        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                            <button
                                onClick={() => navigate('/admin/dashboard')}
                                style={{
                                    padding: '12px',
                                    background: darkMode ? '#334155' : '#e2e8f0',
                                    border: 'none',
                                    borderRadius: '8px',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    color: darkMode ? '#e2e8f0' : '#1e293b'
                                }}
                            >
                                <MdArrowBack size={24} />
                            </button>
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
                                    <MdPeople /> All Doctors
                                </h1>
                                <p style={{
                                    color: darkMode ? '#94a3b8' : '#64748b',
                                    margin: 0
                                }}>
                                    Manage doctor access permissions
                                </p>
                            </div>
                        </div>
                        <button
                            onClick={fetchDoctors}
                            style={{
                                padding: '12px 24px',
                                background: darkMode ? '#334155' : '#f1f5f9',
                                border: 'none',
                                borderRadius: '8px',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                                color: darkMode ? '#e2e8f0' : '#64748b',
                                fontWeight: '600'
                            }}
                        >
                            <MdRefresh /> Refresh
                        </button>
                    </div>

                    {/* Stats */}
                    <div style={{
                        background: darkMode ? '#0f172a' : 'white',
                        padding: '24px',
                        borderRadius: '16px',
                        border: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`,
                        marginBottom: '24px'
                    }}>
                        <div style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                            gap: '24px'
                        }}>
                            <div>
                                <p style={{
                                    color: darkMode ? '#94a3b8' : '#64748b',
                                    fontSize: '0.875rem',
                                    margin: '0 0 4px 0'
                                }}>Total Doctors</p>
                                <p style={{
                                    fontSize: '2rem',
                                    fontWeight: '700',
                                    color: darkMode ? '#f1f5f9' : '#1e293b',
                                    margin: 0
                                }}>{doctors.length}</p>
                            </div>
                            <div>
                                <p style={{
                                    color: darkMode ? '#94a3b8' : '#64748b',
                                    fontSize: '0.875rem',
                                    margin: '0 0 4px 0'
                                }}>Approved</p>
                                <p style={{
                                    fontSize: '2rem',
                                    fontWeight: '700',
                                    color: '#10b981',
                                    margin: 0
                                }}>{doctors.filter(d => d.status === 'approved').length}</p>
                            </div>
                            <div>
                                <p style={{
                                    color: darkMode ? '#94a3b8' : '#64748b',
                                    fontSize: '0.875rem',
                                    margin: '0 0 4px 0'
                                }}>Access Enabled</p>
                                <p style={{
                                    fontSize: '2rem',
                                    fontWeight: '700',
                                    color: '#3b82f6',
                                    margin: 0
                                }}>{doctors.filter(d => d.allowAccess).length}</p>
                            </div>
                        </div>
                    </div>

                    {/* Doctors List */}
                    <div style={{
                        background: darkMode ? '#0f172a' : 'white',
                        padding: '32px',
                        borderRadius: '16px',
                        border: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`
                    }}>
                        {loading && <p style={{ color: darkMode ? '#94a3b8' : '#64748b' }}>Loading...</p>}

                        {!loading && doctors.length === 0 && (
                            <div style={{
                                textAlign: 'center',
                                padding: '48px 24px',
                                color: darkMode ? '#94a3b8' : '#64748b'
                            }}>
                                <p style={{ fontSize: '1.1rem' }}>No doctors found</p>
                            </div>
                        )}

                        {!loading && doctors.length > 0 && (
                            <div style={{ overflowX: 'auto' }}>
                                <table style={{
                                    width: '100%',
                                    borderCollapse: 'collapse'
                                }}>
                                    <thead>
                                        <tr style={{
                                            borderBottom: `2px solid ${darkMode ? '#334155' : '#e2e8f0'}`
                                        }}>
                                            <th style={{
                                                padding: '12px',
                                                textAlign: 'left',
                                                color: darkMode ? '#f1f5f9' : '#1e293b',
                                                fontWeight: '600'
                                            }}>Name</th>
                                            <th style={{
                                                padding: '12px',
                                                textAlign: 'left',
                                                color: darkMode ? '#f1f5f9' : '#1e293b',
                                                fontWeight: '600'
                                            }}>Email</th>
                                            <th style={{
                                                padding: '12px',
                                                textAlign: 'left',
                                                color: darkMode ? '#f1f5f9' : '#1e293b',
                                                fontWeight: '600'
                                            }}>Hospital</th>
                                            <th style={{
                                                padding: '12px',
                                                textAlign: 'left',
                                                color: darkMode ? '#f1f5f9' : '#1e293b',
                                                fontWeight: '600'
                                            }}>Status</th>
                                            <th style={{
                                                padding: '12px',
                                                textAlign: 'center',
                                                color: darkMode ? '#f1f5f9' : '#1e293b',
                                                fontWeight: '600'
                                            }}>Allow Access</th>
                                            <th style={{
                                                padding: '12px',
                                                textAlign: 'center',
                                                color: darkMode ? '#f1f5f9' : '#1e293b',
                                                fontWeight: '600'
                                            }}>Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {doctors.map((doctor) => (
                                            <tr key={doctor.id} style={{
                                                borderBottom: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`
                                            }}>
                                                <td style={{
                                                    padding: '16px 12px',
                                                    color: darkMode ? '#f1f5f9' : '#1e293b'
                                                }}>
                                                    Dr. {doctor.firstName} {doctor.middleName} {doctor.lastName}
                                                </td>
                                                <td style={{
                                                    padding: '16px 12px',
                                                    color: darkMode ? '#94a3b8' : '#64748b',
                                                    fontSize: '0.875rem'
                                                }}>
                                                    {doctor.email}
                                                </td>
                                                <td style={{
                                                    padding: '16px 12px',
                                                    color: darkMode ? '#94a3b8' : '#64748b',
                                                    fontSize: '0.875rem'
                                                }}>
                                                    {doctor.hospitalLocation}
                                                </td>
                                                <td style={{
                                                    padding: '16px 12px'
                                                }}>
                                                    <span style={{
                                                        padding: '4px 12px',
                                                        borderRadius: '12px',
                                                        fontSize: '0.75rem',
                                                        fontWeight: '600',
                                                        background: doctor.status === 'approved' ? '#d1fae5' : 
                                                                   doctor.status === 'pending' ? '#fef3c7' : '#fee2e2',
                                                        color: doctor.status === 'approved' ? '#065f46' :
                                                               doctor.status === 'pending' ? '#92400e' : '#991b1b'
                                                    }}>
                                                        {doctor.status}
                                                    </span>
                                                </td>
                                                <td style={{
                                                    padding: '16px 12px',
                                                    textAlign: 'center'
                                                }}>
                                                    <button
                                                        onClick={() => toggleAccess(doctor.id)}
                                                        disabled={doctor.status !== 'approved'}
                                                        style={{
                                                            background: 'transparent',
                                                            border: 'none',
                                                            cursor: doctor.status === 'approved' ? 'pointer' : 'not-allowed',
                                                            display: 'inline-flex',
                                                            alignItems: 'center',
                                                            opacity: doctor.status === 'approved' ? 1 : 0.5
                                                        }}
                                                        title={doctor.status !== 'approved' ? 'Doctor must be approved first' : ''}
                                                    >
                                                        {doctor.allowAccess ? (
                                                            <MdToggleOn size={40} style={{ color: '#10b981' }} />
                                                        ) : (
                                                            <MdToggleOff size={40} style={{ color: darkMode ? '#64748b' : '#94a3b8' }} />
                                                        )}
                                                    </button>
                                                </td>
                                                <td style={{
                                                    padding: '16px 12px',
                                                    textAlign: 'center'
                                                }}>
                                                    <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
                                                        <button
                                                            onClick={() => revokeQR(doctor.id, `Dr. ${doctor.firstName} ${doctor.lastName}`)}
                                                            disabled={!doctor.qrCodeImageUrl}
                                                            style={{
                                                                padding: '8px 16px',
                                                                background: doctor.qrCodeImageUrl ? '#f59e0b' : darkMode ? '#334155' : '#e2e8f0',
                                                                color: doctor.qrCodeImageUrl ? 'white' : darkMode ? '#64748b' : '#94a3b8',
                                                                border: 'none',
                                                                borderRadius: '8px',
                                                                cursor: doctor.qrCodeImageUrl ? 'pointer' : 'not-allowed',
                                                                display: 'inline-flex',
                                                                alignItems: 'center',
                                                                gap: '6px',
                                                                fontSize: '0.875rem',
                                                                fontWeight: '600',
                                                                transition: 'all 0.2s'
                                                            }}
                                                            title={!doctor.qrCodeImageUrl ? 'No QR code to revoke' : 'Revoke QR code'}
                                                        >
                                                            <MdBlock size={16} /> Revoke QR
                                                        </button>
                                                        <button
                                                            onClick={() => deleteDoctor(doctor.id, `Dr. ${doctor.firstName} ${doctor.lastName}`)}
                                                            style={{
                                                                padding: '8px 16px',
                                                                background: '#ef4444',
                                                                color: 'white',
                                                                border: 'none',
                                                                borderRadius: '8px',
                                                                cursor: 'pointer',
                                                                display: 'inline-flex',
                                                                alignItems: 'center',
                                                                gap: '6px',
                                                                fontSize: '0.875rem',
                                                                fontWeight: '600',
                                                                transition: 'all 0.2s'
                                                            }}
                                                            title="Delete doctor permanently"
                                                        >
                                                            <MdDelete size={16} /> Delete
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Custom Modal */}
            {showModal && (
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
                            {modalConfig.title}
                        </h2>
                        <p style={{
                            margin: '0 0 24px 0',
                            color: darkMode ? '#94a3b8' : '#64748b',
                            fontSize: '1rem',
                            lineHeight: '1.5'
                        }}>
                            {modalConfig.message}
                        </p>
                        <div style={{
                            display: 'flex',
                            gap: '12px',
                            justifyContent: 'flex-end'
                        }}>
                            <button
                                onClick={() => setShowModal(false)}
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
                                onClick={modalConfig.onConfirm}
                                style={{
                                    padding: '10px 24px',
                                    background: '#ef4444',
                                    color: 'white',
                                    border: 'none',
                                    borderRadius: '8px',
                                    cursor: 'pointer',
                                    fontWeight: '600',
                                    fontSize: '0.875rem',
                                    transition: 'all 0.2s'
                                }}
                            >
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
