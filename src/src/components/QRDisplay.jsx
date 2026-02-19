import { useState, useEffect } from 'react';
import { MdQrCode2, MdDownload, MdRefresh, MdContentCopy, MdCheck } from 'react-icons/md';
import { getUser } from '../utils/roleAuth';
import './QRDisplay.css';

const QRDisplay = () => {
    const [qrData, setQrData] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [requestStatus, setRequestStatus] = useState('no_request'); // no_request, pending, approved, generated, rejected
    const [imageLoaded, setImageLoaded] = useState(false);
    const [copied, setCopied] = useState(false);
    const user = getUser();
    const doctorId = user?.id || localStorage.getItem('userId');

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

    // QR generation is now handled by admin approval only
    // Doctors cannot generate QR codes directly

    const fetchQR = async () => {
        try {
            // Check status first
            const statusResponse = await fetch(`/api/qr/status/${doctorId}`);
            const statusData = await statusResponse.json();

            if (statusData.success) {
                setRequestStatus(statusData.status);

                if (statusData.status === 'generated') {
                    setQrData(statusData);
                }
                // 'approved' status means admin is generating the QR
                // It will automatically become 'generated' when complete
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

    const handleCopyLink = async () => {
        if (qrData?.qr_code) {
            try {
                await navigator.clipboard.writeText(qrData.qr_code);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
            } catch (err) {
                console.error('Failed to copy:', err);
                // Fallback for older browsers
                const textArea = document.createElement('textarea');
                textArea.value = qrData.qr_code;
                textArea.style.position = 'fixed';
                textArea.style.left = '-999999px';
                document.body.appendChild(textArea);
                textArea.select();
                try {
                    document.execCommand('copy');
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                } catch (err) {
                    console.error('Fallback copy failed:', err);
                }
                document.body.removeChild(textArea);
            }
        }
    };

    if (!doctorId) {
        return (
            <div className="qr-display-container">
                <div className="qr-error">
                    Please log in to access QR code features.
                </div>
            </div>
        );
    }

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
            ) : requestStatus === 'doctor_not_approved' ? (
                <div className="qr-pending">
                    <div style={{ fontSize: '64px', marginBottom: '20px' }}>🔒</div>
                    <h3 style={{ marginBottom: '12px', color: '#f59e0b' }}>Account Pending Approval</h3>
                    <p>Your doctor account must be approved by an administrator before you can request a QR code.</p>
                    <p style={{ fontSize: '14px', color: '#64748b', marginTop: '8px' }}>
                        Please contact the administrator to approve your account.
                    </p>
                </div>
            ) : requestStatus === 'pending' ? (
                <div className="qr-pending">
                    <div className="spinner" style={{ marginBottom: '20px' }}></div>
                    <h3 style={{ marginBottom: '12px', color: '#f59e0b' }}>QR Request Pending</h3>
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
                        <div className="qr-info-item qr-info-item-with-button">
                            <span className="qr-info-label">Form URL:</span>
                            <div className="qr-copy-btn-wrapper">
                                <code className="qr-info-value qr-info-value-with-copy">{qrData.qr_code}</code>
                                <button 
                                    onClick={handleCopyLink} 
                                    className={`qr-copy-btn ${copied ? 'copied' : ''}`}
                                    title={copied ? "Copied!" : "Copy link"}
                                >
                                    {copied ? <MdCheck /> : <MdContentCopy />}
                                    {copied ? 'Copied!' : 'Copy'}
                                </button>
                            </div>
                        </div>
                        <div className="qr-info-item">
                            <span className="qr-info-label">Doctor ID:</span>
                            <code className="qr-info-value">{qrData.doctor_id || doctorId}</code>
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
