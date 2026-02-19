import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  MdDashboard,
  MdQrCode2,
  MdStar,
  MdPerson,
  MdSettings,
  MdLogout,
  MdLightMode,
  MdDarkMode
} from 'react-icons/md';
import { logout, getUser } from '../utils/roleAuth';
import './Sidebar.css';

const Sidebar = ({ activeItem, setActiveItem, darkMode, setDarkMode }) => {
  const navigate = useNavigate();
  const user = getUser();
  
  const [doctorInfo, setDoctorInfo] = useState({
    firstName: '',
    lastName: '',
    loading: true
  });

  const doctorId = localStorage.getItem('userId');

  useEffect(() => {
    const fetchDoctorInfo = async () => {
      if (!doctorId) return;

      try {
        const response = await fetch(`/api/doctors/${doctorId}`);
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

  const getInitial = () => {
    return doctorInfo.firstName ? doctorInfo.firstName.charAt(0).toUpperCase() : 'D';
  };

  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: MdDashboard, path: '/doctor/dashboard' },
    { id: 'qrcode', label: 'QR Code', icon: MdQrCode2, path: '/doctor/qrcode' },
    { id: 'rewards', label: 'Rewards', icon: MdStar, path: '/doctor/rewards' },
    { id: 'response_list', label: 'Response List', icon: MdDashboard, path: '/doctor/responses' },
  ];

  const handleNavigation = (item) => {
    setActiveItem(item.id);
    navigate(item.path);
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="sidebar">
      <div className="profile-section">
        <div className="avatar-sidebar">
          {getInitial()}
        </div>
      </div>

      <nav className="nav-menu">
        {menuItems.map((item) => (
          <button
            key={item.id}
            className={`nav-item ${activeItem === item.id ? 'active' : ''}`}
            onClick={() => handleNavigation(item)}
          >
            <item.icon className="nav-icon" />
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <button className="nav-item" onClick={handleLogout}>
          <MdLogout className="nav-icon" />
          <span>Logout</span>
        </button>

        <div className="theme-toggle">
          <MdLightMode className={`theme-icon ${!darkMode ? 'active' : ''}`} />
          <label className="switch">
            <input
              type="checkbox"
              checked={darkMode}
              onChange={() => setDarkMode(!darkMode)}
            />
            <span className="slider"></span>
          </label>
          <MdDarkMode className={`theme-icon ${darkMode ? 'active' : ''}`} />
        </div>
      </div>
    </div>
  );
};

export default Sidebar;
