import React, { useState, useEffect } from 'react';
import StatsCard from './StatsCard';
import ChartComponent from './Chart';
import './Dashboard.css';
import { authFetch } from '../utils/auth';

const Dashboard = () => {
  const [formStats, setFormStats] = useState({
    todayCount: 0,
    totalCount: 0,
    loading: true
  });

  const [chartData, setChartData] = useState({
    rewardsData: { labels: [], values: [] },
    scansData: { labels: [], values: [] },
    loading: true
  });

  const [clinics, setClinics] = useState([]);
  const [selectedClinicId, setSelectedClinicId] = useState('all');

  const doctorId = localStorage.getItem('userId');

  const fetchClinics = async () => {
    if (!doctorId) return;
    try {
      const res = await authFetch(`/api/qr/clinics/${doctorId}`);
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          const generated = (data.clinics || []).filter(c => c.status === 'generated');
          setClinics(generated);
        }
      }
    } catch (e) {
      console.error('Error fetching clinics:', e);
    }
  };

  // Fetch booking counts (used for today/total stats)
  const fetchFormResponses = async () => {
    if (!doctorId) return;
    try {
      const url = selectedClinicId === 'all'
        ? `/api/doctors/${doctorId}/chart-data`
        : `/api/doctors/${doctorId}/chart-data?clinicId=${selectedClinicId}`;
      const response = await authFetch(url);
      if (response.ok) {
        const data = await response.json();
        const scans = data.scansData || { labels: [], values: [] };
        const today = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        const todayIdx = scans.labels.indexOf(today);
        const todayCount = todayIdx >= 0 ? scans.values[todayIdx] : 0;
        const totalCount = scans.values.reduce((s, v) => s + v, 0);
        setFormStats({ todayCount, totalCount, loading: false });
      }
    } catch (error) {
      console.error('Error fetching booking stats:', error);
      setFormStats(prev => ({ ...prev, loading: false }));
    }
  };

  // Fetch chart data
  const fetchChartData = async () => {
    if (!doctorId) return;
    try {
      const url = selectedClinicId === 'all'
        ? `/api/doctors/${doctorId}/chart-data`
        : `/api/doctors/${doctorId}/chart-data?clinicId=${selectedClinicId}`;
      const response = await authFetch(url);
      if (response.ok) {
        const data = await response.json();
        setChartData({ rewardsData: data.rewardsData, scansData: data.scansData, loading: false });
      }
    } catch (error) {
      console.error('Error fetching chart data:', error);
      setChartData(prev => ({ ...prev, loading: false }));
    }
  };

  useEffect(() => {
    fetchClinics();
  }, [doctorId]);

  useEffect(() => {
    setFormStats(prev => ({ ...prev, loading: true }));
    setChartData(prev => ({ ...prev, loading: true }));
    fetchFormResponses();
    fetchChartData();
  }, [doctorId, selectedClinicId]);

  useEffect(() => {
    const interval = setInterval(() => {
      fetchFormResponses();
      fetchChartData();
    }, 10000);
    return () => clearInterval(interval);
  }, [doctorId, selectedClinicId]);

  return (
    <div className="dashboard">
      <div className="dashboard-content">
        {/* Clinic selector */}
        {clinics.length > 0 && (
          <div style={{ marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '12px' }}>
            <label style={{
              fontSize: '0.72rem',
              fontWeight: '600',
              color: 'rgba(255,255,255,0.35)',
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              whiteSpace: 'nowrap',
            }}>
              Viewing clinic:
            </label>
            <select
              value={selectedClinicId}
              onChange={e => setSelectedClinicId(e.target.value)}
              style={{
                background: 'rgba(255,255,255,0.05)',
                border: '1px solid rgba(255,255,255,0.08)',
                borderRadius: '10px',
                color: '#EDEDEF',
                padding: '8px 34px 8px 14px',
                fontSize: '0.85rem',
                fontFamily: "'Inter', system-ui, sans-serif",
                fontWeight: '500',
                cursor: 'pointer',
                outline: 'none',
                appearance: 'none',
                backdropFilter: 'blur(12px)',
                transition: 'all 0.2s ease',
                backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%238A8F98' stroke-width='2'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E")`,
                backgroundRepeat: 'no-repeat',
                backgroundPosition: 'right 12px center',
                minWidth: '200px',
              }}
            >
              <option value="all" style={{ background: '#0a0a0c' }}>All Clinics</option>
              {clinics.map(c => (
                <option key={c.id} value={c.id} style={{ background: '#0a0a0c' }}>{c.clinicName}</option>
              ))}
            </select>
          </div>
        )}

        <div className="stats-row">
          <StatsCard
            title="Sessions Booked Today"
            value={formStats.loading ? '...' : formStats.todayCount.toString()}
            subtitle={selectedClinicId === 'all' ? 'All Clinics' : clinics.find(c=>c.id===selectedClinicId)?.clinicName || ''}
            icon="qr-today"
          />
          <StatsCard
            title="Total Sessions Booked"
            value={formStats.loading ? '...' : formStats.totalCount.toString()}
            subtitle={selectedClinicId === 'all' ? 'All Clinics' : clinics.find(c=>c.id===selectedClinicId)?.clinicName || ''}
            icon="qr-total"
          />
          <StatsCard
            title="Total Rewards"
            value={formStats.loading ? '...' : (formStats.totalCount * 10).toString()}
            subtitle="10 points per booking"
            icon="rewards"
          />
        </div>

        {!chartData.loading && chartData.rewardsData.labels.length > 0 ? (
          <div className="charts-row">
            <ChartComponent
              key={`rewards-${selectedClinicId}`}
              title="Rewards Earned Over Time"
              data={chartData.rewardsData}
              color="rgba(0, 230, 255, 0.9)"
              gradientColor="rgba(0, 230, 255, 0.3)"
            />
            <ChartComponent
              key={`scans-${selectedClinicId}`}
              title="Sessions Booked Over Time"
              data={chartData.scansData}
              color="rgba(0, 230, 255, 0.9)"
              gradientColor="rgba(0, 230, 255, 0.2)"
            />
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: '2rem', color: '#8A8F98' }}>
            {chartData.loading ? 'Loading charts...' : 'No data yet. Bookings will appear here once sessions are scheduled.'}
          </div>
        )}
      </div>
    </div>
  );
};

export default Dashboard;
