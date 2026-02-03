import React from 'react';
import { MdQrCode2, MdStar } from 'react-icons/md';
import './StatsCard.css';

const StatsCard = ({ title, value, subtitle, icon, color }) => {
  const getIcon = () => {
    switch (icon) {
      case 'qr-today':
        return (
          <div className="stat-icon qr-orange">
            <MdQrCode2 />
          </div>
        );
      case 'qr-total':
        return (
          <div className="stat-icon qr-blue">
            <MdQrCode2 />
          </div>
        );
      case 'rewards':
        return (
          <div className="stat-icon rewards">
            <MdStar />
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="stats-card">
      {getIcon()}
      <div className="stats-content">
        <p className="stats-title">{title}</p>
        <h2 className="stats-value">{value}</h2>
        <p className="stats-subtitle">{subtitle}</p>
      </div>
    </div>
  );
};

export default StatsCard;
