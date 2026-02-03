import React, { useState } from 'react';
import { MdMail, MdNotifications } from 'react-icons/md';
import './Header.css';

const Header = () => {
  const [showNotifications, setShowNotifications] = useState(false);

  const handleMailClick = () => {
    window.open('https://sleepalfa.com/contact-us', '_blank');
  };

  const toggleNotifications = () => {
    setShowNotifications(!showNotifications);
  };

  const currentDate = new Date().toLocaleString('en-US', {
    weekday: 'short',
    hour: 'numeric',
    minute: 'numeric',
    hour12: true
  });

  return (
    <header className="header">
      <h1 className="header-title">Hey, Dr. Martin Deo</h1>
      <div className="header-actions">
        <button className="icon-btn" onClick={handleMailClick}>
          <MdMail />
        </button>
        <div style={{ position: 'relative' }}>
          <button className="icon-btn" onClick={toggleNotifications}>
            <MdNotifications />
          </button>

          {showNotifications && (
            <div className="notification-popup">
              <div className="notification-item">
                <p className="notification-text">
                  You got <strong>200 reward points</strong> this week, that is <span className="positive">10% more</span> than last week.
                </p>
                <span className="notification-time">{currentDate}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;
