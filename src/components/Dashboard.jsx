import React, { useState, useEffect } from 'react';
import Header from './Header';
import StatsCard from './StatsCard';
import ChartComponent from './Chart';
import './Dashboard.css';

const Dashboard = () => {
  const [formStats, setFormStats] = useState({
    todayCount: 0,
    totalCount: 0,
    loading: true
  });

  // Get doctor ID from localStorage (you'll need to set this during login)
  const doctorId = localStorage.getItem('doctorId');

  // Fetch form responses
  const fetchFormResponses = async () => {
    if (!doctorId) return;

    try {
      const response = await fetch(`http://localhost:3001/api/doctors/${doctorId}/responses`);
      if (response.ok) {
        const data = await response.json();
        
        // Count today's forms
        const today = new Date().toDateString();
        const todayForms = data.filter(form => 
          new Date(form.submittedAt).toDateString() === today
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

  // Initial fetch
  useEffect(() => {
    fetchFormResponses();
  }, [doctorId]);

  // Polling - fetch every 10 seconds for live updates
  useEffect(() => {
    const interval = setInterval(() => {
      fetchFormResponses();
    }, 10000); // 10 seconds

    return () => clearInterval(interval);
  }, [doctorId]);

  /* 
    Data: 1 point per month, but April has weekly points.
    Labels: Jan, Feb, Mar, Apr W1, Apr W2, Apr W3, Apr W4, May, Jun
  */
  const rewardsData = {
    labels: ['Jan', 'Feb', 'Mar', 'Apr 1', 'Apr 8', 'Apr 15', 'Apr 22', 'May', 'Jun'],
    values: [350, 420, 380, 450, 480, 520, 550, 600, 640],
  };

  const scansData = {
    labels: ['Jan', 'Feb', 'Mar', 'Apr 1', 'Apr 8', 'Apr 15', 'Apr 22', 'May', 'Jun'],
    values: [45, 52, 49, 60, 65, 72, 80, 95, 110],
  };

  return (
    <div className="dashboard">
      <Header />
      <div className="dashboard-content">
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

        <ChartComponent
          title="Rewards Earned Over Time"
          data={rewardsData}
          color="#f59e0b"
          gradientColor="rgba(245, 158, 11, 0.2)"
        />

        <ChartComponent
          title="QR Scans Over Time"
          data={scansData}
          color="#3b82f6"
          gradientColor="rgba(59, 130, 246, 0.2)"
        />
      </div>
    </div>
  );
};

export default Dashboard;
