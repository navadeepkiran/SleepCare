import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './ResponseListPage.css';

const ResponseListPage = ({ onClose, darkMode }) => {
  const [responses, setResponses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [doctorAllowAccess, setDoctorAllowAccess] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const doctorId = localStorage.getItem('userId');
    if (!doctorId) {
      setError('Please log in to view responses');
      return;
    }

    setLoading(true);
    
    // Fetch doctor info to check allowAccess
    fetch(`http://localhost:3001/api/doctors/${doctorId}`)
      .then(r => r.json())
      .then(data => {
        if (data.allowAccess !== undefined) {
          setDoctorAllowAccess(data.allowAccess);
        }
      })
      .catch(err => console.error('Error fetching doctor info:', err));

    // Fetch responses
    fetch(`/api/doctors/${doctorId}/responses`)
      .then((r) => r.json())
      .then((data) => {
        if (data && data.responses) setResponses(data.responses);
        else setResponses([]);
      })
      .catch(() => setError('Failed to load responses'))
      .finally(() => setLoading(false));
  }, []);

  const handlePatientClick = (patientId) => {
    if (!doctorAllowAccess) {
      setShowModal(true);
      return;
    }
    navigate(`/doctor/patients/${patientId}/responses`);
  };

  return (
    <div className={`response-page ${darkMode ? 'dark' : ''}`} style={{
      background: darkMode ? '#0f172a' : '#f7f8fb'
    }}>
      <header className="response-page-header" style={{
        background: darkMode ? '#1e293b' : '#fff',
        borderBottom: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`
      }}>
        <h1 style={{ color: darkMode ? '#f1f5f9' : '#0f172a' }}>Response Feed</h1>
      </header>

      {loading && <div className="response-loading" style={{ color: darkMode ? '#94a3b8' : '#64748b' }}>Loading…</div>}
      {error && <div className="response-error">{error}</div>}

      <div className="response-list" style={{
        background: darkMode ? '#0f172a' : '#f7f8fb'
      }}>
        {responses.map((r, idx) => (
          <div key={r.id || `${r.patientName}-${r.date}`} className="response-row" style={{
            background: darkMode ? '#1e293b' : 'white',
            border: `1px solid ${darkMode ? '#334155' : 'transparent'}`,
            display: 'flex',
            alignItems: 'center'
          }}>
            <div
              className="response-left"
              style={{ background: `linear-gradient(180deg, hsl(${(idx * 47) % 360} 85% 55%), hsl(${(idx * 47 + 60) % 360} 70% 45%))` }}
            />
            <div className="response-body">
              <div 
                className="response-name" 
                style={{ 
                  cursor: doctorAllowAccess && r.patientId ? 'pointer' : 'default',
                  textDecoration: doctorAllowAccess && r.patientId ? 'underline' : 'none',
                  color: darkMode ? '#f1f5f9' : '#0f172a'
                }}
                onClick={() => r.patientId && handlePatientClick(r.patientId)}
                title={doctorAllowAccess && r.patientId ? 'Click to view patient responses' : ''}
              >
                {r.patientName === 'Anonymous User' && r.email ? r.email : r.patientName}
              </div>
              <div className="response-submitted" style={{ color: darkMode ? '#94a3b8' : '#334155' }}>
                submitted the form at <span className="response-date">{r.date ? new Date(r.date).toLocaleString() : ''}</span>
              </div>
            </div>
          </div>
        ))}
        {responses.length === 0 && !loading && <div className="no-responses" style={{ color: darkMode ? '#94a3b8' : '#666' }}>No responses found.</div>}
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
  );
};

export default ResponseListPage;
