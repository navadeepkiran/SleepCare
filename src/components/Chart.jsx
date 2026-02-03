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
  const [timeRange, setTimeRange] = useState('Month');

  // Simulated data modification based on time range
  const getProcessedData = () => {
    // Indices: 0:Jan, 1:Feb, 2:Mar, 3:Apr1, 4:Apr8, 5:Apr15, 6:Apr22, 7:May, 8:Jun

    if (timeRange === 'Week') {
      // "Assume we are in week apr 15-22"
      // Show Apr 15 and Apr 22 points? Or interpolations? 
      // User likely wants to see the trend for that week.
      return {
        labels: ['Apr 15', 'Apr 22'],
        values: [data.values[5], data.values[6]]
      };
    } else if (timeRange === 'Month') {
      // "Show whole month of apr" -> The weekly points for April
      return {
        labels: ['Apr 1', 'Apr 8', 'Apr 15', 'Apr 22'],
        values: data.values.slice(3, 7) // Indices 3,4,5,6
      };
    } else { // Year
      // "Jan to Apr... don't consider 4 plot points... remove may jun"
      // Show Jan, Feb, Mar, Apr (Single point)
      // We take the latest April point (index 6) as the representative for April.
      return {
        labels: ['Jan', 'Feb', 'Mar', 'Apr'],
        values: [data.values[0], data.values[1], data.values[2], data.values[6]]
      };
    }
  };

  const currentData = getProcessedData();

  const chartData = {
    labels: currentData.labels,
    datasets: [
      {
        fill: true,
        data: currentData.values,
        borderColor: color,
        backgroundColor: (context) => {
          const ctx = context.chart.ctx;
          const gradient = ctx.createLinearGradient(0, 0, 0, 200);
          gradient.addColorStop(0, gradientColor);
          gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
          return gradient;
        },
        tension: 0.4,
        pointBackgroundColor: color,
        pointBorderColor: '#fff',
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
        backgroundColor: '#1e293b',
        titleColor: '#fff',
        bodyColor: '#fff',
        padding: 12,
        borderRadius: 8,
        displayColors: false,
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
          color: '#94a3b8',
          font: {
            size: 11,
          },
        },
      },
      y: {
        grid: {
          color: '#f1f5f9',
        },
        ticks: {
          color: '#94a3b8',
          font: {
            size: 11,
          },
        },
      },
    },
  };

  return (
    <div className="chart-container">
      <div className="chart-header">
        <h3 className="chart-title">{title}</h3>
        <div className="time-range-buttons">
          {['Week', 'Month', 'Year'].map((range) => (
            <button
              key={range}
              className={`time-btn ${timeRange === range ? 'active' : ''}`}
              onClick={() => setTimeRange(range)}
            >
              {range}
            </button>
          ))}
        </div>
      </div>
      <div className="chart-wrapper">
        <Line data={chartData} options={options} />
      </div>
    </div>
  );
};

export default ChartComponent;
