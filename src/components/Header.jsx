import React, { useState, useEffect } from 'react';
import { MdMail, MdNotifications } from 'react-icons/md';
import './Header.css';

const Header = () => {
  const [showNotifications, setShowNotifications] = useState(false);
  const [doctorInfo, setDoctorInfo] = useState({
    firstName: '',
    lastName: '',
    loading: true
  });

  const doctorId = localStorage.getItem('doctorId');

  useEffect(() => {
    const fetchDoctorInfo = async () => {
      if (!doctorId) return;

      try {
        const response = await fetch(`http://localhost:3001/api/doctors/${doctorId}`);
        if (response.ok) {
          const data = await response.json();
          setDoctorInfo({
            firstName: data.firstName,
            lastName: data.lastName,
            loading: false
          });
        }
      } catch (error) {
        console.error('Error fetching doctor info:', error);
        setDoctorInfo(prev => ({ ...prev, loading: false }));
      }
    };

    fetchDoctorInfo();
  }, [doctorId]);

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

  const getInitial = () => {
    return doctorInfo.firstName ? doctorInfo.firstName.charAt(0).toUpperCase() : 'D';
  };

  const displayName = doctorInfo.loading 
    ? 'Doctor' 
    : `Dr. ${doctorInfo.firstName} ${doctorInfo.lastName}`;

  return (
    <header className="header">
      <h1 className="header-title">Hey, {displayName}</h1>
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
