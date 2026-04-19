import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import bgImage from '../assets/bg.png';
import './BookingPage.css';

const API_BASE = import.meta.env.VITE_API_URL || '';

function getTodayDate() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function getTomorrowDate() {
  const now = new Date();
  now.setDate(now.getDate() + 1);
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function formatDisplayDate(dateStr) {
  if (!dateStr) return dateStr;
  const d = new Date(`${dateStr}T00:00:00`);
  return d.toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
}

const Row = ({ icon, label, value, mono }) => (
  <div style={{ display: 'flex', gap: '10px', marginBottom: '12px', alignItems: 'flex-start' }}>
    <span style={{ fontSize: '1rem', minWidth: '20px' }}>{icon}</span>
    <div style={{ flex: 1 }}>
      <div style={{ fontSize: '0.72rem', color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '2px' }}>{label}</div>
      <div style={{ fontSize: '0.92rem', fontFamily: mono ? 'monospace' : 'inherit', color: '#e5e7eb', wordBreak: 'break-all' }}>{value}</div>
    </div>
  </div>
);

const ConfirmationCard = ({ booking, onBookAnother, formUrl }) => (
  <div style={{
    position: 'fixed', inset: 0, zIndex: 50,
    background: 'rgba(5,5,6,0.92)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    backdropFilter: 'blur(12px)',
    padding: '24px'
  }}>
    <div style={{
      background: 'linear-gradient(135deg, rgba(16,185,129,0.12), rgba(5,5,6,0.95))',
      border: '1px solid rgba(16,185,129,0.35)',
      borderRadius: '24px',
      padding: '40px 32px',
      maxWidth: '480px',
      width: '100%',
      boxShadow: '0 0 60px rgba(16,185,129,0.15), 0 20px 60px rgba(0,0,0,0.6)',
      textAlign: 'center',
      fontFamily: "'Inter', system-ui, sans-serif",
      color: '#EDEDEF'
    }}>
      {/* Check icon */}
      <div style={{
        width: '72px', height: '72px', borderRadius: '50%',
        background: 'rgba(16,185,129,0.18)', border: '2px solid rgba(16,185,129,0.5)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        margin: '0 auto 20px',
        fontSize: '2rem', color: '#34d399'
      }}>✓</div>

      <h2 style={{ margin: '0 0 6px', fontSize: '1.6rem', fontWeight: '800', color: '#34d399' }}>
        Booking Confirmed!
      </h2>
      <p style={{ margin: '0 0 28px', color: '#8A8F98', fontSize: '0.9rem' }}>
        Your session has been scheduled. See details below.
      </p>

      {/* Details */}
      <div style={{
        background: 'rgba(255,255,255,0.04)', borderRadius: '12px',
        border: '1px solid rgba(255,255,255,0.07)',
        padding: '20px', marginBottom: '24px', textAlign: 'left'
      }}>
        <Row icon="📅" label="Date" value={formatDisplayDate(booking.date)} />
        <Row icon="🕐" label="Time" value={`${booking.startTime} – ${booking.endTime} ${booking.timezone || 'IST'}`} />
        <Row icon="👨‍⚕️" label="Coach" value={booking.assignedCoach?.name || '—'} />
        <Row icon="📧" label="Coach Email" value={booking.assignedCoach?.email || '—'} />
        <Row icon="🔖" label="Booking Ref" value={booking.calBookingUid || (booking.id ? booking.id.slice(0, 8) : '—')} mono />
      </div>

      {/* Sleep assessment form link */}
      {formUrl && (
        <a
          href={formUrl}
          style={{
            display: 'block', padding: '14px', borderRadius: '10px',
            background: 'linear-gradient(135deg, rgba(0,200,220,0.85), rgba(0,150,180,0.9))',
            color: '#fff', fontWeight: '700', fontSize: '1rem',
            textDecoration: 'none', marginBottom: '12px',
            boxShadow: '0 4px 20px rgba(0,200,220,0.25)',
            textAlign: 'center'
          }}
        >
          📋 Complete Sleep Assessment
        </a>
      )}

      {/* Meeting link */}
      {booking.meetingLink ? (
        <a
          href={booking.meetingLink}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: 'block', padding: '14px', borderRadius: '10px',
            background: 'linear-gradient(135deg, #059669, #10b981)',
            color: '#fff', fontWeight: '700', fontSize: '1rem',
            textDecoration: 'none', marginBottom: '12px',
            boxShadow: '0 4px 20px rgba(16,185,129,0.3)',
            textAlign: 'center'
          }}
        >
          🎥 Join Your Session
        </a>
      ) : (
        <p style={{ color: '#8A8F98', fontSize: '0.85rem', marginBottom: '12px' }}>
          You will receive a meeting link at your email from cal.com.
        </p>
      )}

      <button
        onClick={onBookAnother}
        style={{
          width: '100%', padding: '12px', borderRadius: '10px',
          background: 'transparent', border: '1px solid rgba(255,255,255,0.12)',
          color: '#8A8F98', cursor: 'pointer', fontSize: '0.9rem'
        }}
      >
        Book Another Session
      </button>
    </div>
  </div>
);

const BookingPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const doctorId = searchParams.get('docId') || searchParams.get('doctorId') || null;
  const clinicId = searchParams.get('clinicId') || null;
  const today = useMemo(() => getTodayDate(), []);
  const minDate = useMemo(() => getTomorrowDate(), []);

  const [date, setDate] = useState(minDate);
  const [slots, setSlots] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState(null);
  const [form, setForm] = useState({
    patientName: '',
    patientEmail: '',
    patientPhone: '',
    notes: ''
  });

  const loadSlots = async (selectedDate) => {
    setLoadingSlots(true);
    setError('');
    try {
      const response = await fetch(`${API_BASE}/api/booking/slots?date=${selectedDate}`);
      const data = await response.json();
      if (!response.ok || !data.success) {
        setSlots([]);
        setSelectedSlot(null);
        setError(data.message || 'Could not load slots.');
        return;
      }
      setSlots(data.slots || []);
      setSelectedSlot(prev => {
        if (!prev) return null;
        const stillExists = (data.slots || []).find(s => s.startTime === prev.startTime);
        return stillExists || null;
      });
    } catch {
      setSlots([]);
      setSelectedSlot(null);
      setError('Failed to reach booking service.');
    } finally {
      setLoadingSlots(false);
    }
  };

  const onDateChange = (newDate) => {
    if (newDate < minDate) {
      setError('Same-day booking is disabled. Please choose a date from tomorrow onward.');
      setDate(minDate);
      setSelectedSlot(null);
      loadSlots(minDate);
      return;
    }

    setDate(newDate);
    setSelectedSlot(null);
    setError('');
    loadSlots(newDate);
  };

  useEffect(() => { loadSlots(minDate); }, [minDate]);

  const validateEmail = (email) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  };

  const validatePhone = (phone) => {
    const digits = phone.replace(/[^\d]/g, '');
    return digits.length >= 10;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!selectedSlot) { setError('Please select a time slot.'); return; }
    if (!form.patientName.trim()) { setError('Please enter your full name.'); return; }
    if (!form.patientEmail.trim()) { setError('Email address is required.'); return; }
    if (!validateEmail(form.patientEmail)) { setError('Please enter a valid email address (e.g. you@example.com).'); return; }
    if (!form.patientPhone.trim()) { setError('Phone number is required.'); return; }
    if (!validatePhone(form.patientPhone)) { setError('Please enter a valid phone number (at least 10 digits, e.g. +91XXXXXXXXXX).'); return; }

    setSubmitting(true);
    try {
      const response = await fetch(`${API_BASE}/api/booking`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date,
          startTime: selectedSlot.startTime,
          patientName: form.patientName,
          patientEmail: form.patientEmail,
          patientPhone: form.patientPhone,
          notes: form.notes,
          doctorId: doctorId || null,
          clinicId: clinicId || null
        })
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        setError(data.message || 'Booking failed. Please try another slot.');
        await loadSlots(date);
        return;
      }
      setConfirmedBooking(data.booking);
    } catch {
      setError('Could not create booking. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBookAnother = () => {
    setConfirmedBooking(null);
    setForm({ patientName: '', patientEmail: '', patientPhone: '', notes: '' });
    setSelectedSlot(null);
    loadSlots(date);
  };

  return (
    <div className="booking-page" style={{ backgroundImage: `url(${bgImage})` }}>
      <div className="booking-overlay" />

      {confirmedBooking && (
        <ConfirmationCard
          booking={confirmedBooking}
          onBookAnother={handleBookAnother}
          formUrl={(() => {
            const formId = import.meta.env.VITE_YOUFORM_FORM_ID;
            if (!formId) return null;
            const base = `https://app.youform.com/forms/${formId}`;
            const params = new URLSearchParams();
            if (doctorId) params.set('docId', doctorId);
            if (clinicId) params.set('clinicId', clinicId);
            return params.toString() ? `${base}?${params.toString()}` : base;
          })()}
        />
      )}

      <div className="booking-card">
        <section className="booking-panel">
          <h2 className="booking-title">Book a Sleep Coach</h2>
          <p className="booking-subtitle">Pick a date and a 30-minute slot. We auto-assign the least loaded available coach.</p>

          <label className="booking-label">Select Date</label>
          <input
            type="date"
            className="booking-input"
            value={date}
            min={minDate}
            onChange={(e) => onDateChange(e.target.value)}
          />
          <p className="booking-subtitle" style={{ marginTop: '0.55rem', marginBottom: 0, fontSize: '0.8rem' }}>
            Same-day booking is disabled. Please select a date from tomorrow onward.
          </p>

          <div className="booking-actions">
            <button type="button" className="primary-btn" onClick={() => loadSlots(date)} disabled={loadingSlots}>
              {loadingSlots ? 'Loading Slots...' : 'Load Slots'}
            </button>
          </div>

          <div className="slot-grid">
            {slots.map((slot) => (
              <button
                key={slot.startTime}
                type="button"
                className={`slot-btn ${selectedSlot?.startTime === slot.startTime ? 'selected' : ''}`}
                onClick={() => setSelectedSlot(slot)}
              >
                {slot.label}
              </button>
            ))}
          </div>

          {!loadingSlots && slots.length === 0 && (
            <p className="booking-subtitle" style={{ marginTop: '0.8rem' }}>
              No available slots for this date.
            </p>
          )}
        </section>

        <section className="booking-panel">
          <h3 className="booking-title" style={{ fontSize: '1.1rem' }}>Your Details</h3>
          <p className="booking-subtitle">We confirm your booking and assign the coach automatically.</p>

          <form onSubmit={handleSubmit}>
            <label className="booking-label">Full Name *</label>
            <input
              type="text"
              className="booking-input"
              value={form.patientName}
              onChange={(e) => setForm({ ...form, patientName: e.target.value })}
              placeholder="Enter your full name"
              required
            />
            <label className="booking-label" style={{ marginTop: '0.75rem' }}>Email *</label>
            <input
              type="email"
              className="booking-input"
              value={form.patientEmail}
              onChange={(e) => setForm({ ...form, patientEmail: e.target.value })}
              placeholder="you@example.com"
              required
            />
            <label className="booking-label" style={{ marginTop: '0.75rem' }}>Phone *</label>
            <input
              type="tel"
              className="booking-input"
              value={form.patientPhone}
              onChange={(e) => setForm({ ...form, patientPhone: e.target.value })}
              placeholder="+91XXXXXXXXXX"
              required
            />
            <label className="booking-label" style={{ marginTop: '0.75rem' }}>Notes</label>
            <textarea
              className="booking-textarea"
              rows={4}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Optional notes (not required)"
            />
            <div className="booking-actions">
              <button type="submit" className="primary-btn" disabled={submitting || !selectedSlot}>
                {submitting ? 'Booking...' : 'Confirm Booking'}
              </button>
            </div>
          </form>

          <div className="booking-actions">
            <button type="button" className="primary-btn" onClick={() => navigate('/')}>
              Back to Home
            </button>
          </div>

          {error && <div className="booking-error">{error}</div>}
        </section>
      </div>
    </div>
  );
};

export default BookingPage;
