import { useNavigate } from 'react-router-dom';
import bgImage from '../assets/bg.png';

const LandingPage = () => {
  const navigate = useNavigate();

  return (
    <div style={{
      minHeight: '100vh',
      width: '100%',
      background: `url(${bgImage}) center/cover no-repeat fixed`,
      backgroundColor: '#050506',
      fontFamily: "'Inter', system-ui, sans-serif",
      color: '#EDEDEF',
      position: 'relative',
      overflowX: 'hidden',
      display: 'flex',
      flexDirection: 'column',
    }}>
      {/* Dark overlay */}
      <div style={{
        position: 'fixed', inset: 0,
        background: 'rgba(5, 5, 6, 0.60)',
        pointerEvents: 'none', zIndex: 0,
      }} />

      {/* ── Nav ─────────────────────────────────────── */}
      <nav style={{
        position: 'relative', zIndex: 1,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 40px', height: '60px',
      }}>
        <span style={{
          fontSize: '1.25rem', fontWeight: '700', letterSpacing: '-0.03em',
          background: 'linear-gradient(to bottom, #ffffff, rgba(255,255,255,0.75))',
          WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
          backgroundClip: 'text',
        }}>
          SleepAlfa
        </span>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button onClick={() => navigate('/login')} style={btnOutline}>Sign In</button>
          <button onClick={() => navigate('/register')} style={btnPrimary}>Get Started</button>
        </div>
      </nav>

      {/* ── Hero ────────────────────────────────────── */}
      <section style={{
        position: 'relative', zIndex: 1, flex: 1,
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center', padding: '100px 24px 80px',
      }}>
        <h1 style={{
          fontSize: 'clamp(2.5rem, 6vw, 4.5rem)',
          fontWeight: '800', lineHeight: 1.05,
          letterSpacing: '-0.03em', margin: '0 0 24px',
          maxWidth: '760px',
          background: 'linear-gradient(to bottom, #ffffff 40%, rgba(255,255,255,0.55))',
          WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text',
        }}>
          Sleep assessments,<br />simplified.
        </h1>

        <p style={{
          fontSize: '1.125rem', color: '#8A8F98', lineHeight: 1.65,
          maxWidth: '520px', margin: '0 0 44px',
        }}>
          Get clinic-wise insights and rewards, generate QR codes for your clinic and detailed reports for patients.
        </p>

        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'center' }}>
          <button onClick={() => navigate('/booking')} style={{ ...btnOutline, fontSize: '1rem', padding: '14px 32px' }}>
            Book Session
          </button>
          <button onClick={() => navigate('/register')} style={{ ...btnPrimary, fontSize: '1rem', padding: '14px 32px' }}>
            Create free account
          </button>
          <button onClick={() => navigate('/login')} style={{ ...btnOutline, fontSize: '1rem', padding: '14px 32px' }}>
            Sign in
          </button>
        </div>
      </section>

      {/* ── Footer ──────────────────────────────────── */}
      <footer style={{
        position: 'relative', zIndex: 1,
        borderTop: '1px solid rgba(255,255,255,0.07)',
        padding: '24px 40px',
        marginTop: 'auto',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        flexWrap: 'wrap', gap: '8px',
        fontSize: '0.8125rem', color: '#8A8F98',
      }}>
        <span>© 2026 SleepAlfa. All rights reserved.</span>
        <span>
          Sleep.<span style={{ margin: '0 8px', opacity: 0.3 }}>·</span>
          Heal.<span style={{ margin: '0 8px', opacity: 0.3 }}>·</span>
          Thrive.
        </span>
      </footer>
    </div>
  );
};

/* ── Shared button styles ─────────────────────── */
const btnPrimary = {
  padding: '10px 22px',
  background: 'rgba(0,200,220,0.85)',
  color: '#fff',
  border: 'none',
  borderRadius: '9px',
  fontWeight: '600',
  fontSize: '0.875rem',
  cursor: 'pointer',
  fontFamily: "'Inter', system-ui, sans-serif",
  boxShadow: '0 0 0 1px rgba(0,200,220,0.5), 0 4px 14px rgba(0,200,220,0.3)',
  transition: 'background 0.2s, transform 0.15s',
};

const btnOutline = {
  padding: '10px 22px',
  background: 'rgba(255,255,255,0.05)',
  color: '#EDEDEF',
  border: '1px solid rgba(255,255,255,0.12)',
  borderRadius: '9px',
  fontWeight: '600',
  fontSize: '0.875rem',
  cursor: 'pointer',
  fontFamily: "'Inter', system-ui, sans-serif",
  backdropFilter: 'blur(8px)',
  transition: 'background 0.2s, border-color 0.2s',
};

export default LandingPage;
