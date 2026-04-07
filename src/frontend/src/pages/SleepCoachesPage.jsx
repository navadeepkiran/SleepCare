import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MdArrowBack, MdRefresh, MdPeople, MdToggleOn, MdToggleOff } from 'react-icons/md';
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

const SleepCoachesPage = () => {
  const navigate = useNavigate();
  const [coaches, setCoaches] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    calendarLink: ''
  });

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
        body: JSON.stringify(form)
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        setError(data.message || 'Could not add coach');
        return;
      }
      setForm({ firstName: '', lastName: '', email: '', calendarLink: '' });
      setShowAddModal(false);
      fetchCoaches();
    } catch {
      setError('Failed to add coach');
    } finally {
      setSaving(false);
    }
  };

  const toggleCoach = async (coachId) => {
    try {
      const response = await authFetch(`/api/admin/sleep-coaches/${coachId}/toggle`, {
        method: 'PATCH'
      });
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

  return (
    <div style={{ minHeight: '100vh', width: '100vw', background: T.bg, color: T.fg, fontFamily: "'Inter', system-ui, sans-serif", padding: '32px 40px' }}>
      <div style={{ maxWidth: '1100px', margin: '0 auto' }}>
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
                Admin-only coach setup. View and manage all sleep coaches here.
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button
              onClick={() => setShowAddModal(true)}
              style={{ padding: '9px 16px', background: 'rgba(0,200,220,0.9)', border: 'none', borderRadius: '8px', cursor: 'pointer', color: '#fff', fontWeight: '700' }}
            >
              Add Coach
            </button>
            <button
              onClick={fetchCoaches}
              style={{ padding: '9px 16px', background: T.surface, border: '1px solid rgba(255,255,255,0.07)', borderRadius: '8px', cursor: 'pointer', color: T.fgMuted, display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <MdRefresh size={16} /> Refresh
            </button>
          </div>
        </div>

        <div style={{ ...card, padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '14px 18px', borderBottom: '1px solid rgba(255,255,255,0.06)', background: 'rgba(255,255,255,0.02)', color: T.fgMuted, fontSize: '0.82rem' }}>
            Existing Sleep Coaches
          </div>
          {loading ? (
            <div style={{ padding: '20px', color: T.fgMuted }}>Loading...</div>
          ) : coaches.length === 0 ? (
            <div style={{ padding: '20px', color: T.fgMuted }}>No sleep coaches added yet.</div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                  {['Name', 'Email', 'Calendar ID', 'Status', 'Action'].map((h, i) => (
                    <th key={h} style={{ textAlign: i === 4 ? 'center' : 'left', padding: '12px 14px', color: T.fgMuted, fontSize: '0.75rem', textTransform: 'uppercase' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {coaches.map((coach) => (
                  <tr key={coach.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                    <td style={{ padding: '12px 14px' }}>{coach.firstName} {coach.lastName}</td>
                    <td style={{ padding: '12px 14px', color: T.fgMuted }}>{coach.email}</td>
                    <td style={{ padding: '12px 14px', color: T.fgMuted, fontSize: '0.82rem' }}>{coach.calendarId}</td>
                    <td style={{ padding: '12px 14px' }}>
                      <span style={{ padding: '3px 10px', borderRadius: '99px', background: coach.isActive ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)', color: coach.isActive ? '#34d399' : '#f87171', border: `1px solid ${coach.isActive ? 'rgba(16,185,129,0.25)' : 'rgba(239,68,68,0.25)'}`, fontSize: '0.74rem', fontWeight: '700' }}>
                        {coach.isActive ? 'ACTIVE' : 'INACTIVE'}
                      </span>
                    </td>
                    <td style={{ padding: '12px 14px', textAlign: 'center' }}>
                      <button
                        onClick={() => toggleCoach(coach.id)}
                        style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: coach.isActive ? '#34d399' : T.fgMuted }}
                        title="Toggle active"
                      >
                        {coach.isActive ? <MdToggleOn size={34} /> : <MdToggleOff size={34} />}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {error && (
          <div style={{ marginTop: '12px', color: '#fca5a5', background: 'rgba(220,38,38,0.15)', border: '1px solid rgba(220,38,38,0.4)', borderRadius: '8px', padding: '10px 12px' }}>
            {error}
          </div>
        )}

        {showAddModal && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(2,2,3,0.82)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)' }}>
            <div style={{ ...card, width: '92%', maxWidth: '560px', padding: '24px' }}>
              <h2 style={{ margin: '0 0 18px', fontSize: '1.2rem' }}>Add Sleep Coach</h2>
              <form onSubmit={onSubmit}>
                <div style={{ marginBottom: '10px' }}>
                  <input
                    value={form.firstName}
                    onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                    placeholder="First name"
                    required
                    style={{ width: '100%', minHeight: '52px', padding: '14px 16px', fontSize: '1rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(0,0,0,0.2)', color: T.fg }}
                  />
                </div>
                <div style={{ marginBottom: '10px' }}>
                  <input
                    value={form.lastName}
                    onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                    placeholder="Last name"
                    required
                    style={{ width: '100%', minHeight: '52px', padding: '14px 16px', fontSize: '1rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(0,0,0,0.2)', color: T.fg }}
                  />
                </div>
                <div style={{ marginBottom: '10px' }}>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="Coach email"
                    required
                    style={{ width: '100%', minHeight: '52px', padding: '14px 16px', fontSize: '1rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(0,0,0,0.2)', color: T.fg }}
                  />
                </div>
                <div style={{ marginBottom: '16px' }}>
                  <input
                    value={form.calendarLink}
                    onChange={(e) => setForm({ ...form, calendarLink: e.target.value })}
                    placeholder="Google Calendar link"
                    required
                    style={{ width: '100%', minHeight: '52px', padding: '14px 16px', fontSize: '1rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(0,0,0,0.2)', color: T.fg }}
                  />
                </div>
                <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    style={{ padding: '11px 18px', fontSize: '0.95rem', background: T.surface, border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', color: T.fg, cursor: 'pointer' }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    style={{ padding: '11px 18px', fontSize: '0.95rem', background: 'rgba(0,200,220,0.9)', border: 'none', borderRadius: '8px', color: '#fff', cursor: saving ? 'wait' : 'pointer', fontWeight: '700' }}
                  >
                    {saving ? 'Adding...' : 'Add Coach'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SleepCoachesPage;
