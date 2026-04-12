import { useState, useEffect } from 'react';
import { MdQrCode2, MdDownload, MdContentCopy, MdCheck, MdAdd, MdVisibility, MdVisibilityOff, MdStore } from 'react-icons/md';
import { getUser } from '../utils/roleAuth';
import { authFetch } from '../utils/auth';
import './QRDisplay.css';

const QRDisplay = () => {
    const [clinics, setClinics] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [copiedClinicId, setCopiedClinicId] = useState(null);
    const [showQRClinicId, setShowQRClinicId] = useState(null);
    const [showNewClinicForm, setShowNewClinicForm] = useState(false);
    const [newClinicData, setNewClinicData] = useState({ clinicName: '', location: '' });
    const user = getUser();
    const doctorId = user?.id || localStorage.getItem('userId');

    const fetchClinics = async () => {
        try {
            const response = await authFetch(`/api/qr/clinics/${doctorId}`);
            const data = await response.json();
            if (data.success) setClinics(data.clinics || []);
        } catch (err) {
            console.error('Error fetching clinics:', err);
        }
    };

    const requestNewClinic = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        try {
            const response = await authFetch('/api/qr/request-clinic', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ doctorId, clinicName: newClinicData.clinicName, location: newClinicData.location }),
            });
            const data = await response.json();
            if (data.success) {
                setNewClinicData({ clinicName: '', location: '' });
                setShowNewClinicForm(false);
                fetchClinics();
            } else {
                setError(data.message || 'Failed to submit clinic request');
            }
        } catch (err) {
            setError('An error occurred while submitting request.');
        } finally {
            setLoading(false);
        }
    };

    const handleDownload = async (clinic) => {
        if (!clinic?.qrCodeImageUrl) return;
        try {
            const response = await fetch(clinic.qrCodeImageUrl);
            const blob = await response.blob();
            const blobUrl = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = blobUrl;
            link.download = `QR_${clinic.clinicName.replace(/\s+/g, '_')}_${clinic.id}.png`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(blobUrl);
        } catch (err) {
            window.open(clinic.qrCodeImageUrl, '_blank');
        }
    };

    const handleCopyLink = (clinic) => {
        if (!clinic?.qrCode) return;
        const copy = (text) => {
            if (navigator.clipboard?.writeText) {
                navigator.clipboard.writeText(text).then(() => {
                    setCopiedClinicId(clinic.id);
                    setTimeout(() => setCopiedClinicId(null), 2000);
                }).catch(() => fallbackCopy(text, clinic.id));
            } else fallbackCopy(text, clinic.id);
        };
        copy(clinic.qrCode);
    };

    const fallbackCopy = (text, id) => {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.left = '-999999px';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); setCopiedClinicId(id); setTimeout(() => setCopiedClinicId(null), 2000); } catch {}
        document.body.removeChild(ta);
    };

    const toggleShowQR = (clinicId) => {
        setShowQRClinicId(prev => prev === clinicId ? null : clinicId);
    };

    useEffect(() => {
        if (!doctorId) return;
        fetchClinics();
        const interval = setInterval(fetchClinics, 10000);
        return () => clearInterval(interval);
    }, [doctorId]);

    if (!doctorId) {
        return (
            <div className="qr-display-container">
                <div className="qr-error">Please log in to access QR code features.</div>
            </div>
        );
    }

    const generatedClinics = clinics.filter(c => c.status === 'generated');
    const pendingClinics = clinics.filter(c => c.status === 'pending');

    return (
        <div className="qr-display-container">
            {/* Header */}
            <div className="qr-display-header">
                <div>
                    <h3 className="qr-display-title">
                        <MdQrCode2 /> My Clinic QR Codes
                    </h3>
                    <p className="qr-display-subtitle">Manage and share QR codes for your clinics</p>
                </div>
                {!showNewClinicForm && user?.status !== 'pending_final_approval' && (
                    <button onClick={() => setShowNewClinicForm(true)} className="qr-btn qr-btn-primary">
                        <MdAdd /> Request New Clinic
                    </button>
                )}
            </div>

            {/* Account Under Process Alert */}
            {user?.status === 'pending_final_approval' && (
                <div style={{
                    background: 'rgba(0, 200, 220, 0.08)',
                    border: '1px solid rgba(0, 200, 220, 0.2)',
                    borderRadius: '12px',
                    padding: '24px',
                    marginBottom: '24px',
                    textAlign: 'center'
                }}>
                    <div style={{ fontSize: '32px', marginBottom: '12px' }}>🕐</div>
                    <h4 style={{ color: 'rgba(0, 230, 255, 0.9)', margin: '0 0 8px 0', fontSize: '1.1rem' }}>Profile Under Review</h4>
                    <p style={{ color: '#8A8F98', margin: 0, fontSize: '0.9rem', lineHeight: 1.5 }}>
                        Your details are being reviewed for final activation.
                        Your unique QR code will appear here automatically once approved.
                    </p>
                </div>
            )}

            {error && <div className="qr-error">{error}</div>}

            {/* New Clinic Form */}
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
                                onChange={(e) => setNewClinicData({ ...newClinicData, clinicName: e.target.value })}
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
                                onChange={(e) => setNewClinicData({ ...newClinicData, location: e.target.value })}
                                required
                                placeholder="Enter clinic location"
                            />
                        </div>
                        <div className="form-actions">
                            <button type="submit" className="qr-btn qr-btn-primary" disabled={loading}>
                                {loading ? 'Submitting…' : 'Submit Request'}
                            </button>
                            <button
                                type="button"
                                className="qr-btn qr-btn-secondary"
                                onClick={() => { setShowNewClinicForm(false); setNewClinicData({ clinicName: '', location: '' }); }}
                            >
                                Cancel
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Pending clinics */}
            {pendingClinics.length > 0 && (
                <div className="pending-clinics-section">
                    <p className="pending-section-label">Pending Approval</p>
                    {pendingClinics.map(clinic => (
                        <div key={clinic.id} className="pending-clinic-alert">
                            <MdStore size={18} style={{ color: '#fbbf24', flexShrink: 0, marginTop: 2 }} />
                            <div>
                                <div className="pending-clinic-name">
                                    {clinic.clinicName}
                                    {clinic.isDefault && <span className="default-badge" style={{ marginLeft: 8 }}>Default</span>}
                                </div>
                                <div className="pending-clinic-location">{clinic.location}</div>
                            </div>
                            <span style={{ marginLeft: 'auto', fontSize: '0.72rem', color: '#8A8F98', whiteSpace: 'nowrap' }}>
                                Awaiting admin approval
                            </span>
                        </div>
                    ))}
                </div>
            )}

            {/* Generated clinics list */}
            {generatedClinics.length > 0 ? (
                <div className="clinic-list">
                    {generatedClinics.map(clinic => (
                        <div key={clinic.id} className="clinic-row">
                            <div className="clinic-row-main">
                                <div className="clinic-row-icon">
                                    <MdStore />
                                </div>
                                <div className="clinic-row-info">
                                    <div className="clinic-row-name">
                                        {clinic.clinicName}
                                        {clinic.isDefault && <span className="default-badge">Default</span>}
                                        <span className="status-badge generated">Active</span>
                                    </div>
                                    <div className="clinic-row-location">{clinic.location}</div>
                                </div>
                                <div className="clinic-row-actions">
                                    <button
                                        className={`qr-action-btn qr-action-btn-show ${showQRClinicId === clinic.id ? 'active' : ''}`}
                                        onClick={() => toggleShowQR(clinic.id)}
                                    >
                                        {showQRClinicId === clinic.id ? <MdVisibilityOff size={14} /> : <MdVisibility size={14} />}
                                        {showQRClinicId === clinic.id ? 'Hide QR' : 'Show QR'}
                                    </button>
                                    <button
                                        className="qr-action-btn qr-action-btn-download"
                                        onClick={() => handleDownload(clinic)}
                                    >
                                        <MdDownload size={14} /> Download
                                    </button>
                                    <button
                                        className={`qr-action-btn qr-action-btn-copy ${copiedClinicId === clinic.id ? 'copied' : ''}`}
                                        onClick={() => handleCopyLink(clinic)}
                                    >
                                        {copiedClinicId === clinic.id ? <MdCheck size={14} /> : <MdContentCopy size={14} />}
                                        {copiedClinicId === clinic.id ? 'Copied!' : 'Copy Link'}
                                    </button>
                                </div>
                            </div>

                            {/* Expandable QR panel */}
                            {showQRClinicId === clinic.id && (
                                <div className="qr-expand-panel">
                                    <div className="qr-image-wrapper">
                                        <img
                                            src={clinic.qrCodeImageUrl}
                                            alt={`QR Code for ${clinic.clinicName}`}
                                            className="qr-image"
                                            loading="lazy"
                                        />
                                    </div>
                                    <div className="qr-url-section">
                                        <p className="qr-url-label">Form URL</p>
                                        <code className="qr-url-code">{clinic.qrCode}</code>
                                    </div>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            ) : pendingClinics.length === 0 ? (
                <div className="qr-empty">
                    <MdQrCode2 size={56} style={{ opacity: 0.25 }} />
                    <p>No clinics with QR codes yet</p>
                    <p style={{ fontSize: '0.8rem', color: '#8A8F98' }}>
                        Your first clinic QR will be generated automatically when your registration is approved
                    </p>
                </div>
            ) : null}
        </div>
    );
};

export default QRDisplay;
