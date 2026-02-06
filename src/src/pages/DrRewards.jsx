import React from 'react';
import Header from '../components/Header';
import { MdQrCode2, MdDescription, MdPerson } from 'react-icons/md';
import './DrRewards.css';

const DrRewards = () => {
  const rewardItems = [
    {
      id: 1,
      title: 'QR Scans',
      points: 5,
      icon: MdQrCode2,
      description: 'Earn 5 points for each QR code scan',
      color: '#3b82f6',
      count: 90, // Number of QR scans done (90 × 5 = 450)
    },
    {
      id: 2,
      title: 'Form Filling',
      points: 10,
      icon: MdDescription,
      description: 'Earn 10 points for each form completed',
      color: '#10b981',
      count: 20, // Number of forms filled (20 × 10 = 200)
    },
    {
      id: 3,
      title: 'Sleep Specialist Booked',
      points: 20,
      icon: MdPerson,
      description: 'Earn 20 points for each sleep specialist booking',
      color: '#f59e0b',
      count: 4, // Number of bookings (4 × 20 = 80)
    },
  ];

  // Calculate earned points for each category and total
  const earnedPoints = rewardItems.map(item => ({
    ...item,
    earned: item.points * item.count
  }));

  const totalPoints = earnedPoints.reduce((sum, item) => sum + item.earned, 0);

  return (
    <div className="dr-rewards">
      <Header />
      <div className="dr-rewards-content">
        <h2 className="rewards-title">Points for Activities</h2>
        <div className="rewards-grid">
          {earnedPoints.map((item) => (
            <div key={item.id} className="reward-card" style={{ '--accent-color': item.color }}>
              <div className="reward-icon-container">
                <item.icon className="reward-icon" />
              </div>
              <div className="reward-info">
                <h3 className="reward-name">{item.title}</h3>
                <p className="reward-description">{item.description}</p>
                <p className="reward-count">{item.count} completed</p>
              </div>
              <div className="reward-points">
                <span className="points-value">{item.points}</span>
                <span className="points-label">pts each</span>
              </div>
              <div className="reward-earned">
                <span className="earned-value">{item.earned}</span>
                <span className="earned-label">earned</span>
              </div>
            </div>
          ))}
        </div>

        <div className="total-points-section">
          <div className="total-points-card">
            <span className="total-label">Total Points Earned</span>
            <span className="total-value">{totalPoints.toLocaleString()}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DrRewards;
