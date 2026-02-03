import React from 'react';
import Header from './Header';
import StatsCard from './StatsCard';
import ChartComponent from './Chart';
import './Dashboard.css';

const Dashboard = () => {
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
            title="Today's QR Scans"
            value="68"
            subtitle="+7 Today"
            icon="qr-today"
          />
          <StatsCard
            title="Total QR Scans"
            value="2,524"
            subtitle="Till Today"
            icon="qr-total"
          />
          <StatsCard
            title="Total Rewards"
            value="730"
            subtitle="Till Today"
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
