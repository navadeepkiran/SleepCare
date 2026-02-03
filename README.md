# SleepAI Dashboard

A modern, responsive dashboard built with React.js and Vite for managing sleep-related medical data.

![Dashboard Preview](./preview.png)

## Features

- 📊 **Interactive Charts** - View rewards and QR scans over time with beautiful line charts
- 📱 **Responsive Design** - Works on desktop and tablet devices
- 🎨 **Modern UI** - Clean, professional interface with smooth animations
- 🌓 **Dark Mode Toggle** - Switch between light and dark themes
- 📈 **Stats Cards** - At-a-glance metrics for daily and total statistics

## Tech Stack

- **React.js** - Frontend framework
- **Vite** - Build tool for fast development
- **Chart.js** - Beautiful, responsive charts
- **React Icons** - Icon library
- **CSS** - Custom styling

## Getting Started

### Prerequisites

- Node.js (v18 or higher)
- npm or yarn

### Installation

1. Install dependencies:
   ```bash
   npm install
   ```

2. Start the development server:
   ```bash
   npm run dev
   ```

3. Open your browser and navigate to `http://localhost:5173`

## Project Structure

```
src/
├── components/
│   ├── Chart.jsx          # Line chart component
│   ├── Chart.css
│   ├── Dashboard.jsx      # Main dashboard view
│   ├── Dashboard.css
│   ├── Header.jsx         # Top header with search
│   ├── Header.css
│   ├── Sidebar.jsx        # Navigation sidebar
│   ├── Sidebar.css
│   ├── StatsCard.jsx      # Statistics card component
│   └── StatsCard.css
├── App.jsx                # Main app component
├── App.css
├── index.css              # Global styles
└── main.jsx               # Entry point
```

## Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build

## License

MIT
