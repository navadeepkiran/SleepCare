import React, { useEffect, useState } from 'react';

const ResponseFeed = ({ visible, onClose, darkMode }) => {
  const [responses, setResponses] = useState([]);
  const [clinics, setClinics] = useState([]);
  const [selectedClinicId, setSelectedClinicId] = useState('all');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const doctorId = localStorage.getItem('userId');

  // Fetch clinics
  useEffect(() => {
    if (!visible || !doctorId) return;

    fetch(`/api/qr/clinics/${doctorId}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.success) {
          setClinics(data.clinics || []);
        }
      })
      .catch((err) => console.error('Error fetching clinics:', err));
  }, [visible, doctorId]);

  // Fetch responses
  useEffect(() => {
    if (!visible) return;
    if (!doctorId) {
      setError('Please log in to view responses');
      return;
    }

    setLoading(true);
    fetch(`/api/doctors/${doctorId}/responses`)
      .then((r) => r.json())
      .then((data) => {
        if (data && data.responses) {
          // Filter by clinic if selected
          let filteredResponses = data.responses;
          if (selectedClinicId !== 'all') {
            filteredResponses = data.responses.filter(r => r.clinicId === selectedClinicId);
          }
          setResponses(filteredResponses);
        } else {
          setResponses([]);
        }
      })
      .catch((err) => setError('Failed to load responses'))
      .finally(() => setLoading(false));
  }, [visible, doctorId, selectedClinicId]);
  if (!visible) return null;

  return (
    <div style={overlayStyle} onClick={onClose}>
      <div style={{...dashboardModalStyle, background: darkMode ? '#1e293b' : '#fff', color: darkMode ? '#f1f5f9' : '#111'}} onClick={(e) => e.stopPropagation()}>
        <div style={{...dashboardHeaderStyle, borderBottom: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`}}>
          <h2 style={{ margin: 0, color: darkMode ? '#f1f5f9' : '#1e293b' }}>Response Feed</h2>
          <button onClick={onClose} style={{...closeBtnStyle, background: darkMode ? '#334155' : '#eee', color: darkMode ? '#f1f5f9' : '#1e293b'}}>Close</button>
        </div>

        {/* Clinic Filter */}
        {clinics.length > 0 && (
          <div style={{
            marginBottom: '24px',
            marginTop: '16px',
            padding: '16px',
            background: darkMode ? '#0f172a' : '#f8fafc',
            borderRadius: '12px',
            border: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`
          }}>
            <label htmlFor="clinicFilterResponse" style={{
              display: 'block',
              marginBottom: '8px',
              fontWeight: 600,
              fontSize: '14px',
              color: darkMode ? '#e2e8f0' : '#1e293b'
            }}>
              Filter by Clinic:
            </label>
            <select 
              id="clinicFilterResponse"
              value={selectedClinicId} 
              onChange={(e) => setSelectedClinicId(e.target.value)}
              style={{
                width: '100%',
                maxWidth: '400px',
                padding: '10px 12px',
                borderRadius: '8px',
                border: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`,
                background: darkMode ? '#1e293b' : 'white',
                color: darkMode ? '#f1f5f9' : '#1e293b',
                fontSize: '14px',
                cursor: 'pointer'
              }}
            >
              <option value="all">All Clinics</option>
              {clinics
                .filter(c => c.status === 'generated')
                .map(clinic => (
                  <option key={clinic.id} value={clinic.id}>
                    {clinic.clinicName} - {clinic.location} {clinic.isDefault ? '(Default)' : ''}
                  </option>
                ))}
            </select>
          </div>
        )}

        {loading && <div style={{ color: darkMode ? '#94a3b8' : '#666', padding: '1rem' }}>Loading...</div>}
        {error && <div style={{ color: '#ef4444', padding: '1rem' }}>{error}</div>}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
          {responses.length === 0 && !loading && (
            <div style={{ padding: 16, color: darkMode ? '#94a3b8' : '#666', textAlign: 'center' }}>
              {selectedClinicId === 'all' 
                ? 'No responses found.' 
                : 'No responses found for this clinic.'}
            </div>
          )}
          {responses.map((r, idx) => {
            const clinic = clinics.find(c => c.id === r.clinicId);
            return (
              <div key={idx} style={{...dashboardItemStyle, background: darkMode ? '#0f172a' : '#fff', borderBottom: `1px solid ${darkMode ? '#334155' : '#eee'}`, color: darkMode ? '#f1f5f9' : '#111'}}>
                <div style={{ fontSize: 20, fontWeight: 700, color: darkMode ? '#f1f5f9' : '#1e293b' }}>
                  {r.patientName === 'Anonymous User' && r.email ? r.email : r.patientName}
                </div>
                <div style={{ fontSize: 13, color: darkMode ? '#94a3b8' : '#666', marginTop: '4px' }}>
                  {new Date(r.date).toLocaleString()}
                </div>
                {clinic && (
                  <div style={{ 
                    fontSize: 12, 
                    color: darkMode ? '#94a3b8' : '#64748b',
                    marginTop: '6px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}>
                    <span style={{ 
                      padding: '2px 8px', 
                      background: darkMode ? '#1e293b' : '#f1f5f9',
                      borderRadius: '6px',
                      fontWeight: 500
                    }}>
                      📍 {clinic.clinicName}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

const overlayStyle = {
  position: 'fixed',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  background: 'rgba(0,0,0,0.5)',
  display: 'flex',
  justifyContent: 'center',
  alignItems: 'center',
  zIndex: 9999,
};

const modalStyle = {
  background: '#fff',
  color: '#111',
  width: '720px',
  borderRadius: 12,
  padding: 16,
  boxShadow: '0 10px 30px rgba(0,0,0,0.2)'
};

const dashboardModalStyle = {
  background: '#fff',
  color: '#111',
  width: '90vw',
  height: '85vh',
  borderRadius: 12,
  padding: 20,
  boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
  overflow: 'auto',
};

const dashboardHeaderStyle = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 };
const dashboardItemStyle = { padding: '18px 12px', borderBottom: '1px solid #eee', background: '#fff' };

const headerStyle = { display: 'flex', justifyContent: 'space-between', alignItems: 'center' };
const closeBtnStyle = { background: '#eee', border: 'none', padding: '6px 10px', borderRadius: 6, cursor: 'pointer' };
const itemStyle = { padding: '12px 8px', borderBottom: '1px solid #f0f0f0' };

export default ResponseFeed;
