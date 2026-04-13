import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { MdArrowBack, MdRefresh, MdAssignment, MdClose, MdSearch, MdKeyboardArrowDown } from 'react-icons/md';
import { authFetch } from '../utils/auth';
import { printPDFReport, downloadPDFReport } from '../utils/pdfGenerator';

/* ─── design tokens (shared with DoctorsListPage) ────── */
const T = {
    bg: '#050506',
    bgElevated: '#0a0a0c',
    surface: 'rgba(255,255,255,0.05)',
    surfaceHover: 'rgba(255,255,255,0.08)',
    border: 'rgba(255,255,255,0.06)',
    borderHover: 'rgba(255,255,255,0.10)',
    fg: '#EDEDEF',
    fgMuted: '#8A8F98',
    accent: 'rgba(0,200,220,0.9)',
    accentBright: 'rgba(0,230,255,1)',
    accentGlow: 'rgba(0,200,220,0.3)',
};

const card = {
    background: 'linear-gradient(to bottom, rgba(255,255,255,0.07), rgba(255,255,255,0.02))',
    border: '1px solid rgba(255,255,255,0.06)',
    borderRadius: '16px',
    boxShadow: '0 0 0 1px rgba(255,255,255,0.06), 0 4px 24px rgba(0,0,0,0.4)',
};

const MultiSelectFilter = ({ label, items, selectedIds, onToggle, searchValue, onSearchChange, getLabel, getCount }) => {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);

    useEffect(() => {
        const handleClick = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
        document.addEventListener('mousedown', handleClick);
        return () => document.removeEventListener('mousedown', handleClick);
    }, []);

    const filtered = items.filter(item => getLabel(item).toLowerCase().includes(searchValue.toLowerCase()));
    const selectedCount = selectedIds.size;

    return (
        <div ref={ref} style={{ position: 'relative', flex: 1 }}>
            <button
                onClick={() => setOpen(o => !o)}
                style={{
                    width: '100%', padding: '10px 14px',
                    background: T.surface, border: `1px solid ${T.border}`,
                    borderRadius: '8px', color: T.fg, cursor: 'pointer',
                    fontSize: '0.85rem', fontWeight: '500',
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px',
                    textAlign: 'left', fontFamily: "'Inter', system-ui, sans-serif", transition: 'all 0.2s',
                }}
                onMouseOver={e => e.currentTarget.style.background = T.surfaceHover}
                onMouseOut={e => e.currentTarget.style.background = T.surface}
            >
                <span>{selectedCount === 0 ? `All ${label}` : `${selectedCount} ${label} selected`}</span>
                <MdKeyboardArrowDown size={18} style={{ flexShrink: 0, transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
            </button>

            {selectedCount > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
                    {items.filter(item => selectedIds.has(item.id)).map(item => (
                        <span key={item.id} style={{
                            display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 8px',
                            background: 'rgba(0,200,220,0.12)', color: 'rgba(0,230,255,0.9)',
                            borderRadius: '20px', fontSize: '0.75rem', fontWeight: '500', border: '1px solid rgba(0,200,220,0.25)',
                        }}>
                            {getLabel(item)}
                            <MdClose size={12} style={{ cursor: 'pointer' }} onClick={() => onToggle(item.id)} />
                        </span>
                    ))}
                    <span
                        onClick={() => { items.forEach(item => { if (selectedIds.has(item.id)) onToggle(item.id); }); }}
                        style={{ display: 'inline-flex', alignItems: 'center', padding: '3px 8px', background: 'transparent', color: T.fgMuted, borderRadius: '20px', fontSize: '0.75rem', cursor: 'pointer', textDecoration: 'underline' }}
                    >Clear all</span>
                </div>
            )}

            {open && (
                <div style={{
                    position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 100, marginTop: '4px',
                    background: T.bgElevated, border: `1px solid ${T.border}`, borderRadius: '10px',
                    boxShadow: '0 8px 32px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.06)',
                    overflow: 'hidden', minWidth: '260px',
                }}>
                    <div style={{ padding: '10px 12px', borderBottom: `1px solid ${T.border}`, display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <MdSearch size={16} color={T.fgMuted} />
                        <input
                            autoFocus value={searchValue} onChange={e => onSearchChange(e.target.value)}
                            placeholder={`Search ${label.toLowerCase()}...`}
                            style={{ flex: 1, border: 'none', outline: 'none', background: 'transparent', color: T.fg, fontSize: '0.85rem', fontFamily: "'Inter', system-ui, sans-serif" }}
                        />
                        {searchValue && <MdClose size={14} style={{ cursor: 'pointer', color: T.fgMuted }} onClick={() => onSearchChange('')} />}
                    </div>
                    <div style={{ maxHeight: '240px', overflowY: 'auto' }}>
                        {filtered.length === 0 && (
                            <div style={{ padding: '16px', color: T.fgMuted, fontSize: '0.85rem', textAlign: 'center' }}>No results</div>
                        )}
                        {filtered.map(item => {
                            const checked = selectedIds.has(item.id);
                            const count = getCount ? getCount(item) : null;
                            return (
                                <label key={item.id} style={{
                                    display: 'flex', alignItems: 'center', gap: '10px',
                                    padding: '10px 14px', cursor: 'pointer',
                                    background: checked ? 'rgba(0,200,220,0.10)' : 'transparent',
                                    transition: 'background 0.15s',
                                }}>
                                    <input type="checkbox" checked={checked} onChange={() => onToggle(item.id)}
                                        style={{ accentColor: '#10b981', width: '16px', height: '16px', cursor: 'pointer' }} />
                                    <span style={{ flex: 1, color: T.fg, fontSize: '0.85rem' }}>{getLabel(item)}</span>
                                    {count !== null && <span style={{ fontSize: '0.72rem', color: T.fgMuted }}>{count}</span>}
                                </label>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
};

const FormResponsesPage = () => {
    const [formResponses, setFormResponses] = useState([]);
    const [allDoctors, setAllDoctors] = useState([]);
    const [allClinics, setAllClinics] = useState([]);
    const [selectedDoctorIds, setSelectedDoctorIds] = useState(new Set());
    const [selectedClinicIds, setSelectedClinicIds] = useState(new Set());
    const [doctorSearch, setDoctorSearch] = useState('');
    const [clinicSearch, setClinicSearch] = useState('');
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    const fetchFormResponses = async () => {
        setLoading(true);
        try {
            const response = await authFetch('/api/responses');
            const data = await response.json();
            if (data.success) {
                setFormResponses(data.responses);
            }
        } catch (error) {
            console.error('Error fetching form responses:', error);
        } finally {
            setLoading(false);
        }
    };

    const fetchAllDoctors = async () => {
        try {
            const response = await authFetch('/api/admin/doctors');
            const data = await response.json();
            if (data.success) {
                setAllDoctors(data.doctors.filter(d => d.status === 'approved' || d.status === 'fully_approved'));
            }
        } catch (error) {
            console.error('Error fetching doctors:', error);
        }
    };

    useEffect(() => {
        fetchFormResponses();
        fetchAllDoctors();
    }, []);

    // Derive available clinics from responses
    useEffect(() => {
        const clinicsMap = new Map();
        formResponses.forEach(r => {
            if (r.clinicId && r.clinicName) {
                if (!clinicsMap.has(r.clinicId)) {
                    clinicsMap.set(r.clinicId, { id: r.clinicId, clinicName: r.clinicName });
                }
            }
        });
        setAllClinics(Array.from(clinicsMap.values()));
    }, [formResponses]);

    const toggleDoctor = (id) => {
        setSelectedDoctorIds(prev => {
            const next = new Set(prev);
            next.has(id) ? next.delete(id) : next.add(id);
            return next;
        });
    };

    const toggleClinic = (id) => {
        setSelectedClinicIds(prev => {
            const next = new Set(prev);
            next.has(id) ? next.delete(id) : next.add(id);
            return next;
        });
    };

    const filteredResponses = formResponses.filter(response => {
        const noDoctorFilter = selectedDoctorIds.size === 0;
        const noClinicFilter = selectedClinicIds.size === 0;
        if (noDoctorFilter && noClinicFilter) return true;
        const doctorMatch = !noDoctorFilter && selectedDoctorIds.has(response.doctorId);
        const clinicMatch = !noClinicFilter && selectedClinicIds.has(response.clinicId);
        if (!noDoctorFilter && !noClinicFilter) return doctorMatch || clinicMatch;
        if (!noDoctorFilter) return doctorMatch;
        return clinicMatch;
    });

    const isFiltered = selectedDoctorIds.size > 0 || selectedClinicIds.size > 0;

    return (
        <div style={{
            minHeight: '100vh',
            width: '100vw',
            background: T.bg,
            fontFamily: "'Inter', system-ui, sans-serif",
            color: T.fg,
            position: 'relative',
            overflow: 'hidden',
        }}>
            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap');
                @keyframes frBlobFloat { 0%,100% { transform: translateX(-50%) translateY(0); } 50% { transform: translateX(-50%) translateY(-24px); } }
            `}</style>

            {/* Ambient blobs */}
            <div style={{ position: 'fixed', top: '-200px', left: '50%', transform: 'translateX(-50%)', width: '1000px', height: '700px', background: 'radial-gradient(ellipse, rgba(0,200,220,0.18) 0%, transparent 70%)', filter: 'blur(100px)', borderRadius: '100%', pointerEvents: 'none', zIndex: 0, animation: 'frBlobFloat 10s ease-in-out infinite' }} />
            <div style={{ position: 'fixed', bottom: '0', right: '-100px', width: '500px', height: '400px', background: 'radial-gradient(ellipse, rgba(0,200,220,0.08) 0%, transparent 70%)', filter: 'blur(80px)', borderRadius: '100%', pointerEvents: 'none', zIndex: 0 }} />

            <div style={{ position: 'relative', zIndex: 1, padding: '32px 40px', maxWidth: '1600px', margin: '0 auto' }}>

                {/* ── Header ── */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '32px' }}>
                    <button
                        onClick={() => navigate('/admin/dashboard')}
                        style={{
                            width: '38px', height: '38px', display: 'flex', alignItems: 'center', justifyContent: 'center',
                            background: T.surface, border: `1px solid ${T.border}`, borderRadius: '10px',
                            cursor: 'pointer', color: T.fg, transition: 'all 0.2s',
                        }}
                        onMouseOver={e => { e.currentTarget.style.background = T.surfaceHover; e.currentTarget.style.borderColor = T.borderHover; }}
                        onMouseOut={e => { e.currentTarget.style.background = T.surface; e.currentTarget.style.borderColor = T.border; }}
                    >
                        <MdArrowBack size={18} />
                    </button>
                    <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <MdAssignment size={22} style={{ color: T.accent }} />
                            <h1 style={{
                                margin: 0, fontSize: '1.6rem', fontWeight: '700', letterSpacing: '-0.03em',
                                background: 'linear-gradient(to bottom, #fff, rgba(255,255,255,0.7))',
                                WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text',
                            }}>
                                Form Responses
                            </h1>
                        </div>
                        <p style={{ margin: '4px 0 0', fontSize: '0.8rem', color: T.fgMuted }}>View all form submissions across all doctors</p>
                    </div>
                </div>

                {/* ── Stats + Filters ── */}
                <div style={{ display: 'grid', gridTemplateColumns: '200px 1fr', gap: '16px', marginBottom: '24px', alignItems: 'start' }}>
                    <div style={{ ...card, padding: '20px 24px' }}>
                        <p style={{ color: T.fgMuted, fontSize: '0.78rem', margin: '0 0 4px', fontWeight: '500', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                            {isFiltered ? 'Filtered' : 'Total'}
                        </p>
                        <p style={{ fontSize: '2rem', fontWeight: '700', color: '#34d399', margin: '0 0 2px', letterSpacing: '-0.04em', lineHeight: 1 }}>
                            {filteredResponses.length}
                        </p>
                        <p style={{ margin: 0, color: T.fgMuted, fontSize: '0.75rem' }}>Form Submissions</p>
                    </div>

                    <div style={{ ...card, padding: '20px 24px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                            <span style={{ fontWeight: '600', color: T.fg, fontSize: '0.85rem' }}>Filters</span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                {isFiltered && (
                                    <button
                                        onClick={() => { setSelectedDoctorIds(new Set()); setSelectedClinicIds(new Set()); }}
                                        style={{
                                            padding: '4px 12px', background: 'transparent',
                                            border: `1px solid ${T.border}`, borderRadius: '6px',
                                            cursor: 'pointer', color: T.fgMuted, fontSize: '0.78rem',
                                            fontFamily: "'Inter', system-ui, sans-serif",
                                        }}
                                    >Clear all</button>
                                )}
                                <button
                                    onClick={fetchFormResponses}
                                    style={{
                                        padding: '7px 14px', background: T.surface,
                                        border: `1px solid rgba(255,255,255,0.07)`, borderRadius: '8px',
                                        cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px',
                                        color: T.fgMuted, fontWeight: '500', fontSize: '0.8rem',
                                        fontFamily: "'Inter', system-ui, sans-serif", transition: 'all 0.2s',
                                    }}
                                    onMouseOver={e => e.currentTarget.style.background = T.surfaceHover}
                                    onMouseOut={e => e.currentTarget.style.background = T.surface}
                                >
                                    <MdRefresh size={15} /> Refresh
                                </button>
                            </div>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '600', color: T.fgMuted, marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Doctors</label>
                                <MultiSelectFilter
                                    label="Doctors" items={allDoctors} selectedIds={selectedDoctorIds}
                                    onToggle={toggleDoctor} searchValue={doctorSearch} onSearchChange={setDoctorSearch}
                                    getLabel={d => `Dr. ${d.firstName} ${d.lastName}`}
                                    getCount={d => formResponses.filter(r => r.doctorId === d.id).length}
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '600', color: T.fgMuted, marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Clinics</label>
                                <MultiSelectFilter
                                    label="Clinics" items={allClinics} selectedIds={selectedClinicIds}
                                    onToggle={toggleClinic} searchValue={clinicSearch} onSearchChange={setClinicSearch}
                                    getLabel={c => c.clinicName}
                                    getCount={c => formResponses.filter(r => r.clinicId === c.id).length}
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* ── Responses Table ── */}
                <div style={{ ...card, padding: '0', overflow: 'hidden' }}>
                    {loading && <div style={{ padding: '24px', color: T.fgMuted, fontSize: '0.85rem' }}>Loading…</div>}

                    {!loading && filteredResponses.length === 0 && (
                        <div style={{ textAlign: 'center', padding: '64px 24px', color: T.fgMuted }}>
                            <MdAssignment size={48} style={{ opacity: 0.15, display: 'block', margin: '0 auto 16px' }} />
                            <p style={{ fontSize: '0.95rem', margin: 0 }}>No form responses found</p>
                        </div>
                    )}

                    {!loading && filteredResponses.length > 0 && (
                        <div style={{ overflowX: 'auto' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                <thead>
                                    <tr>
                                        {['Patient Name', 'Doctor Name', 'Hospital', 'Email', 'Date Submitted', 'Report'].map(col => (
                                            <th key={col} style={{
                                                padding: '14px 16px', textAlign: 'left',
                                                background: 'rgba(255,255,255,0.02)',
                                                color: T.fgMuted, fontWeight: '600', fontSize: '0.75rem',
                                                textTransform: 'uppercase', letterSpacing: '0.06em',
                                                borderBottom: `1px solid ${T.border}`,
                                            }}>
                                                {col}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredResponses.map((response, i) => (
                                        <tr
                                            key={response.id}
                                            style={{ borderBottom: i < filteredResponses.length - 1 ? '1px solid rgba(255,255,255,0.04)' : 'none', transition: 'background 0.15s' }}
                                            onMouseOver={e => e.currentTarget.style.background = 'rgba(255,255,255,0.025)'}
                                            onMouseOut={e => e.currentTarget.style.background = 'transparent'}
                                        >
                                            <td style={{ padding: '14px 16px', color: T.fg, fontWeight: '500', fontSize: '0.88rem' }}>
                                                {response.patientName}
                                            </td>
                                            <td style={{ padding: '14px 16px', color: T.fgMuted, fontSize: '0.85rem' }}>
                                                {response.doctorName}
                                            </td>
                                            <td style={{ padding: '14px 16px', color: T.fgMuted, fontSize: '0.85rem' }}>
                                                {response.hospitalLocation}
                                            </td>
                                            <td style={{ padding: '14px 16px', color: T.fgMuted, fontSize: '0.85rem' }}>
                                                {response.email || response.phoneNumber || 'N/A'}
                                            </td>
                                            <td style={{ padding: '14px 16px', color: T.fgMuted, fontSize: '0.85rem' }}>
                                                {new Date(response.date).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })}
                                            </td>
                                            <td style={{ padding: '14px 16px' }}>
                                                <div style={{ display: 'flex', gap: '6px' }}>
                                                    <button
                                                        onClick={async (e) => {
                                                            const btn = e.currentTarget;
                                                            btn.disabled = true; btn.textContent = '…';
                                                            try {
                                                                await printPDFReport(
                                                                    response.patientName || 'Patient',
                                                                    response.date || response.submittedAt || new Date().toISOString(),
                                                                    response.formData || {}
                                                                );
                                                            } catch { alert('Print failed.'); }
                                                            finally { btn.disabled = false; btn.innerHTML = '🖨️ Print'; }
                                                        }}
                                                        title="Print report via browser"
                                                        style={{
                                                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '4px',
                                                            padding: '5px 10px', borderRadius: '7px',
                                                            background: 'rgba(100,116,139,0.12)', color: '#94a3b8',
                                                            border: '1px solid rgba(100,116,139,0.25)', cursor: 'pointer',
                                                            fontSize: '0.78rem', fontWeight: '600',
                                                        }}
                                                    >
                                                        🖨️ Print
                                                    </button>
                                                    <button
                                                        onClick={async (e) => {
                                                            const btn = e.currentTarget;
                                                            btn.disabled = true; btn.textContent = '…';
                                                            try {
                                                                await downloadPDFReport(
                                                                    response.patientName || 'Patient',
                                                                    response.date || response.submittedAt || new Date().toISOString(),
                                                                    response.formData || {}
                                                                );
                                                            } catch { alert('PDF generation failed.'); }
                                                            finally { btn.disabled = false; btn.innerHTML = '⬇️ PDF'; }
                                                        }}
                                                        title="Download PDF (no borders)"
                                                        style={{
                                                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '4px',
                                                            padding: '5px 10px', borderRadius: '7px',
                                                            background: 'rgba(16,185,129,0.12)', color: '#34d399',
                                                            border: '1px solid rgba(16,185,129,0.25)', cursor: 'pointer',
                                                            fontSize: '0.78rem', fontWeight: '600',
                                                        }}
                                                    >
                                                        ⬇️ PDF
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
            </div>
        </div>
    );
};

export default FormResponsesPage;
