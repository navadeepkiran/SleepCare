import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { MdArrowBack, MdPerson } from 'react-icons/md';

const PatientResponsesPage = () => {
    const [darkMode, setDarkMode] = useState(false);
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
        fetch(`/api/doctors/${doctorId}/patients/${patientId}/responses`)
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
            <div style={{
                display: 'grid',
                gap: '12px',
                marginTop: '12px'
            }}>
                {Object.entries(formData).map(([key, value]) => (
                    <div key={key} style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px',
                        padding: '12px 16px',
                        background: darkMode ? '#1e293b' : '#f8fafc',
                        borderRadius: '8px'
                    }}>
                        <span style={{
                            fontWeight: '600',
                            color: darkMode ? '#94a3b8' : '#64748b',
                            fontSize: '0.875rem',
                            textTransform: 'capitalize'
                        }}>
                            {key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase())}:
                        </span>
                        <span style={{
                            color: darkMode ? '#f1f5f9' : '#1e293b',
                            wordBreak: 'break-word'
                        }}>
                            {typeof value === 'object' ? JSON.stringify(value) : String(value)}
                        </span>
                    </div>
                ))}
            </div>
        );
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
                    maxWidth: '1200px',
                    margin: '0 auto'
                }}>
                    {/* Header */}
                    <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '16px',
                        marginBottom: '32px',
                        padding: '20px',
                        background: darkMode ? '#0f172a' : '#f8fafc',
                        borderRadius: '12px',
                        boxShadow: darkMode ? '0 1px 3px rgba(0,0,0,0.3)' : '0 1px 3px rgba(0,0,0,0.08)'
                    }}>
                        <button
                            onClick={() => navigate('/doctor/responses')}
                            style={{
                                padding: '12px',
                                background: darkMode ? '#334155' : '#e2e8f0',
                                border: 'none',
                                borderRadius: '8px',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                color: darkMode ? '#e2e8f0' : '#1e293b',
                                transition: 'all 0.2s ease'
                            }}
                            onMouseEnter={(e) => {
                                e.target.style.background = darkMode ? '#475569' : '#cbd5e1';
                            }}
                            onMouseLeave={(e) => {
                                e.target.style.background = darkMode ? '#334155' : '#e2e8f0';
                            }}
                        >
                            <MdArrowBack size={24} />
                        </button>
                        <div style={{ flex: 1 }}>
                            <h1 style={{
                                fontSize: '2rem',
                                fontWeight: '700',
                                color: darkMode ? '#f1f5f9' : '#1e293b',
                                margin: '0 0 8px 0',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '12px'
                            }}>
                                <MdPerson /> Patient Response History
                            </h1>
                            {patient && (
                                <p style={{
                                    color: darkMode ? '#94a3b8' : '#64748b',
                                    margin: 0
                                }}>
                                    {patient.firstName} {patient.middleName} {patient.lastName} | {patient.email} | {patient.phoneNumber}
                                </p>
                            )}
                        </div>
                    </div>

                    {/* Loading/Error States */}
                    {loading && (
                        <div style={{
                            textAlign: 'center',
                            padding: '48px',
                            color: darkMode ? '#94a3b8' : '#64748b'
                        }}>
                            Loading...
                        </div>
                    )}

                    {error && (
                        <div style={{
                            padding: '24px',
                            background: '#fee2e2',
                            color: '#991b1b',
                            borderRadius: '12px',
                            marginBottom: '24px'
                        }}>
                            {error}
                        </div>
                    )}

                    {/* Patient Info Card */}
                    {!loading && !error && patient && (
                        <div style={{
                            background: darkMode ? '#0f172a' : 'white',
                            padding: '24px',
                            borderRadius: '12px',
                            border: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`,
                            marginBottom: '24px',
                            boxShadow: darkMode ? '0 1px 3px rgba(0,0,0,0.3)' : '0 1px 3px rgba(0,0,0,0.08)'
                        }}>
                            <h2 style={{
                                fontSize: '1.25rem',
                                color: darkMode ? '#f1f5f9' : '#1e293b',
                                marginBottom: '16px'
                            }}>
                                Patient Information
                            </h2>
                            <div style={{
                                display: 'grid',
                                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                                gap: '16px'
                            }}>
                                <div>
                                    <p style={{
                                        color: darkMode ? '#94a3b8' : '#64748b',
                                        fontSize: '0.875rem',
                                        margin: '0 0 4px 0'
                                    }}>Age</p>
                                    <p style={{
                                        color: darkMode ? '#f1f5f9' : '#1e293b',
                                        fontWeight: '600',
                                        margin: 0
                                    }}>{patient.age} years</p>
                                </div>
                                <div>
                                    <p style={{
                                        color: darkMode ? '#94a3b8' : '#64748b',
                                        fontSize: '0.875rem',
                                        margin: '0 0 4px 0'
                                    }}>Gender</p>
                                    <p style={{
                                        color: darkMode ? '#f1f5f9' : '#1e293b',
                                        fontWeight: '600',
                                        margin: 0
                                    }}>{patient.gender}</p>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Responses List */}
                    {!loading && !error && responses.length === 0 && (
                        <div style={{
                            textAlign: 'center',
                            padding: '48px',
                            background: darkMode ? '#0f172a' : 'white',
                            borderRadius: '12px',
                            border: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`,
                            color: darkMode ? '#94a3b8' : '#64748b',
                            boxShadow: darkMode ? '0 1px 3px rgba(0,0,0,0.3)' : '0 1px 3px rgba(0,0,0,0.08)'
                        }}>
                            <p style={{ fontSize: '1.1rem', margin: 0 }}>No responses found for this patient</p>
                        </div>
                    )}

                    {!loading && !error && responses.length > 0 && (
                        <div style={{
                            display: 'grid',
                            gap: '16px'
                        }}>
                            <h2 style={{
                                fontSize: '1.5rem',
                                color: darkMode ? '#f1f5f9' : '#1e293b',
                                marginBottom: '8px'
                            }}>
                                Form Responses ({responses.length})
                            </h2>
                            {responses.map((response, idx) => (
                                <div
                                    key={response.id}
                                    style={{
                                        background: darkMode ? '#0f172a' : 'white',
                                        padding: '24px',
                                        borderRadius: '12px',
                                        border: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`,
                                        boxShadow: darkMode ? '0 1px 3px rgba(0,0,0,0.3)' : '0 1px 3px rgba(0,0,0,0.08)'
                                    }}
                                >
                                    <div style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        marginBottom: '16px',
                                        paddingBottom: '12px',
                                        borderBottom: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`
                                    }}>
                                        <h3 style={{
                                            fontSize: '1.125rem',
                                            color: darkMode ? '#f1f5f9' : '#1e293b',
                                            margin: 0
                                        }}>
                                            Response #{responses.length - idx}
                                        </h3>
                                        <p style={{
                                            color: darkMode ? '#94a3b8' : '#64748b',
                                            fontSize: '0.875rem',
                                            margin: 0
                                        }}>
                                            {new Date(response.submittedAt).toLocaleString()}
                                        </p>
                                    </div>
                                    {renderFormData(response.formData)}
                                    <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'flex-end' }}>
                                        <a
                                            href={`/api/responses/${response.id}/pdf`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            style={{
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: '8px',
                                                padding: '10px 20px',
                                                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                                                color: 'white',
                                                textDecoration: 'none',
                                                borderRadius: '8px',
                                                fontSize: '0.875rem',
                                                fontWeight: '600',
                                                border: 'none',
                                                transition: 'all 0.2s ease',
                                                boxShadow: '0 2px 8px rgba(16, 185, 129, 0.3)'
                                            }}
                                            onMouseEnter={(e) => {
                                                e.target.style.transform = 'translateY(-2px)';
                                                e.target.style.boxShadow = '0 4px 12px rgba(16, 185, 129, 0.4)';
                                            }}
                                            onMouseLeave={(e) => {
                                                e.target.style.transform = 'translateY(0)';
                                                e.target.style.boxShadow = '0 2px 8px rgba(16, 185, 129, 0.3)';
                                            }}
                                        >
                                            <span style={{ fontSize: '1.25rem' }}>📄</span> Download Report
                                        </a>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div >
    );
};

export default PatientResponsesPage;
