import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MdFeed, MdPrint, MdDownload } from 'react-icons/md';
import { authFetch } from '../utils/auth';
import { printPDFReport, downloadPDFReport } from '../utils/pdfGenerator';
import './ResponseListPage.css';
import '../pages/DrRewards.css';

const API_BASE = import.meta.env.VITE_API_URL || '';

const ResponseListPage = ({ onClose, darkMode }) => {
  const [responses, setResponses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [doctorAllowAccess, setDoctorAllowAccess] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const navigate = useNavigate();

  const doctorId = localStorage.getItem('userId');

  useEffect(() => {
    if (!doctorId) {
      setError('Please log in to view responses');
      return;
    }
    setLoading(true);
    fetch(`${API_BASE}/api/doctors/${doctorId}`)
      .then(r => r.json())
      .then(data => { if (data.allowAccess !== undefined) setDoctorAllowAccess(data.allowAccess); })
      .catch(err => console.error('Error fetching doctor info:', err));

    authFetch(`/api/doctors/${doctorId}/responses`)
      .then(r => r.json())
      .then(data => { setResponses(data?.responses ?? []); })
      .catch(() => setError('Failed to load responses'))
      .finally(() => setLoading(false));
  }, []);

  const handlePatientClick = (patientId) => {
    if (!doctorAllowAccess) { setShowModal(true); return; }
    navigate(`/doctor/patients/${patientId}/responses`);
  };

  return (
    <div className="dr-rewards">
      <div className="dr-rewards-content">
        <div className="page-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
            <MdFeed size={22} style={{ color: 'rgba(0, 230, 255, 0.9)' }} />
            <h2 className="rewards-title">Response Feed</h2>
          </div>
          <p className="rewards-subtitle">View all patient form submissions</p>
        </div>

        {loading && <div className="rewards-loading"><div className="rewards-loading-dot" /><p>Loading responses…</p></div>}
        {error && <div className="response-error">{error}</div>}

        <div>
          {responses.map((r, idx) => (
            <div key={r.id || `${r.patientName}-${r.date}`} className="response-row">
              <div
                className="response-left"
                style={{ background: 'rgba(0, 230, 255, 0.9)' }}
              />
              <div className="response-body" style={{ flex: 1 }}>
                <div
                  className="response-name"
                  style={{
                    cursor: doctorAllowAccess && r.patientId ? 'pointer' : 'default',
                    textDecoration: doctorAllowAccess && r.patientId ? 'underline' : 'none',
                  }}
                  onClick={() => r.patientId && handlePatientClick(r.patientId)}
                  title={doctorAllowAccess && r.patientId ? 'Click to view patient responses' : ''}
                >
                  {r.patientName === 'Anonymous User' && r.email ? r.email : r.patientName}
                </div>
                <div className="response-submitted">
                  submitted the form at <span className="response-date">{r.date ? new Date(r.date).toLocaleString() : ''}</span>
                </div>
              </div>
              {doctorAllowAccess && r.formData && (
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center', padding: '0 8px', flexShrink: 0 }}>
                  <button
                    title="Print Report"
                    onClick={() => printPDFReport(r.patientName, r.date, r.formData)}
                    style={{ padding: '6px 8px', borderRadius: '6px', background: 'rgba(99,102,241,0.15)', border: '1px solid rgba(99,102,241,0.3)', color: '#a5b4fc', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                  >
                    <MdPrint size={16} />
                  </button>
                  <button
                    title="Download Report"
                    onClick={() => downloadPDFReport(r.patientName, r.date, r.formData)}
                    style={{ padding: '6px 8px', borderRadius: '6px', background: 'rgba(0,200,220,0.12)', border: '1px solid rgba(0,200,220,0.25)', color: 'rgba(0,230,255,0.9)', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                  >
                    <MdDownload size={16} />
                  </button>
                </div>
              )}
            </div>
          ))}
          {responses.length === 0 && !loading && <div className="no-responses">No responses found.</div>}
        </div>

        {/* Permission Denied Modal */}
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
              Permission Denied
            </h2>
            <p style={{
              margin: '0 0 24px 0',
              color: darkMode ? '#94a3b8' : '#64748b',
              fontSize: '1rem',
              lineHeight: '1.5'
            }}>
              You do not have permission to view patient details. Please contact your administrator.
            </p>
            <div style={{
              display: 'flex',
              justifyContent: 'flex-end'
            }}>
              <button
                onClick={() => setShowModal(false)}
                style={{
                  padding: '10px 24px',
                  background: '#3b82f6',
                  color: 'white',
                  border: 'none',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  fontWeight: '600',
                  fontSize: '0.875rem',
                  transition: 'all 0.2s'
                }}
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
};

export default ResponseListPage;
