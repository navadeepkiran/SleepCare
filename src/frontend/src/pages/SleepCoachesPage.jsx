import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MdArrowBack, MdRefresh, MdPeople, MdToggleOn, MdToggleOff, MdDelete, MdSync } from 'react-icons/md';
import { authFetch } from '../utils/auth';

const T = {
  bg: '#050506',
  surface: 'rgba(255,255,255,0.05)',
  surfaceHover: 'rgba(255,255,255,0.08)',
  fg: '#EDEDEF',
  fgMuted: '#8A8F98',
  accent: 'rgba(0,200,220,0.9)'
};

const card = {
  background: 'linear-gradient(to bottom, rgba(255,255,255,0.07), rgba(255,255,255,0.02))',
  border: '1px solid rgba(255,255,255,0.06)',
  borderRadius: '16px',
  boxShadow: '0 0 0 1px rgba(255,255,255,0.06), 0 4px 24px rgba(0,0,0,0.4)'
};

const inputStyle = {
  width: '100%',
  minHeight: '52px',
  padding: '14px 16px',
  fontSize: '1rem',
  borderRadius: '8px',
  border: '1px solid rgba(255,255,255,0.1)',
  background: 'rgba(0,0,0,0.2)',
  color: '#EDEDEF',
  boxSizing: 'border-box'
};

function formatDate(dt) {
  if (!dt) return '—';
  const d = new Date(dt);
  return d.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

const SleepCoachesPage = () => {
  const navigate = useNavigate();
  const [coaches, setCoaches] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [refreshingId, setRefreshingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    calApiKey: '',
    calEventTypeId: ''
  });

  const showSuccess = (msg) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(''), 4000);
  };

  const fetchCoaches = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await authFetch('/api/admin/sleep-coaches');
      const data = await response.json();
      if (!response.ok || !data.success) {
        setError(data.message || 'Could not fetch coaches');
        return;
      }
      setCoaches(data.coaches || []);
    } catch {
      setError('Failed to fetch coaches');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCoaches();
  }, []);

  const onSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const response = await authFetch('/api/admin/sleep-coaches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName: form.firstName,
          lastName: form.lastName,
          email: form.email,
          calApiKey: form.calApiKey,
          calEventTypeId: parseInt(form.calEventTypeId, 10)
        })
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        setError(data.message || 'Could not add coach');
        return;
      }
      setForm({ firstName: '', lastName: '', email: '', calApiKey: '', calEventTypeId: '' });
      setShowAddModal(false);
      showSuccess('Coach added and schedule cached successfully.');
      fetchCoaches();
    } catch {
      setError('Failed to add coach');
    } finally {
      setSaving(false);
    }
  };

  const toggleCoach = async (coachId) => {
    try {
      const response = await authFetch(`/api/admin/sleep-coaches/${coachId}/toggle`, { method: 'PATCH' });
      const data = await response.json();
      if (!response.ok || !data.success) {
        setError(data.message || 'Could not update coach');
        return;
      }
      setCoaches(prev => prev.map(c => (c.id === coachId ? data.coach : c)));
    } catch {
      setError('Failed to update coach');
    }
  };

  const refreshSchedule = async (coachId) => {
    setRefreshingId(coachId);
    setError('');
    try {
      const response = await authFetch(`/api/admin/sleep-coaches/${coachId}/refresh-schedule`, { method: 'POST' });
      const data = await response.json();
      if (!response.ok || !data.success) {
        setError(data.message || 'Could not refresh schedule');
        return;
      }
      showSuccess('Schedule refreshed from cal.com.');
      setCoaches(prev => prev.map(c =>
        c.id === coachId ? { ...c, scheduleUpdatedAt: data.scheduleUpdatedAt } : c
      ));
    } catch {
      setError('Failed to refresh schedule');
    } finally {
      setRefreshingId(null);
    }
  };

  const deleteCoach = async (coachId, coachName) => {
    if (!window.confirm(`Delete coach "${coachName}"? This will also delete all their bookings and deregister their cal.com webhook.`)) return;
    setDeletingId(coachId);
    setError('');
    try {
      const response = await authFetch(`/api/admin/sleep-coaches/${coachId}`, { method: 'DELETE' });
      const data = await response.json();
      if (!response.ok || !data.success) {
        setError(data.message || 'Could not delete coach');
        return;
      }
      showSuccess('Coach deleted and webhook deregistered.');
      fetchCoaches();
    } catch {
      setError('Failed to delete coach');
    } finally {
      setDeletingId(null);
    }
  };

  const TABLE_HEADERS = ['Name', 'Email', 'Event Type ID', 'Total Bookings', 'Schedule Updated', 'Status', 'Actions'];

  return (
    <div style={{ minHeight: '100vh', width: '100vw', background: T.bg, color: T.fg, fontFamily: "'Inter', system-ui, sans-serif", padding: '32px 40px' }}>
      <div style={{ maxWidth: '1200px', margin: '0 auto' }}>

        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <button
              onClick={() => navigate('/admin/dashboard')}
              style={{ width: '38px', height: '38px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: T.surface, border: '1px solid rgba(255,255,255,0.07)', borderRadius: '8px', cursor: 'pointer', color: T.fgMuted }}
            >
              <MdArrowBack size={20} />
            </button>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <MdPeople size={20} style={{ color: T.accent }} />
                <h1 style={{ margin: 0, fontSize: '1.45rem' }}>Sleep Coaches</h1>
              </div>
              <p style={{ margin: '4px 0 0', color: T.fgMuted, fontSize: '0.85rem' }}>
                Manage coaches and their cal.com availability.
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button
              onClick={() => setShowAddModal(true)}
              style={{ padding: '9px 16px', background: T.accent, border: 'none', borderRadius: '8px', cursor: 'pointer', color: '#fff', fontWeight: '700' }}
            >
              + Add Coach
            </button>
            <button
              onClick={fetchCoaches}
              style={{ padding: '9px 16px', background: T.surface, border: '1px solid rgba(255,255,255,0.07)', borderRadius: '8px', cursor: 'pointer', color: T.fgMuted, display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <MdRefresh size={16} /> Refresh
            </button>
          </div>
        </div>

        {/* Feedback banners */}
        {error && (
          <div style={{ marginBottom: '12px', color: '#fca5a5', background: 'rgba(220,38,38,0.15)', border: '1px solid rgba(220,38,38,0.4)', borderRadius: '8px', padding: '10px 12px' }}>
            {error}
          </div>
        )}
        {successMsg && (
          <div style={{ marginBottom: '12px', color: '#6ee7b7', background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.3)', borderRadius: '8px', padding: '10px 12px' }}>
            {successMsg}
          </div>
        )}

        {/* Coaches table */}
        <div style={{ ...card, padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '14px 18px', borderBottom: '1px solid rgba(255,255,255,0.06)', background: 'rgba(255,255,255,0.02)', color: T.fgMuted, fontSize: '0.82rem' }}>
            Sleep Coaches ({coaches.length})
          </div>
          {loading ? (
            <div style={{ padding: '20px', color: T.fgMuted }}>Loading...</div>
          ) : coaches.length === 0 ? (
            <div style={{ padding: '20px', color: T.fgMuted }}>No sleep coaches added yet.</div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                    {TABLE_HEADERS.map((h, i) => (
                      <th key={h} style={{ textAlign: i === TABLE_HEADERS.length - 1 ? 'center' : 'left', padding: '12px 14px', color: T.fgMuted, fontSize: '0.75rem', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {coaches.map((coach) => (
                    <tr key={coach.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                      <td style={{ padding: '12px 14px', fontWeight: '500' }}>{coach.firstName} {coach.lastName}</td>
                      <td style={{ padding: '12px 14px', color: T.fgMuted, fontSize: '0.88rem' }}>{coach.email}</td>
                      <td style={{ padding: '12px 14px', color: T.fgMuted, fontSize: '0.88rem', fontFamily: 'monospace' }}>#{coach.calEventTypeId}</td>
                      <td style={{ padding: '12px 14px', color: T.fg, fontSize: '0.9rem', textAlign: 'center' }}>{coach.totalBookings ?? 0}</td>
                      <td style={{ padding: '12px 14px', color: T.fgMuted, fontSize: '0.8rem', whiteSpace: 'nowrap' }}>{formatDate(coach.scheduleUpdatedAt)}</td>
                      <td style={{ padding: '12px 14px' }}>
                        <span style={{ padding: '3px 10px', borderRadius: '99px', background: coach.isActive ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)', color: coach.isActive ? '#34d399' : '#f87171', border: `1px solid ${coach.isActive ? 'rgba(16,185,129,0.25)' : 'rgba(239,68,68,0.25)'}`, fontSize: '0.74rem', fontWeight: '700' }}>
                          {coach.isActive ? 'ACTIVE' : 'INACTIVE'}
                        </span>
                      </td>
                      <td style={{ padding: '12px 14px', textAlign: 'center' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                          {/* Toggle active */}
                          <button
                            onClick={() => toggleCoach(coach.id)}
                            style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: coach.isActive ? '#34d399' : T.fgMuted, padding: '4px' }}
                            title="Toggle active"
                          >
                            {coach.isActive ? <MdToggleOn size={30} /> : <MdToggleOff size={30} />}
                          </button>
                          {/* Refresh schedule */}
                          <button
                            onClick={() => refreshSchedule(coach.id)}
                            disabled={refreshingId === coach.id}
                            style={{ border: 'none', background: 'transparent', cursor: refreshingId === coach.id ? 'wait' : 'pointer', color: T.fgMuted, padding: '4px' }}
                            title="Refresh schedule from cal.com"
                          >
                            <MdSync size={20} style={{ animation: refreshingId === coach.id ? 'spin 1s linear infinite' : 'none' }} />
                          </button>
                          {/* Delete */}
                          <button
                            onClick={() => deleteCoach(coach.id, `${coach.firstName} ${coach.lastName}`)}
                            disabled={deletingId === coach.id}
                            style={{ border: 'none', background: 'transparent', cursor: deletingId === coach.id ? 'wait' : 'pointer', color: '#f87171', padding: '4px' }}
                            title="Delete coach"
                          >
                            <MdDelete size={20} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Add Coach Modal */}
        {showAddModal && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(2,2,3,0.82)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)' }}>
            <div style={{ ...card, width: '92%', maxWidth: '560px', padding: '24px', maxHeight: '90vh', overflowY: 'auto' }}>
              <h2 style={{ margin: '0 0 4px', fontSize: '1.2rem' }}>Add Sleep Coach</h2>
              <p style={{ margin: '0 0 20px', color: T.fgMuted, fontSize: '0.85rem' }}>
                The coach's cal.com schedule will be fetched and cached automatically.
              </p>
              <form onSubmit={onSubmit}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '10px' }}>
                  <input value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} placeholder="First name" required style={inputStyle} />
                  <input value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} placeholder="Last name" required style={inputStyle} />
                </div>
                <div style={{ marginBottom: '10px' }}>
                  <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="Coach email (must match cal.com account)" required style={inputStyle} />
                </div>
                <div style={{ marginBottom: '10px' }}>
                  <input
                    type="password"
                    value={form.calApiKey}
                    onChange={(e) => setForm({ ...form, calApiKey: e.target.value })}
                    placeholder="Cal.com API Key (cal_live_...)"
                    required
                    style={inputStyle}
                    autoComplete="new-password"
                  />
                </div>
                <div style={{ marginBottom: '6px' }}>
                  <input
                    type="number"
                    value={form.calEventTypeId}
                    onChange={(e) => setForm({ ...form, calEventTypeId: e.target.value })}
                    placeholder="Event Type ID (e.g. 12345)"
                    required
                    min="1"
                    style={inputStyle}
                  />
                </div>
                <p style={{ margin: '0 0 18px', color: T.fgMuted, fontSize: '0.78rem' }}>
                  💡 Find the Event Type ID on cal.com → Event Types → click the event → the number in the URL (e.g. <em>/event-types/<strong>12345</strong></em>).
                </p>

                {error && (
                  <div style={{ marginBottom: '12px', color: '#fca5a5', background: 'rgba(220,38,38,0.12)', border: '1px solid rgba(220,38,38,0.3)', borderRadius: '8px', padding: '10px 12px', fontSize: '0.88rem' }}>
                    {error}
                  </div>
                )}

                <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    onClick={() => { setShowAddModal(false); setError(''); }}
                    style={{ padding: '11px 18px', fontSize: '0.95rem', background: T.surface, border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', color: T.fg, cursor: 'pointer' }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    style={{ padding: '11px 18px', fontSize: '0.95rem', background: T.accent, border: 'none', borderRadius: '8px', color: '#fff', cursor: saving ? 'wait' : 'pointer', fontWeight: '700' }}
                  >
                    {saving ? 'Adding & fetching schedule...' : 'Add Coach'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
      </div>
    </div>
  );
};

export default SleepCoachesPage;
