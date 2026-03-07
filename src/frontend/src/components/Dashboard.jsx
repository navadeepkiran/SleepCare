import React, { useState, useEffect } from 'react';
import Header from './Header';
import StatsCard from './StatsCard';
import ChartComponent from './Chart';
import './Dashboard.css';

const Dashboard = ({ darkMode }) => {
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

  // Get doctor ID from localStorage (you'll need to set this during login)
  const doctorId = localStorage.getItem('userId');

  // Fetch form responses
  const fetchFormResponses = async () => {
    if (!doctorId) return;

    try {
      const response = await fetch(`/api/doctors/${doctorId}/responses`);
      if (response.ok) {
        const result = await response.json();
        const data = result.responses || result; // Handle both formats
        
        // Count today's forms
        const today = new Date().toDateString();
        const todayForms = data.filter(form => 
          new Date(form.date || form.submittedAt).toDateString() === today
        ).length;

        setFormStats({
          todayCount: todayForms,
          totalCount: data.length,
          loading: false
        });
      }
    } catch (error) {
      console.error('Error fetching form responses:', error);
      setFormStats(prev => ({ ...prev, loading: false }));
    }
  };

  // Fetch chart data
  const fetchChartData = async () => {
    if (!doctorId) return;

    try {
      const response = await fetch(`/api/doctors/${doctorId}/chart-data`);
      if (response.ok) {
        const data = await response.json();
        console.log('Chart data received:', data);
        setChartData({
          rewardsData: data.rewardsData,
          scansData: data.scansData,
          loading: false
        });
      }
    } catch (error) {
      console.error('Error fetching chart data:', error);
      setChartData(prev => ({ ...prev, loading: false }));
    }
  };

  // Initial fetch
  useEffect(() => {
    fetchFormResponses();
    fetchChartData();
  }, [doctorId]);

  // Polling - fetch every 10 seconds for live updates
  useEffect(() => {
    const interval = setInterval(() => {
      fetchFormResponses();
      fetchChartData();
    }, 10000); // 10 seconds

    return () => clearInterval(interval);
  }, [doctorId]);

  return (
    <div className={`dashboard ${darkMode ? 'dark' : ''}`} style={{
      background: darkMode ? '#0f172a' : '#f8fafc'
    }}>
      <Header darkMode={darkMode} />
      <div className="dashboard-content" style={{
        background: darkMode ? '#0f172a' : '#f8fafc'
      }}>
        <div className="stats-row">
          <StatsCard
            title="Today's Form Submissions"
            value={formStats.loading ? '...' : formStats.todayCount.toString()}
            subtitle="+New Today"
            icon="qr-today"
          />
          <StatsCard
            title="Total Form Submissions"
            value={formStats.loading ? '...' : formStats.totalCount.toString()}
            subtitle="Till Today"
            icon="qr-total"
          />
          <StatsCard
            title="Total Rewards"
            value={formStats.loading ? '...' : (formStats.totalCount * 10).toString()}
            subtitle="10 points per form"
            icon="rewards"
          />
        </div>

        {!chartData.loading && chartData.rewardsData.labels.length > 0 ? (
          <div className="charts-row">
            <ChartComponent
              title="Rewards Earned Over Time"
              data={chartData.rewardsData}
              color="#f59e0b"
              gradientColor="rgba(245, 158, 11, 0.2)"
            />

            <ChartComponent
              title="Form Submissions Over Time"
              data={chartData.scansData}
              color="#3b82f6"
              gradientColor="rgba(59, 130, 246, 0.2)"
            />
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: '2rem', color: '#666' }}>
            {chartData.loading ? 'Loading charts...' : 'No data available yet. Submit forms to see charts.'}
          </div>
        )}
      </div>
    </div>
  );
};

export default Dashboard;
