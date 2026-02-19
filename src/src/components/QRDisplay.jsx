import { useState, useEffect } from 'react';
import { MdQrCode2, MdDownload, MdRefresh, MdContentCopy, MdCheck, MdAdd } from 'react-icons/md';
import { getUser } from '../utils/roleAuth';
import './QRDisplay.css';

const QRDisplay = () => {
    const [clinics, setClinics] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [copiedClinicId, setCopiedClinicId] = useState(null);
    const [showNewClinicForm, setShowNewClinicForm] = useState(false);
    const [newClinicData, setNewClinicData] = useState({ clinicName: '', location: '' });
    const user = getUser();
    const doctorId = user?.id || localStorage.getItem('userId');

    const fetchClinics = async () => {
        try {
            const response = await fetch(`/api/qr/clinics/${doctorId}`);
            const data = await response.json();

            if (data.success) {
                setClinics(data.clinics || []);
            }
        } catch (err) {
            console.error('Error fetching clinics:', err);
        }
    };

    const requestNewClinic = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        
        try {
            const response = await fetch('/api/qr/request-clinic', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    doctorId,
                    clinicName: newClinicData.clinicName,
                    location: newClinicData.location
                }),
            });

            const data = await response.json();

            if (data.success) {
                setNewClinicData({ clinicName: '', location: '' });
                setShowNewClinicForm(false);
                fetchClinics(); // Refresh the list
            } else {
                setError(data.message || 'Failed to submit clinic request');
            }
        } catch (err) {
            setError('An error occurred while submitting request.');
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleDownload = (clinic) => {
        if (!clinic?.qrCodeImageUrl) return;
        
        const link = document.createElement('a');
        link.href = clinic.qrCodeImageUrl;
        link.download = `QR_${clinic.clinicName.replace(/\s+/g, '_')}_${clinic.id}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const handleCopyLink = (clinic) => {
        if (!clinic?.qrCode) return;
        
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(clinic.qrCode).then(() => {
                setCopiedClinicId(clinic.id);
                setTimeout(() => setCopiedClinicId(null), 2000);
            }).catch(err => {
                console.error('Failed to copy:', err);
                fallbackCopy(clinic.qrCode);
            });
        } else {
            fallbackCopy(clinic.qrCode);
        }
    };

    const fallbackCopy = (text) => {
        const textArea = document.createElement('textarea');
        textArea.value = text;
        textArea.style.position = 'fixed';
        textArea.style.left = '-999999px';
        document.body.appendChild(textArea);
        textArea.select();
        try {
            document.execCommand('copy');
            setCopiedClinicId(text);
            setTimeout(() => setCopiedClinicId(null), 2000);
        } catch (err) {
            console.error('Fallback copy failed:', err);
        }
        document.body.removeChild(textArea);
    };

    useEffect(() => {
        if (!doctorId) return;

        fetchClinics();

        // Poll for updates (for pending clinic requests)
        const interval = setInterval(() => {
            fetchClinics();
        }, 10000); // Every 10 seconds

        return () => clearInterval(interval);
    }, [doctorId]);

    if (!doctorId) {
        return (
            <div className="qr-display-container">
                <div className="qr-error">
                    Please log in to access QR code features.
                </div>
            </div>
        );
    }

    const generatedClinics = clinics.filter(c => c.status === 'generated');
    const pendingClinics = clinics.filter(c => c.status === 'pending');

    return (
        <div className="qr-display-container">
            <div className="qr-display-header">
                <h3 className="qr-display-title">
                    <MdQrCode2 /> Your Clinic QR Codes
                </h3>
                <p className="qr-display-subtitle">
                    Share these QR codes with patients to track referrals per clinic
                </p>
            </div>

            {error && (
                <div className="qr-error">
                    {error}
                </div>
            )}

            {/* Add New Clinic Button */}
            {!showNewClinicForm && (
                <button 
                    onClick={() => setShowNewClinicForm(true)} 
                    className="qr-btn qr-btn-primary"
                    style={{ marginBottom: '24px' }}
                >
                    <MdAdd /> Request QR for New Clinic
                </button>
            )}

            {/* New Clinic Request Form */}
            {showNewClinicForm && (
                <div className="new-clinic-form-container">
                    <h4>Request QR Code for New Clinic</h4>
                    <form onSubmit={requestNewClinic} className="new-clinic-form">
                        <div className="form-group">
                            <label htmlFor="clinicName">Clinic Name *</label>
                            <input
                                type="text"
                                id="clinicName"
                                value={newClinicData.clinicName}
                                onChange={(e) => setNewClinicData({...newClinicData, clinicName: e.target.value})}
                                required
                                placeholder="Enter clinic name"
                            />
                        </div>
                        <div className="form-group">
                            <label htmlFor="location">Location *</label>
                            <input
                                type="text"
                                id="location"
                                value={newClinicData.location}
                                onChange={(e) => setNewClinicData({...newClinicData, location: e.target.value})}
                                required
                                placeholder="Enter clinic location"
                            />
                        </div>
                        <div className="form-actions">
                            <button type="submit" className="qr-btn qr-btn-primary" disabled={loading}>
                                {loading ? 'Submitting...' : 'Submit Request'}
                            </button>
                            <button 
                                type="button" 
                                className="qr-btn qr-btn-secondary" 
                                onClick={() => {
                                    setShowNewClinicForm(false);
                                    setNewClinicData({ clinicName: '', location: '' });
                                }}
                            >
                                Cancel
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Pending Clinic Requests */}
            {pendingClinics.length > 0 && (
                <div className="pending-clinics-section">
                    <h4>Pending Clinic Requests</h4>
                    {pendingClinics.map(clinic => (
                        <div key={clinic.id} className="clinic-card pending">
                            <div className="clinic-header">
                                <h5>{clinic.clinicName} {clinic.isDefault && <span className="default-badge">Default</span>}</h5>
                                <span className="status-badge pending">Pending Approval</span>
                            </div>
                            <p className="clinic-location">{clinic.location}</p>
                            <p className="clinic-requested">Requested: {new Date(clinic.requestedAt).toLocaleString()}</p>
                        </div>
                    ))}
                </div>
            )}

            {/* Generated Clinic QR Codes */}
            {generatedClinics.length > 0 ? (
                <>
                    <div style={{
                        marginTop: '32px',
                        marginBottom: '16px',
                        textAlign: 'center'
                    }}>
                        <h3 style={{
                            fontSize: '1.5rem',
                            color: 'var(--text-primary, #1e293b)',
                            margin: '0 0 8px 0',
                            fontWeight: '600'
                        }}>
                            {generatedClinics.length === 1 ? 'Your QR Code' : `Your QR Codes (${generatedClinics.length})`}
                        </h3>
                        <p style={{
                            color: 'var(--text-secondary, #64748b)',
                            fontSize: '0.9rem',
                            margin: 0
                        }}>
                            Print or share these QR codes at your clinic{generatedClinics.length > 1 ? 's' : ''}
                        </p>
                    </div>
                    <div className="clinics-grid">
                   {generatedClinics.map((clinic) => (
                        <div key={clinic.id} className="clinic-card">
                            <div className="clinic-header">
                                <h4>{clinic.clinicName} {clinic.isDefault && <span className="default-badge">Default</span>}</h4>
                                <span className="status-badge generated">Active</span>
                            </div>
                            <p className="clinic-location">{clinic.location}</p>
                            
                            <div className="qr-image-container">
                                <img
                                    src={clinic.qrCodeImageUrl}
                                    alt={`QR Code for ${clinic.clinicName}`}
                                    className="qr-image"
                                    loading="lazy"
                                />
                            </div>

                            <div className="qr-info">
                                <div className="qr-info-item qr-info-item-with-button">
                                    <span className="qr-info-label">Form URL:</span>
                                    <div className="qr-copy-btn-wrapper">
                                        <code className="qr-info-value qr-info-value-with-copy">{clinic.qrCode}</code>
                                        <button 
                                            onClick={() => handleCopyLink(clinic)} 
                                            className={`qr-copy-btn ${copiedClinicId === clinic.id ? 'copied' : ''}`}
                                            title={copiedClinicId === clinic.id ? "Copied!" : "Copy link"}
                                        >
                                            {copiedClinicId === clinic.id ? <MdCheck /> : <MdContentCopy />}
                                            {copiedClinicId === clinic.id ? 'Copied!' : 'Copy'}
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <div className="qr-actions">
                                <button onClick={() => handleDownload(clinic)} className="qr-btn qr-btn-primary">
                                    <MdDownload /> Download QR
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
                </>
            ) : pendingClinics.length === 0 ? (
                <div className="qr-empty">
                    <MdQrCode2 size={64} style={{ opacity: 0.3 }} />
                    <p>No clinics with QR codes yet</p>
                    <p style={{ fontSize: '14px', color: '#64748b' }}>
                        Your first clinic QR code will be generated automatically when admin approves your registration
                    </p>
                </div>
            ) : null}
        </div>
    );
};

export default QRDisplay;
