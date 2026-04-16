import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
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

const BookingPage = () => {
  const navigate = useNavigate();
  const today = useMemo(() => getTodayDate(), []);

  const [date, setDate] = useState(today);
  const [slots, setSlots] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [meetingLink, setMeetingLink] = useState('');
  const [form, setForm] = useState({
    patientName: '',
    patientEmail: '',
    patientPhone: '',
    notes: ''
  });

  const loadSlots = async (selectedDate) => {
    setLoadingSlots(true);
    setError('');
    setSuccess('');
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
    setDate(newDate);
    setSelectedSlot(null);
    loadSlots(newDate);
  };

  useEffect(() => {
    loadSlots(today);
  }, [today]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!selectedSlot) {
      setError('Please select a time slot.');
      return;
    }
    if (!form.patientName.trim()) {
      setError('Please enter your name.');
      return;
    }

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
          notes: form.notes
        })
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        setError(data.message || 'Booking failed. Please try another slot.');
        await loadSlots(date);
        return;
      }

      setSuccess(`Booked for ${data.booking.date} at ${data.booking.startTime} (${data.booking.timezone || 'IST'}).`);
      setMeetingLink(data.booking.meetingLink || '');
      setSelectedSlot(null);
      setForm({ patientName: '', patientEmail: '', patientPhone: '', notes: '' });
      await loadSlots(date);
    } catch {
      setError('Could not create booking. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="booking-page" style={{ backgroundImage: `url(${bgImage})` }}>
      <div className="booking-overlay" />

      <div className="booking-card">
        <section className="booking-panel">
          <h2 className="booking-title">Book a Sleep Coach</h2>
          <p className="booking-subtitle">Pick a date and a 30-minute slot. We auto-assign the least loaded available coach.</p>

          <label className="booking-label">Select Date</label>
          <input
            type="date"
            className="booking-input"
            value={date}
            min={today}
            onChange={(e) => onDateChange(e.target.value)}
          />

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
              placeholder="Enter your name"
            />

            <label className="booking-label" style={{ marginTop: '0.75rem' }}>Email</label>
            <input
              type="email"
              className="booking-input"
              value={form.patientEmail}
              onChange={(e) => setForm({ ...form, patientEmail: e.target.value })}
              placeholder="you@example.com"
            />

            <label className="booking-label" style={{ marginTop: '0.75rem' }}>Phone</label>
            <input
              type="tel"
              className="booking-input"
              value={form.patientPhone}
              onChange={(e) => setForm({ ...form, patientPhone: e.target.value })}
              placeholder="+91XXXXXXXXXX"
            />

            <label className="booking-label" style={{ marginTop: '0.75rem' }}>Notes</label>
            <textarea
              className="booking-textarea"
              rows={4}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Optional notes"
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
          {success && (
            <div className="booking-success">
              <div>{success}</div>
              {meetingLink && (
                <div style={{ marginTop: '0.5rem' }}>
                  <a href={meetingLink} target="_blank" rel="noopener noreferrer" style={{ color: '#34d399', fontWeight: '700', textDecoration: 'underline' }}>
                    🎥 Join your session
                  </a>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default BookingPage;
