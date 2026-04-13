import React, { useEffect, useState } from 'react';
import { MdDescription, MdStar, MdTrendingUp, MdMonetizationOn } from 'react-icons/md';
import { authFetch } from '../utils/auth';
import './DrRewards.css';

const TIER_COLORS = {
  Essential: { bg: 'rgba(0,200,220,0.10)', text: 'rgba(0,230,255,0.9)', border: 'rgba(0,200,220,0.25)' },
  Pro:       { bg: 'rgba(99,102,241,0.12)', text: '#a5b4fc',             border: 'rgba(99,102,241,0.3)'  },
  Supreme:   { bg: 'rgba(245,158,11,0.12)', text: '#fbbf24',             border: 'rgba(245,158,11,0.3)'  },
};

const DrRewards = () => {
  const [formCount, setFormCount] = useState(0);
  const [totalPoints, setTotalPoints] = useState(0);
  const [subRevenue, setSubRevenue] = useState({ breakdown: [], totalRupees: 0 });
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

      const [chartRes, subRes] = await Promise.all([
        authFetch(`/api/doctors/${userId}/chart-data`),
        authFetch(`/api/doctors/${userId}/subscription-revenue`),
      ]);
      const chartData = await chartRes.json();
      const subData = await subRes.json();

      if (chartData && chartData.scansData) {
        const totalSubmissions = chartData.scansData.values.reduce((sum, count) => sum + count, 0);
        setFormCount(totalSubmissions);
        setTotalPoints(totalSubmissions * 10);
      }

      if (subData && subData.success) {
        // Convert breakdown to rupees (Essential=625, Pro=1250, Supreme=2500)
        const RUPEES = { Essential: 625, Pro: 1250, Supreme: 2500 };
        const breakdown = (subData.breakdown || []).map(b => ({
          ...b,
          rupeesEach: RUPEES[b.tier] ?? 0,
          totalRupees: b.count * (RUPEES[b.tier] ?? 0),
        }));
        const totalRupees = breakdown.reduce((s, b) => s + b.totalRupees, 0);
        setSubRevenue({ breakdown, totalRupees });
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

            {/* ── Subscription Revenue ── */}
            <div style={{ marginTop: '28px', marginBottom: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
                <MdMonetizationOn size={20} style={{ color: '#fbbf24' }} />
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 600, color: 'rgba(255,255,255,0.85)' }}>Subscription Revenue</h3>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px' }}>
                {(subRevenue.breakdown.length > 0 ? subRevenue.breakdown : [
                  { tier: 'Essential', count: 0, rupeesEach: 625,  totalRupees: 0 },
                  { tier: 'Pro',       count: 0, rupeesEach: 1250, totalRupees: 0 },
                  { tier: 'Supreme',   count: 0, rupeesEach: 2500, totalRupees: 0 },
                ]).map(({ tier, count, rupeesEach, totalRupees }) => {
                  const col = TIER_COLORS[tier] || TIER_COLORS.Essential;
                  return (
                    <div key={tier} style={{ background: col.bg, border: `1px solid ${col.border}`, borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <span style={{ fontSize: '12px', fontWeight: 700, color: col.text, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{tier}</span>
                      <span style={{ fontSize: '22px', fontWeight: 700, color: col.text }}>{count}</span>
                      <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.4)' }}>₹{rupeesEach.toLocaleString()} each</span>
                      <span style={{ fontSize: '13px', fontWeight: 600, color: 'rgba(255,255,255,0.7)', marginTop: '4px' }}>₹{totalRupees.toLocaleString()}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* ── Two totals side by side ── */}
            <div className="total-points-section" style={{ gap: '16px' }}>
              <div className="total-points-card">
                <MdStar size={28} style={{ color: 'rgba(255,255,255,0.7)', marginBottom: '8px' }} />
                <span className="total-label">Total Points Earned</span>
                <span className="total-value">{totalPoints.toLocaleString()}</span>
              </div>
              <div className="total-points-card" style={{ background: 'rgba(245,158,11,0.08)', borderColor: 'rgba(245,158,11,0.25)' }}>
                <MdMonetizationOn size={28} style={{ color: '#fbbf24', marginBottom: '8px' }} />
                <span className="total-label">Total Revenue Earned</span>
                <span className="total-value" style={{ color: '#fbbf24' }}>₹{subRevenue.totalRupees.toLocaleString()}</span>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default DrRewards;
