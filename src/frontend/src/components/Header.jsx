import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { MdMail, MdNotifications } from 'react-icons/md';
import { getUser } from '../utils/roleAuth';
import { authFetch } from '../utils/auth';
import sleepalfalogo from '../assets/sleepalfalogo.png';
import './Header.css';

const Header = () => {
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [hasUnread, setHasUnread] = useState(false);
  const notifRef = useRef(null);
  const user = getUser();
  const doctorId = localStorage.getItem('userId');
  const location = useLocation();
  const isDashboard = location.pathname === '/doctor/dashboard';
  
  const displayName = user?.firstName && user?.lastName
    ? `Dr. ${user.firstName} ${user.lastName}`
    : 'Doctor';

  // Load notifications from localStorage on mount
  useEffect(() => {
    const formStored = localStorage.getItem(`notifications_${doctorId}`);
    const qrStored = localStorage.getItem(`qr_notifications_${doctorId}`);
    const formNotifs = formStored ? JSON.parse(formStored) : [];
    const qrNotifs = qrStored ? JSON.parse(qrStored) : [];
    const all = [...formNotifs, ...qrNotifs]
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, 8);
    setNotifications(all);
    setHasUnread(all.some(n => !n.read));
  }, [doctorId]);

  // Fetch responses and create notifications
  const fetchAndCreateNotifications = async () => {
    if (!doctorId) return;

    try {
      const response = await authFetch(`/api/doctors/${doctorId}/responses`);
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
            type: 'form',
            message,
            date: date.toISOString(),
            read: false,
            responseIds: responses.map(r => r.id)
          };
        });
        
        // Combine with existing form notifications only
        const existingFormNotifs = existingNotifs.filter(n => n.type === 'form' || !n.type);
        const combined = [...newNotifications, ...existingFormNotifs].slice(0, 5);
        
        // Save form notifications separately
        localStorage.setItem(`notifications_${doctorId}`, JSON.stringify(combined));
        
        // Now merge with QR notifications for display
        mergeAllNotifications(combined);
      }
    } catch (error) {
      console.error('Error fetching notifications:', error);
    }
  };

  // Fetch QR action notifications (approve/reject/revoke)
  const fetchQRNotifications = async () => {
    if (!doctorId) return;

    try {
      const response = await authFetch(`/api/doctors/${doctorId}/admin-notifications`);
      if (response.ok) {
        const result = await response.json();
        const adminNotifs = result.notifications || [];

        const stored = localStorage.getItem(`qr_notifications_${doctorId}`);
        const existingQRNotifs = stored ? JSON.parse(stored) : [];
        const existingIds = new Set(existingQRNotifs.map(n => n.sourceId));

        const newQRNotifs = adminNotifs
          .filter(n => !existingIds.has(n.id))
          .map(n => {
            const actionMap = {
              qr_approve: 'approved',
              qr_reject: 'rejected',
              qr_revoke: 'revoked',
              clinic_revoke: 'revoked'
            };
            const status = actionMap[n.action] || n.action;
            const clinicLabel = n.clinicName ? ` for ${n.clinicName}` : '';
            const reasonLabel = n.reason ? ` — ${n.reason}` : '';

            return {
              id: Date.now() + Math.random(),
              sourceId: n.id,
              type: 'qr',
              status,
              message: `QR request${clinicLabel} was ${status}${reasonLabel}`,
              date: n.timestamp,
              read: false
            };
          });

        if (newQRNotifs.length > 0) {
          const combined = [...newQRNotifs, ...existingQRNotifs].slice(0, 10);
          localStorage.setItem(`qr_notifications_${doctorId}`, JSON.stringify(combined));
        }

        // Merge with form notifications
        const formStored = localStorage.getItem(`notifications_${doctorId}`);
        const formNotifs = formStored ? JSON.parse(formStored) : [];
        const qrStored = localStorage.getItem(`qr_notifications_${doctorId}`);
        const qrNotifs = qrStored ? JSON.parse(qrStored) : [];
        mergeAllNotifications(formNotifs, qrNotifs);
      }
    } catch (error) {
      console.error('Error fetching QR notifications:', error);
    }
  };

  // Merge form + QR notifications and update state
  const mergeAllNotifications = (formNotifs, qrNotifs) => {
    if (!qrNotifs) {
      const qrStored = localStorage.getItem(`qr_notifications_${doctorId}`);
      qrNotifs = qrStored ? JSON.parse(qrStored) : [];
    }
    const all = [...(formNotifs || []), ...qrNotifs]
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, 8);
    setNotifications(all);
    setHasUnread(all.some(n => !n.read));
  };

  // Poll for new responses and QR notifications every 10 seconds
  useEffect(() => {
    if (doctorId) {
      fetchAndCreateNotifications();
      fetchQRNotifications();
      const interval = setInterval(() => {
        fetchAndCreateNotifications();
        fetchQRNotifications();
      }, 10000);
      return () => clearInterval(interval);
    }
  }, [doctorId]);

  // Close notification popup on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (showNotifications && notifRef.current && !notifRef.current.contains(e.target)) {
        toggleNotifications();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showNotifications, notifications]);

  const handleMailClick = () => {
    window.open('https://sleepalfa.com/contact-us', '_blank');
  };

  const toggleNotifications = () => {
    if (showNotifications) {
      // Closing - mark all as read
      const updatedNotifs = notifications.map(n => ({ ...n, read: true }));

      // Save form notifications
      const formNotifs = updatedNotifs.filter(n => n.type === 'form' || !n.type);
      localStorage.setItem(`notifications_${doctorId}`, JSON.stringify(formNotifs));

      // Save QR notifications
      const qrNotifs = updatedNotifs.filter(n => n.type === 'qr');
      localStorage.setItem(`qr_notifications_${doctorId}`, JSON.stringify(qrNotifs));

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
      <div className="header-left">
        <img src={sleepalfalogo} alt="SleepAlfa" className="header-logo" />
        {isDashboard && <h1 className="header-title">Hey, {displayName}</h1>}
      </div>
      <div className="header-actions">
        <button className="icon-btn" onClick={handleMailClick}>
          <MdMail />
        </button>
        <div ref={notifRef} style={{ position: 'relative' }}>
          <button className="icon-btn" onClick={toggleNotifications} style={{ position: 'relative' }}>
            <MdNotifications />
            {hasUnread && (
              <span className="notif-dot" />
            )}
          </button>

          {showNotifications && (
            <div className="notification-popup">
              <div className="notification-header">Notifications</div>
              {notifications.length === 0 ? (
                <div className="notification-item">
                  <p className="notification-text" style={{ textAlign: 'center', color: '#94a3b8' }}>
                    No notifications yet
                  </p>
                </div>
              ) : (
                notifications.map((notif, idx) => (
                  <div key={notif.id} className={`notification-item ${!notif.read ? 'unread' : ''}`} style={{ marginBottom: idx < notifications.length - 1 ? '4px' : '0' }}>
                    <div className="notification-row">
                      <span className={`notif-badge ${notif.type === 'qr' ? `qr-${notif.status}` : 'form'}`}>
                        {notif.type === 'qr' ? 'QR' : '📋'}
                      </span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p className="notification-text">{notif.message}</p>
                        <span className="notification-time">{formatNotificationDate(notif.date)}</span>
                      </div>
                    </div>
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
