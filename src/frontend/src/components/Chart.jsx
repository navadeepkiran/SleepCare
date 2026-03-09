import React, { useState } from 'react';
import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Filler,
  Legend,
} from 'chart.js';
import './Chart.css';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Filler,
  Legend
);

const ChartComponent = ({ title, data, color, gradientColor }) => {
  console.log('Chart component received data:', data);
  
  // Check if data is valid
  if (!data || !data.labels || !data.values || data.labels.length === 0) {
    return (
      <div className="chart-container">
        <div className="chart-header">
          <h3 className="chart-title">{title}</h3>
        </div>
        <div style={{ textAlign: 'center', padding: '2rem', color: '#666' }}>
          No data available
        </div>
      </div>
    );
  }
  // Use the raw data from API
  const chartData = {
    labels: data.labels,
    datasets: [
      {
        fill: true,
        data: data.values,
        borderColor: color,
        backgroundColor: (context) => {
          const ctx = context.chart.ctx;
          const gradient = ctx.createLinearGradient(0, 0, 0, 200);
          gradient.addColorStop(0, gradientColor);
          gradient.addColorStop(1, 'rgba(5, 5, 6, 0.0)');
          return gradient;
        },
        tension: 0.4,
        pointBackgroundColor: color,
        pointBorderColor: '#050506',
        pointBorderWidth: 2,
        pointRadius: 5,
        pointHoverRadius: 7,
      },
    ],
  };
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false,
      },
      tooltip: {
        backgroundColor: '#0a0a0c',
        titleColor: '#EDEDEF',
        bodyColor: '#8A8F98',
        padding: 12,
        borderRadius: 10,
        displayColors: false,
        borderColor: 'rgba(255,255,255,0.08)',
        borderWidth: 1,
        callbacks: {
          label: function (context) {
            return `+${context.parsed.y} pts this week`;
          }
        }
      },
    },
    scales: {
      x: {
        grid: {
          display: false,
        },
        ticks: {
          color: '#8A8F98',
          font: { size: 11, family: 'Inter' },
        },
      },
      y: {
        grid: {
          color: 'rgba(255,255,255,0.04)',
        },
        ticks: {
          color: '#8A8F98',
          font: { size: 11, family: 'Inter' },
        },
      },
    },
  };

  return (
    <div className="chart-container">
      <div className="chart-header">
        <h3 className="chart-title">{title}</h3>
      </div>
      <div className="chart-wrapper">
        <Line data={chartData} options={options} />
      </div>
    </div>
  );
};

export default ChartComponent;
