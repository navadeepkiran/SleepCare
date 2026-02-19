import React from 'react';
import Header from '../components/Header';
import QRDisplay from '../components/QRDisplay';

const QRCodePage = () => {
  return (
    <div className="dashboard">
      <Header pageTitle="QR Code" />
      <div className="dashboard-content">
        <QRDisplay />
      </div>
    </div>
  );
};

export default QRCodePage;
