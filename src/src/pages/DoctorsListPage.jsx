import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { MdArrowBack, MdPeople, MdRefresh, MdToggleOn, MdToggleOff, MdBlock, MdDelete, MdQrCode2, MdExpandMore, MdExpandLess } from 'react-icons/md';

const DoctorsListPage = () => {
    const [darkMode, setDarkMode] = useState(false);
    const [doctors, setDoctors] = useState([]);
    const [loading, setLoading] = useState(false);
    const [showModal, setShowModal] = useState(false);
    const [modalConfig, setModalConfig] = useState({ title: '', message: '', onConfirm: null });
    const [expandedDoctor, setExpandedDoctor] = useState(null);
    const [doctorClinics, setDoctorClinics] = useState({});
    const [loadingClinics, setLoadingClinics] = useState({});
    const navigate = useNavigate();

    // Add animation keyframes to document
    useEffect(() => {
        const style = document.createElement('style');
        style.textContent = `
            @keyframes slideDown {
                from {
                    opacity: 0;
                    max-height: 0;
                }
                to {
                    opacity: 1;
                    max-height: 2000px;
                }
            }
            @keyframes spin {
                from {
                    transform: rotate(0deg);
                }
                to {
                    transform: rotate(360deg);
                }
            }
        `;
        document.head.appendChild(style);
        return () => document.head.removeChild(style);
    }, []);

    const fetchDoctors = async () => {
        setLoading(true);
        try {
            const response = await fetch('/api/admin/doctors');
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
            const response = await fetch(`/api/admin/doctors/${doctorId}/toggle-access`, {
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
                    const response = await fetch(`/api/admin/doctors/${doctorId}/revoke-qr`, {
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
                    const response = await fetch(`/api/admin/doctors/${doctorId}`, {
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

    const fetchDoctorClinics = async (doctorId) => {
        if (doctorClinics[doctorId]) {
            // Already fetched, just toggle
            setExpandedDoctor(expandedDoctor === doctorId ? null : doctorId);
            return;
        }

        setLoadingClinics(prev => ({ ...prev, [doctorId]: true }));
        try {
            const response = await fetch(`/api/qr/clinics/${doctorId}`);
            const data = await response.json();
            if (data.success) {
                setDoctorClinics(prev => ({ ...prev, [doctorId]: data.clinics }));
                setExpandedDoctor(doctorId);
            }
        } catch (error) {
            console.error('Error fetching clinics:', error);
        } finally {
            setLoadingClinics(prev => ({ ...prev, [doctorId]: false }));
        }
    };

    const revokeClinicQR = async (clinicId, clinicName, doctorId) => {
        setModalConfig({
            title: 'Revoke Clinic QR Code',
            message: `Are you sure you want to revoke the QR code for "${clinicName}"? The clinic will need to request a new QR code.`,
            onConfirm: async () => {
                try {
                    const response = await fetch(`/api/admin/clinics/${clinicId}/revoke`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' }
                    });
                    const data = await response.json();
                    if (data.success) {
                        // Refresh the clinic list for this doctor
                        setDoctorClinics(prev => ({ ...prev, [doctorId]: undefined }));
                        fetchDoctorClinics(doctorId);
                    }
                } catch (error) {
                    console.error('Error revoking clinic QR:', error);
                }
                setShowModal(false);
            }
        });
        setShowModal(true);
    };

    const deleteClinic = async (clinicId, clinicName, isDefault, doctorId) => {
        if (isDefault) {
            alert('Cannot delete default clinic');
            return;
        }

        setModalConfig({
            title: 'Delete Clinic',
            message: `Are you sure you want to permanently delete "${clinicName}"? This action cannot be undone and all associated data will be lost.`,
            onConfirm: async () => {
                try {
                    const response = await fetch(`/api/admin/clinics/${clinicId}`, {
                        method: 'DELETE',
                        headers: { 'Content-Type': 'application/json' }
                    });
                    const data = await response.json();
                    if (data.success) {
                        // Refresh the clinic list for this doctor
                        setDoctorClinics(prev => ({ ...prev, [doctorId]: undefined }));
                        fetchDoctorClinics(doctorId);
                    }
                } catch (error) {
                    console.error('Error deleting clinic:', error);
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
            width: '100%',
            background: darkMode ? '#0f172a' : '#f8fafc',
            overflowX: 'hidden'
        }}>
            <div style={{
                background: darkMode ? '#1e293b' : '#fff',
                minHeight: '100vh',
                width: '100%',
                padding: '24px',
                boxSizing: 'border-box'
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
                                            <>
                                                <tr key={doctor.id} style={{
                                                    borderBottom: expandedDoctor === doctor.id ? 'none' : `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`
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
                                                    <button
                                                        onClick={() => fetchDoctorClinics(doctor.id)}
                                                        style={{
                                                            padding: '10px 20px',
                                                            background: expandedDoctor === doctor.id 
                                                                ? 'linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%)' 
                                                                : 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
                                                            color: 'white',
                                                            border: 'none',
                                                            borderRadius: '10px',
                                                            cursor: 'pointer',
                                                            display: 'inline-flex',
                                                            alignItems: 'center',
                                                            gap: '8px',
                                                            fontSize: '0.875rem',
                                                            fontWeight: '600',
                                                            transition: 'all 0.2s ease',
                                                            boxShadow: expandedDoctor === doctor.id 
                                                                ? '0 4px 12px rgba(139, 92, 246, 0.4)' 
                                                                : '0 2px 8px rgba(99, 102, 241, 0.3)'
                                                        }}
                                                        onMouseEnter={(e) => {
                                                            e.currentTarget.style.transform = 'translateY(-2px)';
                                                            e.currentTarget.style.boxShadow = expandedDoctor === doctor.id 
                                                                ? '0 6px 16px rgba(139, 92, 246, 0.5)' 
                                                                : '0 4px 12px rgba(99, 102, 241, 0.4)';
                                                        }}
                                                        onMouseLeave={(e) => {
                                                            e.currentTarget.style.transform = 'translateY(0)';
                                                            e.currentTarget.style.boxShadow = expandedDoctor === doctor.id 
                                                                ? '0 4px 12px rgba(139, 92, 246, 0.4)' 
                                                                : '0 2px 8px rgba(99, 102, 241, 0.3)';
                                                        }}
                                                        title="Manage all clinic QR codes"
                                                    >
                                                        {loadingClinics[doctor.id] ? (
                                                            <>
                                                                <div style={{
                                                                    width: '16px',
                                                                    height: '16px',
                                                                    border: '2px solid rgba(255,255,255,0.3)',
                                                                    borderTop: '2px solid white',
                                                                    borderRadius: '50%',
                                                                    animation: 'spin 0.8s linear infinite'
                                                                }}></div>
                                                                Loading...
                                                            </>
                                                        ) : (
                                                            <>
                                                                <MdQrCode2 size={18} /> 
                                                                Manage Clinics
                                                                {expandedDoctor === doctor.id ? <MdExpandLess size={18} /> : <MdExpandMore size={18} />}
                                                            </>
                                                        )}
                                                    </button>
                                                </td>
                                            </tr>
                                            
                                            {/* Expanded QR Codes Row */}
                                            {expandedDoctor === doctor.id && doctorClinics[doctor.id] && (
                                                <tr key={`${doctor.id}-expanded`} style={{
                                                    borderBottom: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`
                                                }}>
                                                    <td colSpan="6" style={{
                                                        padding: '0',
                                                        background: darkMode ? '#0f1729' : '#f8fafc'
                                                    }}>
                                                        <div style={{
                                                            padding: '24px',
                                                            animation: 'slideDown 0.3s ease-out'
                                                        }}>
                                                            <h3 style={{
                                                                margin: '0 0 16px 0',
                                                                color: darkMode ? '#f1f5f9' : '#1e293b',
                                                                fontSize: '1.125rem',
                                                                fontWeight: '600',
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                gap: '8px'
                                                            }}>
                                                                <MdQrCode2 size={24} /> Manage Clinic QR Codes ({doctorClinics[doctor.id].length})
                                                            </h3>
                                                            
                                                            {doctorClinics[doctor.id].length === 0 ? (
                                                                <p style={{
                                                                    color: darkMode ? '#94a3b8' : '#64748b',
                                                                    fontSize: '0.875rem',
                                                                    margin: 0
                                                                }}>No clinics found for this doctor</p>
                                                            ) : (
                                                                <div style={{
                                                                    display: 'flex',
                                                                    flexDirection: 'column',
                                                                    gap: '12px'
                                                                }}>
                                                                    {doctorClinics[doctor.id].map((clinic) => (
                                                                        <div
                                                                            key={clinic.id}
                                                                            style={{
                                                                                background: darkMode ? '#1e293b' : 'white',
                                                                                border: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`,
                                                                                borderRadius: '12px',
                                                                                padding: '16px',
                                                                                display: 'flex',
                                                                                justifyContent: 'space-between',
                                                                                alignItems: 'center',
                                                                                flexWrap: 'wrap',
                                                                                gap: '12px'
                                                                            }}
                                                                        >
                                                                            {/* Clinic Info */}
                                                                            <div style={{ flex: '1', minWidth: '250px' }}>
                                                                                <div style={{
                                                                                    display: 'flex',
                                                                                    alignItems: 'center',
                                                                                    gap: '8px',
                                                                                    marginBottom: '8px'
                                                                                }}>
                                                                                    <h4 style={{
                                                                                        margin: 0,
                                                                                        fontSize: '1rem',
                                                                                        fontWeight: '600',
                                                                                        color: darkMode ? '#f1f5f9' : '#1e293b'
                                                                                    }}>
                                                                                        {clinic.clinicName}
                                                                                    </h4>
                                                                                    {clinic.isDefault && (
                                                                                        <span style={{
                                                                                            padding: '2px 8px',
                                                                                            borderRadius: '6px',
                                                                                            fontSize: '0.7rem',
                                                                                            fontWeight: '600',
                                                                                            background: '#3b82f6',
                                                                                            color: 'white'
                                                                                        }}>Default</span>
                                                                                    )}
                                                                                </div>
                                                                                <p style={{
                                                                                    margin: '0 0 8px 0',
                                                                                    fontSize: '0.875rem',
                                                                                    color: darkMode ? '#94a3b8' : '#64748b'
                                                                                }}>
                                                                                    📍 {clinic.location}
                                                                                </p>
                                                                                <div style={{
                                                                                    display: 'flex',
                                                                                    alignItems: 'center',
                                                                                    gap: '8px',
                                                                                    flexWrap: 'wrap'
                                                                                }}>
                                                                                    <span style={{
                                                                                        padding: '4px 10px',
                                                                                        borderRadius: '8px',
                                                                                        fontSize: '0.75rem',
                                                                                        fontWeight: '600',
                                                                                        background: clinic.status === 'active' ? '#d1fae5' :
                                                                                                  clinic.status === 'pending' ? '#fef3c7' : 
                                                                                                  clinic.status === 'generated' ? '#d1fae5' : '#fee2e2',
                                                                                        color: clinic.status === 'active' ? '#065f46' :
                                                                                              clinic.status === 'pending' ? '#92400e' : 
                                                                                              clinic.status === 'generated' ? '#065f46' : '#991b1b'
                                                                                    }}>
                                                                                        {clinic.status}
                                                                                    </span>
                                                                                    {clinic.totalScans !== undefined && (
                                                                                        <span style={{
                                                                                            fontSize: '0.75rem',
                                                                                            color: darkMode ? '#94a3b8' : '#64748b'
                                                                                        }}>
                                                                                            📊 {clinic.totalScans} scans
                                                                                        </span>
                                                                                    )}
                                                                                </div>
                                                                            </div>

                                                                            {/* Action Buttons */}
                                                                            <div style={{
                                                                                display: 'flex',
                                                                                gap: '8px',
                                                                                flexWrap: 'wrap'
                                                                            }}>
                                                                                <button
                                                                                    onClick={() => revokeClinicQR(clinic.id, clinic.clinicName, doctor.id)}
                                                                                    disabled={!clinic.qrCodeImageUrl || clinic.status === 'revoked'}
                                                                                    style={{
                                                                                        padding: '8px 16px',
                                                                                        background: (clinic.qrCodeImageUrl && clinic.status !== 'revoked') ? '#f59e0b' : darkMode ? '#334155' : '#e2e8f0',
                                                                                        color: (clinic.qrCodeImageUrl && clinic.status !== 'revoked') ? 'white' : darkMode ? '#64748b' : '#94a3b8',
                                                                                        border: 'none',
                                                                                        borderRadius: '8px',
                                                                                        cursor: (clinic.qrCodeImageUrl && clinic.status !== 'revoked') ? 'pointer' : 'not-allowed',
                                                                                        display: 'inline-flex',
                                                                                        alignItems: 'center',
                                                                                        gap: '6px',
                                                                                        fontSize: '0.875rem',
                                                                                        fontWeight: '600',
                                                                                        transition: 'all 0.2s'
                                                                                    }}
                                                                                    title={!clinic.qrCodeImageUrl ? 'No QR code to revoke' : 'Revoke this clinic\'s QR code'}
                                                                                >
                                                                                    <MdBlock size={16} /> Revoke
                                                                                </button>
                                                                                <button
                                                                                    onClick={() => deleteClinic(clinic.id, clinic.clinicName, clinic.isDefault, doctor.id)}
                                                                                    disabled={clinic.isDefault}
                                                                                    style={{
                                                                                        padding: '8px 16px',
                                                                                        background: clinic.isDefault ? (darkMode ? '#334155' : '#e2e8f0') : '#ef4444',
                                                                                        color: clinic.isDefault ? (darkMode ? '#64748b' : '#94a3b8') : 'white',
                                                                                        border: 'none',
                                                                                        borderRadius: '8px',
                                                                                        cursor: clinic.isDefault ? 'not-allowed' : 'pointer',
                                                                                        display: 'inline-flex',
                                                                                        alignItems: 'center',
                                                                                        gap: '6px',
                                                                                        fontSize: '0.875rem',
                                                                                        fontWeight: '600',
                                                                                        transition: 'all 0.2s'
                                                                                    }}
                                                                                    title={clinic.isDefault ? 'Cannot delete default clinic' : 'Delete this clinic permanently'}
                                                                                >
                                                                                    <MdDelete size={16} /> Delete
                                                                                </button>
                                                                            </div>
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            )}
                                            </>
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
