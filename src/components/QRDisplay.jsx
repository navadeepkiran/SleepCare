import { useState, useEffect } from 'react';
import { MdQrCode2, MdDownload, MdRefresh } from 'react-icons/md';
import { getUser } from '../utils/roleAuth';
import './QRDisplay.css';

const QRDisplay = () => {
    const [qrData, setQrData] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [requestStatus, setRequestStatus] = useState('no_request'); // no_request, pending, approved, generated, rejected
    const [imageLoaded, setImageLoaded] = useState(false);
    const user = getUser();
    const doctorId = user?.id || localStorage.getItem('userId');

    if (!doctorId) {
        return (
            <div className="qr-display-container">
                <div className="qr-error">
                    Please log in to access QR code features.
                </div>
            </div>
        );
    }

    const requestQR = async () => {
        setLoading(true);
        setError('');

        try {
            const response = await fetch('/api/qr/request', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    doctorId: doctorId,
                    doctorName: `${user?.firstName || ''} ${user?.lastName || ''}`.trim() || 'Doctor'
                }),
            });

            const data = await response.json();

            if (data.success) {
                setRequestStatus('pending');
                setError('');
                alert('Request submitted! Waiting for admin approval.');
            } else {
                setError(data.message || 'Failed to submit request');
            }
        } catch (err) {
            setError('An error occurred while submitting request.');
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const generateQR = async () => {
        setLoading(true);
        setError('');

        try {
            const response = await fetch('/api/qr/generate', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    doctorId: doctorId,
                    doctorName: `${user?.firstName || ''} ${user?.lastName || ''}`.trim() || 'Doctor'
                }),
            });

            const data = await response.json();

            if (data.success) {
                setQrData(data);
                setRequestStatus('generated');
            } else {
                setError(data.message || 'Failed to generate QR code');
                setRequestStatus(data.status || 'pending');
            }
        } catch (err) {
            setError('An error occurred while generating QR code.');
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const fetchQR = async () => {
        try {
            // Check status first
            const statusResponse = await fetch(`/api/qr/status/${doctorId}`);
            const statusData = await statusResponse.json();

            if (statusData.success) {
                setRequestStatus(statusData.status);
                
                if (statusData.status === 'generated') {
                    setQrData(statusData);
                } else if (statusData.status === 'approved') {
                    // Auto-generate if approved but not generated yet
                    generateQR();
                }
            }
        } catch (err) {
            console.log('No existing QR code found');
        }
    };

    useEffect(() => {
        if (!doctorId) return;
        
        fetchQR();
        
        // Only poll if status is pending or approved (not generated)
        const interval = setInterval(() => {
            if (requestStatus !== 'generated') {
                fetchQR();
            }
        }, 10000);
        
        return () => clearInterval(interval);
    }, [doctorId, requestStatus]);

    // Reset image loaded state when qrData changes
    useEffect(() => {
        if (qrData?.qr_code_image_url) {
            setImageLoaded(false);
        }
    }, [qrData?.qr_code_image_url]);

    const handleDownload = () => {
        if (qrData?.qr_code_image_url) {
            const link = document.createElement('a');
            link.href = qrData.qr_code_image_url;
            link.download = qrData.filename || 'qr-code.png';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        }
    };

    return (
        <div className="qr-display-container">
            <div className="qr-display-header">
                <h3 className="qr-display-title">
                    <MdQrCode2 /> Your Unique QR Code
                </h3>
                <p className="qr-display-subtitle">
                    Share this QR code with patients to track referrals and earn rewards
                </p>
            </div>

            {error && (
                <div className="qr-error">
                    {error}
                </div>
            )}

            {loading ? (
                <div className="qr-loading">
                    <div className="spinner"></div>
                    <p>Processing your request...</p>
                </div>
            ) : requestStatus === 'pending' ? (
                <div className="qr-pending">
                    <div style={{ fontSize: '64px', marginBottom: '20px' }}>⏳</div>
                    <h3 style={{ marginBottom: '12px', color: '#f59e0b' }}>Request Pending</h3>
                    <p>Your QR code generation request is waiting for admin approval.</p>
                    <p style={{ fontSize: '14px', color: '#64748b', marginTop: '8px' }}>
                        This page will auto-update when approved.
                    </p>
                </div>
            ) : requestStatus === 'rejected' ? (
                <div className="qr-rejected">
                    <div style={{ fontSize: '64px', marginBottom: '20px' }}>❌</div>
                    <h3 style={{ marginBottom: '12px', color: '#ef4444' }}>Request Rejected</h3>
                    <p>Your QR code request was not approved.</p>
                    <button onClick={requestQR} className="qr-btn qr-btn-primary" style={{ marginTop: '20px' }}>
                        Request Again
                    </button>
                </div>
            ) : requestStatus === 'approved' ? (
                <div className="qr-loading">
                    <div className="spinner"></div>
                    <p>Approved! Generating your QR code...</p>
                </div>
            ) : qrData ? (
                <div className="qr-display-content">
                    <div className="qr-image-container">
                        {!imageLoaded && (
                            <div className="qr-loading">
                                <div className="spinner"></div>
                                <p>Loading QR image...</p>
                            </div>
                        )}
                        <img 
                            src={qrData.qr_code_image_url} 
                            alt="Doctor QR Code" 
                            className="qr-image"
                            loading="eager"
                            style={{ display: imageLoaded ? 'block' : 'none' }}
                            onLoad={(e) => {
                                console.log('Image loaded successfully');
                                setImageLoaded(true);
                            }}
                            onError={(e) => {
                                console.log('Image failed to load');
                                setImageLoaded(true);
                                setError('Failed to load QR image. The image might have been deleted from storage.');
                                e.target.style.display = 'none';
                            }}
                            ref={(img) => {
                                // Handle already loaded images (cached)
                                if (img && img.complete && img.naturalHeight !== 0) {
                                    console.log('Image already loaded from cache');
                                    setImageLoaded(true);
                                }
                            }}
                        />
                    </div>

                    <div className="qr-info">
                        <div className="qr-info-item">
                            <span className="qr-info-label">Form URL:</span>
                            <code className="qr-info-value">{qrData.qr_code}</code>
                        </div>
                        <div className="qr-info-item">
                            <span className="qr-info-label">Doctor ID:</span>
                            <code className="qr-info-value">{qrData.doctor_id || doctorId}</code>
                        </div>
                        <div className="qr-info-item">
                            <span className="qr-info-label">Generated:</span>
                            <span className="qr-info-value">
                                {qrData.generatedAt ? new Date(qrData.generatedAt).toLocaleString() : 'Just now'}
                            </span>
                        </div>
                    </div>

                    <div className="qr-actions">
                        <button onClick={handleDownload} className="qr-btn qr-btn-primary">
                            <MdDownload /> Download QR Code
                        </button>
                    </div>
                </div>
            ) : (
                <div className="qr-empty">
                    <MdQrCode2 size={64} style={{ opacity: 0.3 }} />
                    <p>No QR code generated yet</p>
                    <button onClick={requestQR} className="qr-btn qr-btn-primary">
                        Request QR Code Generation
                    </button>
                </div>
            )}
        </div>
    );
};

export default QRDisplay;
