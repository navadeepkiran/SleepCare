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
      title: 'Booking Completions',
      points: 10,
      icon: MdDescription,
      description: 'Earn 10 Alfa points for each successful booking session completed via your QR code',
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
          <p className="rewards-subtitle">Earn Alfa points for each successful patient booking through your QR code</p>
        </div>

        {loading ? (
          <div className="rewards-loading">
            <div className="rewards-loading-dot" />
            <p>Loading rewards…</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
            {/* ── LEFT SECTION: REWARDS ── */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <h3 style={{ fontSize: '11px', fontWeight: 700, color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '0' }}>Rewards</h3>
              
              {/* Points Overview Card */}
              <div style={{ background: 'rgba(0,200,220,0.08)', border: '1px solid rgba(0,200,220,0.25)', borderRadius: '12px', padding: '16px', textAlign: 'center' }}>
                <MdStar size={32} style={{ color: 'rgba(0, 230, 255, 0.9)', marginBottom: '8px', margin: '0 auto 8px' }} />
                <div style={{ fontSize: '28px', fontWeight: 700, color: 'rgba(0, 230, 255, 0.9)', marginBottom: '4px' }}>{totalPoints.toLocaleString()}</div>
                <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Points Earned</div>
              </div>

              {/* Booking Activity Card */}
              <div style={{ background: 'rgba(0,200,220,0.05)', border: '1px solid rgba(0,200,220,0.2)', borderRadius: '12px', padding: '14px', flex: 1 }}>
                <div style={{ fontSize: '10px', fontWeight: 700, color: 'rgba(255,255,255,0.6)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '10px' }}>Booking Activity</div>
                {earnedPoints.map((item) => (
                  <div key={item.id}>
                    <div style={{ fontSize: '12px', fontWeight: 600, color: 'rgba(0,230,255,0.95)', marginBottom: '4px' }}>{item.title}</div>
                    <p style={{ fontSize: '11px', color: 'rgba(255,255,255,0.5)', lineHeight: '1.4', marginBottom: '6px' }}>
                      {item.description}
                    </p>
                    <div style={{ fontSize: '11px', color: 'rgba(0,230,255,0.8)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <span style={{ fontSize: '12px' }}>✓</span>
                      {item.count} completed
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* ── RIGHT SECTION: SUBSCRIPTION REVENUE ── */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <h3 style={{ fontSize: '11px', fontWeight: 700, color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '0' }}>Subscription Revenue</h3>
              
              {/* Subscription Tiers Table */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
                {(subRevenue.breakdown.length > 0 ? subRevenue.breakdown : [
                  { tier: 'Essential', count: 0, rupeesEach: 625,  totalRupees: 0 },
                  { tier: 'Pro',       count: 0, rupeesEach: 1250, totalRupees: 0 },
                  { tier: 'Supreme',   count: 0, rupeesEach: 2500, totalRupees: 0 },
                ]).map(({ tier, count, rupeesEach, totalRupees }) => {
                  const col = TIER_COLORS[tier] || TIER_COLORS.Essential;
                  return (
                    <div key={tier} style={{ background: col.bg, border: `1px solid ${col.border}`, borderRadius: '10px', padding: '10px 12px', display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr 1.2fr', gap: '8px', alignItems: 'center' }}>
                      <div>
                        <div style={{ fontSize: '10px', fontWeight: 700, color: col.text, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{tier}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: '9px', color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase', fontSize: '8px' }}>Price</div>
                        <div style={{ fontSize: '11px', fontWeight: 600, color: col.text }}>₹{rupeesEach.toLocaleString()} each</div>
                      </div>
                      <div>
                        <div style={{ fontSize: '8px', color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase' }}>Subscription Count</div>
                        <div style={{ fontSize: '11px', fontWeight: 600, color: col.text }}>{count}</div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '8px', color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase' }}>Tier Total</div>
                        <div style={{ fontSize: '11px', fontWeight: 600, color: col.text }}>₹{totalRupees.toLocaleString()}</div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Total Revenue Card */}
              <div style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.25)', borderRadius: '12px', padding: '16px', textAlign: 'center' }}>
                <MdMonetizationOn size={32} style={{ color: '#fbbf24', marginBottom: '8px', margin: '0 auto 8px' }} />
                <div style={{ fontSize: '20px', fontWeight: 700, color: '#fbbf24', marginBottom: '4px' }}>₹{subRevenue.totalRupees.toLocaleString()}</div>
                <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Total Revenue Earned</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default DrRewards;
