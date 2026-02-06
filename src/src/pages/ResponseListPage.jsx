import React, { useEffect, useState } from 'react';
import './ResponseListPage.css';

const ResponseListPage = ({ onClose }) => {
  const [responses, setResponses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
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
      .catch(() => setError('Failed to load responses'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="response-page">
      <header className="response-page-header">
        <h1>Response Feed</h1>
      </header>

      {loading && <div className="response-loading">Loading…</div>}
      {error && <div className="response-error">{error}</div>}

      <div className="response-list">
        {responses.map((r, idx) => (
          <div key={r.id || `${r.patientName}-${r.date}`} className="response-row">
            <div
              className="response-left"
              style={{ background: `linear-gradient(180deg, hsl(${(idx * 47) % 360} 85% 55%), hsl(${(idx * 47 + 60) % 360} 70% 45%))` }}
            />
            <div className="response-body">
              <div className="response-name">{r.patientName === 'Anonymous User' && r.email ? r.email : r.patientName}</div>
              <div className="response-submitted">submitted the form at <span className="response-date">{r.date ? new Date(r.date).toLocaleString() : ''}</span></div>
            </div>
          </div>
        ))}
        {responses.length === 0 && !loading && <div className="no-responses">No responses found.</div>}
      </div>
    </div>
  );
};

export default ResponseListPage;
