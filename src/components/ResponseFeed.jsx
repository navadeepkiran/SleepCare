import React, { useEffect, useState } from 'react';

const ResponseFeed = ({ visible, onClose, darkMode }) => {
  const [responses, setResponses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!visible) return;
    const doctorId = localStorage.getItem('userId');
    if (!doctorId) {
      setError('Please log in to view responses');
      return;
    }

    setLoading(true);
    fetch(`/api/doctors/${doctorId}/responses`)
      .then((r) => r.json())
      .then((data) => {
        if (data && data.responses) setResponses(data.responses);
        else setResponses([]);
      })
      .catch((err) => setError('Failed to load responses'))
      .finally(() => setLoading(false));
  }, [visible]);
  if (!visible) return null;

  return (
    <div style={overlayStyle} onClick={onClose}>
      <div style={{...dashboardModalStyle, background: darkMode ? '#161b22' : '#fff', color: darkMode ? '#e6edf3' : '#111'}} onClick={(e) => e.stopPropagation()}>
        <div style={{...dashboardHeaderStyle, borderBottom: `1px solid ${darkMode ? '#30363d' : '#e2e8f0'}`}}>
          <h2 style={{ margin: 0, color: darkMode ? '#e6edf3' : '#1e293b' }}>Response Feed</h2>
          <button onClick={onClose} style={{...closeBtnStyle, background: darkMode ? '#21262d' : '#eee', color: darkMode ? '#e6edf3' : '#1e293b'}}>Close</button>
        </div>

        {loading && <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '200px', color: darkMode ? '#8b949e' : '#666', padding: '1rem' }}>Loading...</div>}
        {error && <div style={{ color: '#ef4444', padding: '1rem' }}>{error}</div>}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
          {responses.length === 0 && !loading && <div style={{ padding: 16, color: darkMode ? '#8b949e' : '#666' }}>No responses found.</div>}
          {responses.map((r, idx) => (
            <div key={idx} style={{...dashboardItemStyle, background: darkMode ? '#0d1117' : '#fff', borderBottom: `1px solid ${darkMode ? '#30363d' : '#eee'}`, color: darkMode ? '#e6edf3' : '#111'}}>
              <div style={{ fontSize: 18, fontWeight: 700, color: darkMode ? '#e6edf3' : '#1e293b' }}>{r.patientName === 'Anonymous User' && r.email ? r.email : r.patientName}</div>
              <div style={{ fontSize: 13, color: darkMode ? '#8b949e' : '#666' }}>{new Date(r.date).toLocaleString()}</div>
            </div>
          ))}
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
