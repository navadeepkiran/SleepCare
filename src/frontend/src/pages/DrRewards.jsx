import React, { useEffect, useState } from 'react';
import { MdDescription, MdStar, MdTrendingUp } from 'react-icons/md';
import { authFetch } from '../utils/auth';
import './DrRewards.css';

const DrRewards = () => {
  const [formCount, setFormCount] = useState(0);
  const [totalPoints, setTotalPoints] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchRewardsData();
  }, []);

  const fetchRewardsData = async () => {
    try {
      const userId = localStorage.getItem('userId');
      const userType = localStorage.getItem('userType');

      if (!userId || userType !== 'doctor') {
        setLoading(false);
        return;
      }

      // Fetch chart data to get actual form submission count
      const response = await authFetch(`/api/doctors/${userId}/chart-data`);
      const data = await response.json();

      if (data && data.scansData) {
        // Sum all form submissions from all dates
        const totalSubmissions = data.scansData.values.reduce((sum, count) => sum + count, 0);
        setFormCount(totalSubmissions);
        setTotalPoints(totalSubmissions * 10); // 10 points per submission
      }
    } catch (error) {
      console.error('Error fetching rewards data:', error);
    } finally {
      setLoading(false);
    }
  };

  const rewardItems = [
    {
      id: 1,
      title: 'Form Submissions',
      points: 10,
      icon: MdDescription,
      description: 'Earn 10 points for each sleep form submitted by a patient via your QR',
      count: formCount,
    },
  ];

  const earnedPoints = rewardItems.map(item => ({
    ...item,
    earned: item.points * item.count
  }));

  return (
    <div className="dr-rewards">
      <div className="dr-rewards-content">
        <div className="page-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
            <MdStar size={22} style={{ color: 'rgba(0, 230, 255, 0.9)' }} />
            <h2 className="rewards-title">Points & Rewards</h2>
          </div>
          <p className="rewards-subtitle">Earn points by collecting patient sleep assessments</p>
        </div>

        {loading ? (
          <div className="rewards-loading">
            <div className="rewards-loading-dot" />
            <p>Loading rewards…</p>
          </div>
        ) : (
          <>
            <div className="rewards-grid">
              {earnedPoints.map((item) => (
                <div key={item.id} className="reward-card">
                  <div className="reward-icon-container">
                    <item.icon className="reward-icon" />
                  </div>
                  <div className="reward-info">
                    <h3 className="reward-name">{item.title}</h3>
                    <p className="reward-description">{item.description}</p>
                    <p className="reward-count">
                      <MdTrendingUp style={{ verticalAlign: 'middle', marginRight: '4px' }} />
                      {item.count} completed
                    </p>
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
                <MdStar size={28} style={{ color: 'rgba(255,255,255,0.7)', marginBottom: '8px' }} />
                <span className="total-label">Total Points Earned</span>
                <span className="total-value">{totalPoints.toLocaleString()}</span>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default DrRewards;
