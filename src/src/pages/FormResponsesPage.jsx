import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { MdArrowBack, MdRefresh, MdAssignment } from 'react-icons/md';

const FormResponsesPage = () => {
    const [darkMode, setDarkMode] = useState(false);
    const [formResponses, setFormResponses] = useState([]);
    const [allDoctors, setAllDoctors] = useState([]);
    const [selectedDoctorFilter, setSelectedDoctorFilter] = useState('all');
    const [selectedClinicFilter, setSelectedClinicFilter] = useState('all');
    const [availableClinics, setAvailableClinics] = useState([]);
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    const fetchFormResponses = async () => {
        setLoading(true);
        try {
            const response = await fetch('/api/responses');
            const data = await response.json();
            if (data.success) {
                setFormResponses(data.responses);
            }
        } catch (error) {
            console.error('Error fetching form responses:', error);
        } finally {
            setLoading(false);
        }
    };

    const fetchAllDoctors = async () => {
        try {
            const response = await fetch('/api/admin/doctors');
            const data = await response.json();
            if (data.success) {
                setAllDoctors(data.doctors.filter(d => d.status === 'approved'));
            }
        } catch (error) {
            console.error('Error fetching doctors:', error);
        }
    };

    useEffect(() => {
        fetchFormResponses();
        fetchAllDoctors();
    }, []);

    // Update available clinics when responses or doctor filter changes
    useEffect(() => {
        updateAvailableClinics();
    }, [formResponses, selectedDoctorFilter]);

    const updateAvailableClinics = () => {
        if (selectedDoctorFilter === 'all') {
            // Get all unique clinics
            const clinicsMap = new Map();
            formResponses.forEach(response => {
                if (response.clinicName && response.clinicName !== 'N/A') {
                    const key = `${response.clinicName}|${response.clinicLocation || ''}`;
                    if (!clinicsMap.has(key)) {
                        clinicsMap.set(key, {
                            name: response.clinicName,
                            location: response.clinicLocation || '',
                            count: 0
                        });
                    }
                    clinicsMap.get(key).count++;
                }
            });
            setAvailableClinics(Array.from(clinicsMap.values()));
        } else {
            // Get clinics for selected doctor
            const selectedDoctor = allDoctors.find(d => d.id === selectedDoctorFilter);
            if (selectedDoctor) {
                const doctorName = `Dr. ${selectedDoctor.firstName} ${selectedDoctor.lastName}`;
                const clinicsMap = new Map();
                formResponses
                    .filter(r => r.doctorName.includes(doctorName))
                    .forEach(response => {
                        if (response.clinicName && response.clinicName !== 'N/A') {
                            const key = `${response.clinicName}|${response.clinicLocation || ''}`;
                            if (!clinicsMap.has(key)) {
                                clinicsMap.set(key, {
                                    name: response.clinicName,
                                    location: response.clinicLocation || '',
                                    count: 0
                                });
                            }
                            clinicsMap.get(key).count++;
                        }
                    });
                setAvailableClinics(Array.from(clinicsMap.values()));
            }
        }
        // Reset clinic filter when doctor changes
        setSelectedClinicFilter('all');
    };

    const filteredResponses = formResponses.filter(response => {
        // Filter by doctor
        if (selectedDoctorFilter !== 'all') {
            const selectedDoctor = allDoctors.find(d => d.id === selectedDoctorFilter);
            if (!selectedDoctor) return false;
            const doctorMatch = response.doctorName.includes(`${selectedDoctor.firstName} ${selectedDoctor.lastName}`);
            if (!doctorMatch) return false;
        }
        
        // Filter by clinic
        if (selectedClinicFilter !== 'all') {
            const [clinicName, clinicLocation] = selectedClinicFilter.split('|');
            const clinicMatch = response.clinicName === clinicName && 
                               (response.clinicLocation === clinicLocation || clinicLocation === '');
            if (!clinicMatch) return false;
        }
        
        return true;
    });

    const formatDate = (dateString) => {
        if (!dateString) return 'Invalid Date';
        try {
            const date = new Date(dateString);
            if (isNaN(date.getTime())) return 'Invalid Date';
            return date.toLocaleString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
                hour12: true
            });
        } catch (error) {
            return 'Invalid Date';
        }
    };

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
                                    borderRadius: '12px',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    color: darkMode ? '#f1f5f9' : '#1e293b',
                                    transition: 'all 0.2s'
                                }}
                            >
                                <MdArrowBack size={24} />
                            </button>
                            <div>
                                <h1 style={{
                                    fontSize: '2rem',
                                    fontWeight: '700',
                                    color: darkMode ? '#f1f5f9' : '#1e293b',
                                    margin: '0 0 4px 0',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '12px'
                                }}>
                                    <MdAssignment /> Form Responses
                                </h1>
                                <p style={{
                                    color: darkMode ? '#94a3b8' : '#64748b',
                                    margin: 0,
                                    fontSize: '0.875rem'
                                }}>
                                    View all form submissions across all doctors
                                </p>
                            </div>
                        </div>
                        <button
                            onClick={() => setDarkMode(!darkMode)}
                            style={{
                                padding: '10px 20px',
                                background: darkMode ? '#334155' : '#e2e8f0',
                                border: 'none',
                                borderRadius: '8px',
                                cursor: 'pointer',
                                color: darkMode ? '#f1f5f9' : '#1e293b',
                                fontWeight: '600'
                            }}
                        >
                            {darkMode ? '☀️ Light' : '🌙 Dark'}
                        </button>
                    </div>

                    {/* Stats and Filter */}
                    <div style={{
                        display: 'grid',
                        gridTemplateColumns: 'auto 1fr',
                        gap: '20px',
                        marginBottom: '30px'
                    }}>
                        <div style={{
                            background: darkMode ? '#0f172a' : 'white',
                            padding: '24px',
                            borderRadius: '16px',
                            border: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '16px'
                        }}>
                            <div style={{
                                width: '60px',
                                height: '60px',
                                borderRadius: '12px',
                                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: 'white',
                                fontSize: '1.5rem',
                                fontWeight: '700'
                            }}>
                                {filteredResponses.length}
                            </div>
                            <div>
                                <p style={{
                                    margin: 0,
                                    color: darkMode ? '#94a3b8' : '#64748b',
                                    fontSize: '0.875rem'
                                }}>
                                    {selectedDoctorFilter === 'all' ? 'Total Responses' : 'Filtered Responses'}
                                </p>
                                <p style={{
                                    margin: '4px 0 0 0',
                                    color: darkMode ? '#f1f5f9' : '#1e293b',
                                    fontSize: '1.25rem',
                                    fontWeight: '600'
                                }}>
                                    Form Submissions
                                </p>
                            </div>
                        </div>

                        <div style={{
                            background: darkMode ? '#0f172a' : 'white',
                            padding: '24px',
                            borderRadius: '12px',
                            border: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '12px',
                            flexWrap: 'wrap'
                        }}>
                            {/* Doctor Filter */}
                            <select
                                value={selectedDoctorFilter}
                                onChange={(e) => setSelectedDoctorFilter(e.target.value)}
                                style={{
                                    minWidth: '200px',
                                    flex: '1',
                                    padding: '12px 16px',
                                    background: darkMode ? '#334155' : '#f8fafc',
                                    border: `1px solid ${darkMode ? '#475569' : '#e2e8f0'}`,
                                    borderRadius: '8px',
                                    color: darkMode ? '#e2e8f0' : '#64748b',
                                    cursor: 'pointer',
                                    fontSize: '0.875rem',
                                    fontWeight: '500'
                                }}
                            >
                                <option value="all">All Doctors ({formResponses.length} responses)</option>
                                {allDoctors.map(doctor => {
                                    const count = formResponses.filter(r =>
                                        r.doctorName.includes(`${doctor.firstName} ${doctor.lastName}`)
                                    ).length;
                                    return (
                                        <option key={doctor.id} value={doctor.id}>
                                            Dr. {doctor.firstName} {doctor.lastName} ({count} responses)
                                        </option>
                                    );
                                })}
                            </select>

                            {/* Clinic Filter */}
                            <select
                                value={selectedClinicFilter}
                                onChange={(e) => setSelectedClinicFilter(e.target.value)}
                                style={{
                                    minWidth: '200px',
                                    flex: '1',
                                    padding: '12px 16px',
                                    background: darkMode ? '#334155' : '#f8fafc',
                                    border: `1px solid ${darkMode ? '#475569' : '#e2e8f0'}`,
                                    borderRadius: '8px',
                                    color: darkMode ? '#e2e8f0' : '#64748b',
                                    cursor: 'pointer',
                                    fontSize: '0.875rem',
                                    fontWeight: '500'
                                }}
                            >
                                <option value="all">All Clinics ({formResponses.filter(r => {
                                    if (selectedDoctorFilter === 'all') return true;
                                    const selectedDoctor = allDoctors.find(d => d.id === selectedDoctorFilter);
                                    if (!selectedDoctor) return false;
                                    return r.doctorName.includes(`${selectedDoctor.firstName} ${selectedDoctor.lastName}`);
                                }).length} responses)</option>
                                {availableClinics.map((clinic, idx) => (
                                    <option 
                                        key={idx} 
                                        value={`${clinic.name}|${clinic.location}`}
                                    >
                                        {clinic.name} - {clinic.location || 'No Location'} ({clinic.count} responses)
                                    </option>
                                ))}
                            </select>

                            <button
                                onClick={fetchFormResponses}
                                style={{
                                    padding: '12px 20px',
                                    background: darkMode ? '#334155' : '#f1f5f9',
                                    border: 'none',
                                    borderRadius: '8px',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    color: darkMode ? '#e2e8f0' : '#64748b',
                                    fontWeight: '600',
                                    fontSize: '0.875rem',
                                    transition: 'all 0.2s ease'
                                }}
                                onMouseEnter={(e) => {
                                    e.target.style.background = darkMode ? '#475569' : '#e2e8f0';
                                }}
                                onMouseLeave={(e) => {
                                    e.target.style.background = darkMode ? '#334155' : '#f1f5f9';
                                }}
                            >
                                <MdRefresh size={18} /> Refresh
                            </button>
                        </div>
                    </div>

                    {/* Responses List */}
                    <div style={{
                        background: darkMode ? '#0f172a' : 'white',
                        padding: '32px',
                        borderRadius: '16px',
                        border: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`
                    }}>
                        {loading && <p style={{ color: darkMode ? '#94a3b8' : '#64748b' }}>Loading...</p>}

                        {!loading && filteredResponses.length === 0 && (
                            <div style={{
                                textAlign: 'center',
                                padding: '48px 24px',
                                color: darkMode ? '#94a3b8' : '#64748b'
                            }}>
                                <MdAssignment size={64} style={{ opacity: 0.3, marginBottom: '16px' }} />
                                <p style={{ fontSize: '1.1rem' }}>No form responses found</p>
                            </div>
                        )}

                        {!loading && filteredResponses.length > 0 && (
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
                                            }}>Patient Name</th>
                                            <th style={{
                                                padding: '12px',
                                                textAlign: 'left',
                                                color: darkMode ? '#f1f5f9' : '#1e293b',
                                                fontWeight: '600'
                                            }}>Doctor</th>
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
                                            }}>Contact</th>
                                            <th style={{
                                                padding: '12px',
                                                textAlign: 'left',
                                                color: darkMode ? '#f1f5f9' : '#1e293b',
                                                fontWeight: '600'
                                            }}>Date Submitted</th>
                                            <th style={{
                                                padding: '12px',
                                                textAlign: 'left',
                                                color: darkMode ? '#f1f5f9' : '#1e293b',
                                                fontWeight: '600'
                                            }}>Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredResponses.map((response) => (
                                            <tr key={response.id} style={{
                                                borderBottom: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`
                                            }}>
                                                <td style={{
                                                    padding: '16px 12px',
                                                    color: darkMode ? '#f1f5f9' : '#1e293b'
                                                }}>
                                                    {response.patientName}
                                                </td>
                                                <td style={{
                                                    padding: '16px 12px',
                                                    color: darkMode ? '#94a3b8' : '#64748b',
                                                    fontSize: '0.875rem'
                                                }}>
                                                    {response.doctorName}
                                                </td>
                                                <td style={{
                                                    padding: '16px 12px',
                                                    color: darkMode ? '#94a3b8' : '#64748b',
                                                    fontSize: '0.875rem'
                                                }}>
                                                    {response.hospitalLocation}
                                                </td>
                                                <td style={{
                                                    padding: '16px 12px',
                                                    color: darkMode ? '#94a3b8' : '#64748b',
                                                    fontSize: '0.875rem'
                                                }}>
                                                    {response.email || response.phoneNumber || 'N/A'}
                                                </td>
                                                <td style={{
                                                    padding: '16px 12px',
                                                    color: darkMode ? '#94a3b8' : '#64748b',
                                                    fontSize: '0.875rem'
                                                }}>
                                                    {formatDate(response.submittedAt || response.date)}
                                                </td>
                                                <td style={{
                                                    padding: '16px 12px',
                                                }}>
                                                    <a
                                                        href={`/api/responses/${response.id}/pdf`}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        style={{
                                                            display: 'inline-flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'center',
                                                            padding: '6px 12px',
                                                            borderRadius: '6px',
                                                            background: darkMode ? '#1e293b' : '#f0fdf4',
                                                            color: '#10b981',
                                                            textDecoration: 'none',
                                                            fontSize: '0.875rem',
                                                            fontWeight: '600',
                                                            border: `1px solid ${darkMode ? '#334155' : '#bbf7d0'}`
                                                        }}
                                                    >
                                                        PDF
                                                    </a>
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
        </div>
    );
};

export default FormResponsesPage;
