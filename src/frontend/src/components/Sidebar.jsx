import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  MdDashboard,
  MdQrCode2,
  MdStar,
  MdFeed,
  MdLogout,
} from 'react-icons/md';
import { logout } from '../utils/roleAuth';
import './Sidebar.css';

const Sidebar = ({ activeItem, setActiveItem }) => {
  const navigate = useNavigate();

  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: MdDashboard, path: '/doctor/dashboard' },
    { id: 'qrcode', label: 'QR Code', icon: MdQrCode2, path: '/doctor/qrcode' },
    { id: 'rewards', label: 'Rewards', icon: MdStar, path: '/doctor/rewards' },
    { id: 'response_list', label: 'Response List', icon: MdFeed, path: '/doctor/responses' },
  ];

  const handleNavigation = (item) => {
    setActiveItem(item.id);
    navigate(item.path);
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <div className="sidebar">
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
      </div>
    </div>
  );
};

export default Sidebar;
