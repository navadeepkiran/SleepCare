import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { MdMail, MdNotifications } from 'react-icons/md';
import { getUser } from '../utils/roleAuth';
import './Header.css';

const Header = () => {
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [hasUnread, setHasUnread] = useState(false);
  const user = getUser();
  const doctorId = localStorage.getItem('userId');
  const location = useLocation();
  const isDashboard = location.pathname === '/doctor/dashboard';
  
  const displayName = user?.firstName && user?.lastName
    ? `Dr. ${user.firstName} ${user.lastName}`
    : 'Doctor';

  // Load notifications from localStorage on mount
  useEffect(() => {
    const stored = localStorage.getItem(`notifications_${doctorId}`);
    if (stored) {
      const parsed = JSON.parse(stored);
      setNotifications(parsed);
      setHasUnread(parsed.some(n => !n.read));
    }
  }, [doctorId]);

  // Fetch responses and create notifications
  const fetchAndCreateNotifications = async () => {
    if (!doctorId) return;

    try {
      const response = await fetch(`/api/doctors/${doctorId}/responses`);
      if (response.ok) {
        const result = await response.json();
        const responses = result.responses || [];
        
        // Get existing notification IDs to avoid duplicates
        const stored = localStorage.getItem(`notifications_${doctorId}`);
        const existingNotifs = stored ? JSON.parse(stored) : [];
        const existingResponseIds = new Set(existingNotifs.flatMap(n => n.responseIds || []));
        
        // Group new responses by date
        const newResponses = responses.filter(r => !existingResponseIds.has(r.id));
        
        if (newResponses.length === 0) return;
        
        // Group by date
        const groupedByDate = {};
        newResponses.forEach(r => {
          const dateKey = new Date(r.date).toDateString();
          if (!groupedByDate[dateKey]) {
            groupedByDate[dateKey] = [];
          }
          groupedByDate[dateKey].push(r);
        });
        
        // Create notifications for each date group
        const newNotifications = Object.entries(groupedByDate).map(([dateKey, responses]) => {
          const date = new Date(dateKey);
          const today = new Date().toDateString();
          const isToday = dateKey === today;
          
          let message;
          if (responses.length === 1) {
            const patientName = responses[0].patientName || 'Someone';
            message = isToday 
              ? `${patientName} filled your form today`
              : `${patientName} filled your form on ${date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
          } else {
            message = isToday
              ? `${responses.length} people filled your form today`
              : `${responses.length} people filled your form on ${date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
          }
          
          return {
            id: Date.now() + Math.random(),
            message,
            date: date.toISOString(),
            read: false,
            responseIds: responses.map(r => r.id)
          };
        });
        
        // Combine with existing, keep only latest 5
        const combined = [...newNotifications, ...existingNotifs].slice(0, 5);
        
        // Save to localStorage
        localStorage.setItem(`notifications_${doctorId}`, JSON.stringify(combined));
        setNotifications(combined);
        setHasUnread(combined.some(n => !n.read));
      }
    } catch (error) {
      console.error('Error fetching notifications:', error);
    }
  };

  // Poll for new responses every 10 seconds
  useEffect(() => {
    if (doctorId) {
      fetchAndCreateNotifications();
      const interval = setInterval(fetchAndCreateNotifications, 10000);
      return () => clearInterval(interval);
    }
  }, [doctorId]);

  const handleMailClick = () => {
    window.open('https://sleepalfa.com/contact-us', '_blank');
  };

  const toggleNotifications = () => {
    if (showNotifications) {
      // Closing - mark all as read
      const updatedNotifs = notifications.map(n => ({ ...n, read: true }));
      localStorage.setItem(`notifications_${doctorId}`, JSON.stringify(updatedNotifs));
      setNotifications(updatedNotifs);
      setHasUnread(false);
    }
    setShowNotifications(!showNotifications);
  };

  const formatNotificationDate = (dateStr) => {
    const date = new Date(dateStr);
    const today = new Date().toDateString();
    const notifDate = date.toDateString();
    
    if (notifDate === today) {
      return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
    } else {
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });
    }
  };

  return (
    <header className="header">
      {isDashboard
        ? <h1 className="header-title">Hey, {displayName}</h1>
        : <div style={{ width: 1 }} />
      }
      <div className="header-actions">
        <button className="icon-btn" onClick={handleMailClick}>
          <MdMail />
        </button>
        <div style={{ position: 'relative' }}>
          <button className="icon-btn" onClick={toggleNotifications} style={{ position: 'relative' }}>
            <MdNotifications />
            {hasUnread && (
              <span style={{
                position: 'absolute',
                top: '6px',
                right: '6px',
                width: '8px',
                height: '8px',
                background: '#ef4444',
                borderRadius: '50%',
                border: '2px solid white'
              }} />
            )}
          </button>

          {showNotifications && (
            <div className="notification-popup">
              {notifications.length === 0 ? (
                <div className="notification-item">
                  <p className="notification-text" style={{ textAlign: 'center', color: '#94a3b8' }}>
                    No notifications yet
                  </p>
                </div>
              ) : (
                notifications.map((notif) => (
                  <div key={notif.id} className="notification-item" style={{ marginBottom: notifications.indexOf(notif) < notifications.length - 1 ? '12px' : '0' }}>
                    <p className="notification-text">
                      {notif.message}
                    </p>
                    <span className="notification-time">{formatNotificationDate(notif.date)}</span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;
