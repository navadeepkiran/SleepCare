import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';

const API_BASE = import.meta.env.VITE_API_URL || '';

function ReportByPhonePage() {
  const { phone } = useParams();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [html, setHtml] = useState('');

  const resolvedPhone = useMemo(() => (phone || '').trim(), [phone]);

  const encodedPhone = useMemo(() => encodeURIComponent(resolvedPhone), [resolvedPhone]);

  useEffect(() => {
    let cancelled = false;

    async function loadReport() {
      setLoading(true);
      setError('');
      setHtml('');

      if (!resolvedPhone) {
        setError('Phone number is missing in the report link.');
        setLoading(false);
        return;
      }

      try {
        const res = await fetch(`${API_BASE}/api/reports/${encodedPhone}/html`);
        const body = await res.text();

        if (!res.ok) {
          try {
            const parsed = JSON.parse(body);
            throw new Error(parsed.message || 'Failed to load report');
          } catch {
            throw new Error('Failed to load report');
          }
        }

        if (!cancelled) setHtml(body);
      } catch (err) {
        if (!cancelled) setError(err?.message || 'Failed to load report');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadReport();
    return () => {
      cancelled = true;
    };
  }, [encodedPhone, resolvedPhone]);

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', background: '#050506', color: '#EDEDEF', display: 'grid', placeItems: 'center' }}>
        <div>Loading your sleep report...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ minHeight: '100vh', background: '#050506', color: '#EDEDEF', display: 'grid', placeItems: 'center', padding: '24px' }}>
        <div style={{ textAlign: 'center' }}>
          <h2 style={{ marginBottom: '8px' }}>Could not load report</h2>
          <p style={{ opacity: 0.85 }}>{error}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              marginTop: '16px',
              padding: '10px 16px',
              borderRadius: '8px',
              border: '1px solid rgba(255,255,255,0.2)',
              background: 'transparent',
              color: '#EDEDEF',
              cursor: 'pointer'
            }}
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <iframe
      title="Sleep report"
      srcDoc={html}
      style={{ width: '100%', minHeight: '100vh', border: 0, display: 'block', background: '#050506' }}
    />
  );
}

export default ReportByPhonePage;
