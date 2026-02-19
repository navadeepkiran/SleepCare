import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { MdArrowBack, MdPerson } from 'react-icons/md';

const PatientResponsesPage = ({ darkMode }) => {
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
                gridTemplateColumns: '1fr',
                gap: '8px',
                marginTop: '12px'
            }}>
                {Object.entries(formData).map(([key, value]) => (
                    <div key={key} style={{
                        display: 'grid',
                        gridTemplateColumns: 'minmax(120px, 200px) 1fr',
                        gap: '16px',
                        padding: '12px 16px',
                        background: darkMode ? '#161b22' : '#f8fafc',
                        borderRadius: '8px',
                        alignItems: 'start'
                    }}>
                        <span style={{
                            fontWeight: '600',
                            color: darkMode ? '#8b949e' : '#64748b'
                        }}>
                            {key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase())}:
                        </span>
                        <span style={{
                            color: darkMode ? '#e6edf3' : '#1e293b',
                            wordBreak: 'break-word',
                            overflowWrap: 'anywhere',
                            minWidth: 0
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
            maxWidth: '100%',
            overflowX: 'hidden',
            background: darkMode ? '#0d1117' : '#f8fafc'
        }}>
            <div style={{
                background: darkMode ? '#161b22' : '#fff',
                minHeight: '100vh',
                width: '100%',
                padding: '40px'
            }}>
                <div style={{
                    width: '100%',
                    maxWidth: '100%',
                    margin: '0'
                }}>
                    {/* Header */}
                    <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '16px',
                        marginBottom: '24px',
                        padding: '16px',
                        background: darkMode ? '#0d1117' : '#f8fafc',
                        borderRadius: '16px'
                    }}>
                        <button
                            onClick={() => navigate('/doctor/responses')}
                            style={{
                                padding: '12px',
                                background: darkMode ? '#21262d' : '#e2e8f0',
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
                        <div style={{ flex: 1 }}>
                            <h1 style={{
                                fontSize: '2rem',
                                fontWeight: '700',
                                color: darkMode ? '#e6edf3' : '#1e293b',
                                margin: '0 0 8px 0',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '12px'
                            }}>
                                <MdPerson /> Patient Response History
                            </h1>
                            {patient && (
                                <p style={{
                                    color: darkMode ? '#8b949e' : '#64748b',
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
                            display: 'flex',
                            justifyContent: 'center',
                            alignItems: 'center',
                            minHeight: '200px',
                            padding: '48px'
                        }}>
                            <div className="spinner" />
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
                            background: darkMode ? '#161b22' : 'white',
                            padding: '20px',
                            borderRadius: '16px',
                            border: `1px solid ${darkMode ? '#30363d' : '#e2e8f0'}`,
                            marginBottom: '24px'
                        }}>
                            <h2 style={{
                                fontSize: '1.25rem',
                                color: darkMode ? '#e6edf3' : '#1e293b',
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
                                        color: darkMode ? '#8b949e' : '#64748b',
                                        fontSize: '0.875rem',
                                        margin: '0 0 4px 0'
                                    }}>Age</p>
                                    <p style={{
                                        color: darkMode ? '#e6edf3' : '#1e293b',
                                        fontWeight: '600',
                                        margin: 0
                                    }}>{patient.age} years</p>
                                </div>
                                <div>
                                    <p style={{
                                        color: darkMode ? '#8b949e' : '#64748b',
                                        fontSize: '0.875rem',
                                        margin: '0 0 4px 0'
                                    }}>Gender</p>
                                    <p style={{
                                        color: darkMode ? '#e6edf3' : '#1e293b',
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
                            background: darkMode ? '#161b22' : 'white',
                            borderRadius: '16px',
                            border: `1px solid ${darkMode ? '#30363d' : '#e2e8f0'}`,
                            color: darkMode ? '#8b949e' : '#64748b'
                        }}>
                            <p style={{ fontSize: '1.1rem' }}>No responses found for this patient</p>
                        </div>
                    )}

                    {!loading && !error && responses.length > 0 && (
                        <div style={{
                            display: 'grid',
                            gap: '16px'
                        }}>
                            <h2 style={{
                                fontSize: '1.5rem',
                                color: darkMode ? '#e6edf3' : '#1e293b',
                                marginBottom: '8px'
                            }}>
                                Form Responses ({responses.length})
                            </h2>
                            {responses.map((response, idx) => (
                                <div
                                    key={response.id}
                                    style={{
                                        background: darkMode ? '#161b22' : 'white',
                                        padding: '20px',
                                        borderRadius: '16px',
                                        border: `1px solid ${darkMode ? '#30363d' : '#e2e8f0'}`
                                    }}
                                >
                                    <div style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        marginBottom: '16px',
                                        paddingBottom: '12px',
                                        borderBottom: `1px solid ${darkMode ? '#30363d' : '#e2e8f0'}`
                                    }}>
                                        <h3 style={{
                                            fontSize: '1.125rem',
                                            color: darkMode ? '#e6edf3' : '#1e293b',
                                            margin: 0
                                        }}>
                                            Response #{responses.length - idx}
                                        </h3>
                                        <p style={{
                                            color: darkMode ? '#8b949e' : '#64748b',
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
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '8px',
                                                padding: '8px 16px',
                                                background: darkMode ? '#0d1117' : '#f0fdf4',
                                                color: '#10b981',
                                                textDecoration: 'none',
                                                borderRadius: '8px',
                                                fontSize: '0.875rem',
                                                fontWeight: '600',
                                                border: `1px solid ${darkMode ? '#30363d' : '#bbf7d0'}`,
                                                transition: 'all 0.2s ease'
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
