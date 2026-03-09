import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { MdArrowBack, MdRefresh, MdAssignment, MdClose, MdSearch, MdKeyboardArrowDown } from 'react-icons/md';

const MultiSelectFilter = ({ label, items, selectedIds, onToggle, searchValue, onSearchChange, darkMode, getLabel, getCount }) => {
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
            {/* Trigger button */}
            <button
                onClick={() => setOpen(o => !o)}
                style={{
                    width: '100%',
                    padding: '10px 14px',
                    background: darkMode ? '#334155' : '#f8fafc',
                    border: `1px solid ${darkMode ? '#475569' : '#e2e8f0'}`,
                    borderRadius: '8px',
                    color: darkMode ? '#e2e8f0' : '#374151',
                    cursor: 'pointer',
                    fontSize: '0.875rem',
                    fontWeight: '500',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    textAlign: 'left'
                }}
            >
                <span>
                    {selectedCount === 0 ? `All ${label}` : `${selectedCount} ${label} selected`}
                </span>
                <MdKeyboardArrowDown size={18} style={{ flexShrink: 0, transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
            </button>

            {/* Selected tags */}
            {selectedCount > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
                    {items.filter(item => selectedIds.has(item.id)).map(item => (
                        <span key={item.id} style={{
                            display: 'inline-flex', alignItems: 'center', gap: '4px',
                            padding: '3px 8px',
                            background: darkMode ? '#1e3a5f' : '#dbeafe',
                            color: darkMode ? '#93c5fd' : '#1d4ed8',
                            borderRadius: '20px',
                            fontSize: '0.75rem',
                            fontWeight: '500'
                        }}>
                            {getLabel(item)}
                            <MdClose size={12} style={{ cursor: 'pointer' }} onClick={() => onToggle(item.id)} />
                        </span>
                    ))}
                    <span
                        onClick={() => { items.forEach(item => { if (selectedIds.has(item.id)) onToggle(item.id); }); }}
                        style={{ display: 'inline-flex', alignItems: 'center', padding: '3px 8px', background: 'transparent', color: darkMode ? '#94a3b8' : '#64748b', borderRadius: '20px', fontSize: '0.75rem', cursor: 'pointer', textDecoration: 'underline' }}
                    >Clear all</span>
                </div>
            )}

            {/* Dropdown */}
            {open && (
                <div style={{
                    position: 'absolute',
                    top: '100%',
                    left: 0,
                    right: 0,
                    zIndex: 100,
                    marginTop: '4px',
                    background: darkMode ? '#1e293b' : '#fff',
                    border: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`,
                    borderRadius: '10px',
                    boxShadow: '0 8px 24px rgba(0,0,0,0.15)',
                    overflow: 'hidden',
                    minWidth: '260px'
                }}>
                    {/* Search */}
                    <div style={{ padding: '10px 12px', borderBottom: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`, display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <MdSearch size={16} color={darkMode ? '#94a3b8' : '#64748b'} />
                        <input
                            autoFocus
                            value={searchValue}
                            onChange={e => onSearchChange(e.target.value)}
                            placeholder={`Search ${label.toLowerCase()}...`}
                            style={{
                                flex: 1, border: 'none', outline: 'none',
                                background: 'transparent',
                                color: darkMode ? '#e2e8f0' : '#1e293b',
                                fontSize: '0.875rem'
                            }}
                        />
                        {searchValue && <MdClose size={14} style={{ cursor: 'pointer', color: darkMode ? '#94a3b8' : '#64748b' }} onClick={() => onSearchChange('')} />}
                    </div>

                    {/* Options list */}
                    <div style={{ maxHeight: '240px', overflowY: 'auto' }}>
                        {filtered.length === 0 && (
                            <div style={{ padding: '16px', color: darkMode ? '#94a3b8' : '#64748b', fontSize: '0.875rem', textAlign: 'center' }}>No results</div>
                        )}
                        {filtered.map(item => {
                            const checked = selectedIds.has(item.id);
                            const count = getCount ? getCount(item) : null;
                            return (
                                <label key={item.id} style={{
                                    display: 'flex', alignItems: 'center', gap: '10px',
                                    padding: '10px 14px', cursor: 'pointer',
                                    background: checked ? (darkMode ? '#1e3a5f' : '#eff6ff') : 'transparent',
                                    transition: 'background 0.15s'
                                }}>
                                    <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={() => onToggle(item.id)}
                                        style={{ accentColor: '#3b82f6', width: '15px', height: '15px', cursor: 'pointer' }}
                                    />
                                    <span style={{ flex: 1, color: darkMode ? '#e2e8f0' : '#1e293b', fontSize: '0.875rem' }}>{getLabel(item)}</span>
                                    {count !== null && (
                                        <span style={{ fontSize: '0.75rem', color: darkMode ? '#64748b' : '#94a3b8' }}>{count}</span>
                                    )}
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
    const [darkMode, setDarkMode] = useState(false);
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
            const response = await fetch('/api/responses');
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
            const response = await fetch('/api/admin/doctors');
            const data = await response.json();
            if (data.success) {
                setAllDoctors(data.doctors.filter(d => d.status === 'approved'));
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
        <div className={`app ${darkMode ? 'dark' : ''}`} style={{
            minHeight: '100vh',
            width: '100vw',
            background: darkMode ? '#0f172a' : '#f8fafc'
        }}>
            <div style={{
                background: darkMode ? '#1e293b' : '#fff',
                minHeight: '100vh',
                width: '100%',
                padding: '40px'
            }}>
                <div style={{
                    width: '100%',
                    maxWidth: '1600px',
                    margin: '0 auto'
                }}>
                    {/* Header */}
                    <div style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: '40px',
                        padding: '20px',
                        background: darkMode ? '#0f172a' : '#f8fafc',
                        borderRadius: '16px'
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                            <button
                                onClick={() => navigate('/admin/dashboard')}
                                style={{
                                    padding: '12px',
                                    background: darkMode ? '#334155' : '#e2e8f0',
                                    border: 'none',
                                    borderRadius: '12px',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    color: darkMode ? '#f1f5f9' : '#1e293b',
                                    transition: 'all 0.2s'
                                }}
                            >
                                <MdArrowBack size={24} />
                            </button>
                            <div>
                                <h1 style={{
                                    fontSize: '2rem',
                                    fontWeight: '700',
                                    color: darkMode ? '#f1f5f9' : '#1e293b',
                                    margin: '0 0 4px 0',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '12px'
                                }}>
                                    <MdAssignment /> Form Responses
                                </h1>
                                <p style={{
                                    color: darkMode ? '#94a3b8' : '#64748b',
                                    margin: 0,
                                    fontSize: '0.875rem'
                                }}>
                                    View all form submissions across all doctors
                                </p>
                            </div>
                        </div>
                        <button
                            onClick={() => setDarkMode(!darkMode)}
                            style={{
                                padding: '10px 20px',
                                background: darkMode ? '#334155' : '#e2e8f0',
                                border: 'none',
                                borderRadius: '8px',
                                cursor: 'pointer',
                                color: darkMode ? '#f1f5f9' : '#1e293b',
                                fontWeight: '600'
                            }}
                        >
                            {darkMode ? '☀️ Light' : '🌙 Dark'}
                        </button>
                    </div>

                    {/* Stats and Filter */}
                    <div style={{
                        display: 'grid',
                        gridTemplateColumns: '240px 1fr',
                        gap: '20px',
                        marginBottom: '30px',
                        alignItems: 'start'
                    }}>
                        {/* Stats card */}
                        <div style={{
                            background: darkMode ? '#0f172a' : 'white',
                            padding: '24px',
                            borderRadius: '16px',
                            border: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '16px'
                        }}>
                            <div style={{
                                width: '60px',
                                height: '60px',
                                borderRadius: '12px',
                                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: 'white',
                                fontSize: '1.5rem',
                                fontWeight: '700'
                            }}>
                                {filteredResponses.length}
                            </div>
                            <div>
                                <p style={{
                                    margin: 0,
                                    color: darkMode ? '#94a3b8' : '#64748b',
                                    fontSize: '0.875rem'
                                }}>
                                    {isFiltered ? 'Filtered Responses' : 'Total Responses'}
                                </p>
                                <p style={{
                                    margin: '4px 0 0 0',
                                    color: darkMode ? '#f1f5f9' : '#1e293b',
                                    fontSize: '1.25rem',
                                    fontWeight: '600'
                                }}>
                                    Form Submissions
                                </p>
                            </div>
                        </div>

                        {/* Filters card */}
                        <div style={{
                            background: darkMode ? '#0f172a' : 'white',
                            padding: '24px',
                            borderRadius: '16px',
                            border: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`,
                        }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                                <span style={{ fontWeight: '600', color: darkMode ? '#f1f5f9' : '#1e293b', fontSize: '0.9rem' }}>Filters</span>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    {isFiltered && (
                                        <button
                                            onClick={() => { setSelectedDoctorIds(new Set()); setSelectedClinicIds(new Set()); }}
                                            style={{
                                                padding: '4px 12px', background: 'transparent',
                                                border: `1px solid ${darkMode ? '#475569' : '#cbd5e1'}`,
                                                borderRadius: '6px', cursor: 'pointer',
                                                color: darkMode ? '#94a3b8' : '#64748b', fontSize: '0.8rem'
                                            }}
                                        >Clear all</button>
                                    )}
                                    <button
                                        onClick={fetchFormResponses}
                                        style={{
                                            padding: '6px 14px',
                                            background: darkMode ? '#334155' : '#f1f5f9',
                                            border: 'none',
                                            borderRadius: '8px',
                                            cursor: 'pointer',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '6px',
                                            color: darkMode ? '#e2e8f0' : '#64748b',
                                            fontWeight: '600',
                                            fontSize: '0.875rem'
                                        }}
                                    >
                                        <MdRefresh size={16} /> Refresh
                                    </button>
                                </div>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '600', color: darkMode ? '#94a3b8' : '#64748b', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Doctors</label>
                                    <MultiSelectFilter
                                        label="Doctors"
                                        items={allDoctors}
                                        selectedIds={selectedDoctorIds}
                                        onToggle={toggleDoctor}
                                        searchValue={doctorSearch}
                                        onSearchChange={setDoctorSearch}
                                        darkMode={darkMode}
                                        getLabel={d => `Dr. ${d.firstName} ${d.lastName}`}
                                        getCount={d => formResponses.filter(r => r.doctorId === d.id).length}
                                    />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '600', color: darkMode ? '#94a3b8' : '#64748b', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Clinics</label>
                                    <MultiSelectFilter
                                        label="Clinics"
                                        items={allClinics}
                                        selectedIds={selectedClinicIds}
                                        onToggle={toggleClinic}
                                        searchValue={clinicSearch}
                                        onSearchChange={setClinicSearch}
                                        darkMode={darkMode}
                                        getLabel={c => c.clinicName}
                                        getCount={c => formResponses.filter(r => r.clinicId === c.id).length}
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Responses List */}
                    <div style={{
                        background: darkMode ? '#0f172a' : 'white',
                        padding: '32px',
                        borderRadius: '16px',
                        border: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`
                    }}>
                        {loading && <p style={{ color: darkMode ? '#94a3b8' : '#64748b' }}>Loading...</p>}

                        {!loading && filteredResponses.length === 0 && (
                            <div style={{
                                textAlign: 'center',
                                padding: '48px 24px',
                                color: darkMode ? '#94a3b8' : '#64748b'
                            }}>
                                <MdAssignment size={64} style={{ opacity: 0.3, marginBottom: '16px' }} />
                                <p style={{ fontSize: '1.1rem' }}>No form responses found</p>
                            </div>
                        )}

                        {!loading && filteredResponses.length > 0 && (
                            <div style={{ overflowX: 'auto' }}>
                                <table style={{
                                    width: '100%',
                                    borderCollapse: 'collapse'
                                }}>
                                    <thead>
                                        <tr style={{
                                            borderBottom: `2px solid ${darkMode ? '#334155' : '#e2e8f0'}`
                                        }}>
                                            <th style={{
                                                padding: '12px',
                                                textAlign: 'left',
                                                color: darkMode ? '#f1f5f9' : '#1e293b',
                                                fontWeight: '600'
                                            }}>Patient Name</th>
                                            <th style={{
                                                padding: '12px',
                                                textAlign: 'left',
                                                color: darkMode ? '#f1f5f9' : '#1e293b',
                                                fontWeight: '600'
                                            }}>Doctor</th>
                                            <th style={{
                                                padding: '12px',
                                                textAlign: 'left',
                                                color: darkMode ? '#f1f5f9' : '#1e293b',
                                                fontWeight: '600'
                                            }}>Hospital</th>
                                            <th style={{
                                                padding: '12px',
                                                textAlign: 'left',
                                                color: darkMode ? '#f1f5f9' : '#1e293b',
                                                fontWeight: '600'
                                            }}>Contact</th>
                                            <th style={{
                                                padding: '12px',
                                                textAlign: 'left',
                                                color: darkMode ? '#f1f5f9' : '#1e293b',
                                                fontWeight: '600'
                                            }}>Date Submitted</th>
                                            <th style={{
                                                padding: '12px',
                                                textAlign: 'left',
                                                color: darkMode ? '#f1f5f9' : '#1e293b',
                                                fontWeight: '600'
                                            }}>Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredResponses.map((response) => (
                                            <tr key={response.id} style={{
                                                borderBottom: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`
                                            }}>
                                                <td style={{
                                                    padding: '16px 12px',
                                                    color: darkMode ? '#f1f5f9' : '#1e293b'
                                                }}>
                                                    {response.patientName}
                                                </td>
                                                <td style={{
                                                    padding: '16px 12px',
                                                    color: darkMode ? '#94a3b8' : '#64748b',
                                                    fontSize: '0.875rem'
                                                }}>
                                                    {response.doctorName}
                                                </td>
                                                <td style={{
                                                    padding: '16px 12px',
                                                    color: darkMode ? '#94a3b8' : '#64748b',
                                                    fontSize: '0.875rem'
                                                }}>
                                                    {response.hospitalLocation}
                                                </td>
                                                <td style={{
                                                    padding: '16px 12px',
                                                    color: darkMode ? '#94a3b8' : '#64748b',
                                                    fontSize: '0.875rem'
                                                }}>
                                                    {response.email || response.phoneNumber || 'N/A'}
                                                </td>
                                                <td style={{
                                                    padding: '16px 12px',
                                                    color: darkMode ? '#94a3b8' : '#64748b',
                                                    fontSize: '0.875rem'
                                                }}>
                                                    {new Date(response.date).toLocaleString('en-US', {
                                                        month: 'short',
                                                        day: 'numeric',
                                                        year: 'numeric',
                                                        hour: 'numeric',
                                                        minute: '2-digit',
                                                        hour12: true
                                                    })}
                                                </td>
                                                <td style={{
                                                    padding: '16px 12px',
                                                }}>
                                                    <a
                                                        href={`/api/responses/${response.id}/pdf`}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        style={{
                                                            display: 'inline-flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'center',
                                                            padding: '6px 12px',
                                                            borderRadius: '6px',
                                                            background: darkMode ? '#1e293b' : '#f0fdf4',
                                                            color: '#10b981',
                                                            textDecoration: 'none',
                                                            fontSize: '0.875rem',
                                                            fontWeight: '600',
                                                            border: `1px solid ${darkMode ? '#334155' : '#bbf7d0'}`
                                                        }}
                                                    >
                                                        PDF
                                                    </a>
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
        </div>
    );
};

export default FormResponsesPage;
