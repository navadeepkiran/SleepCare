# SleepAI Dashboard

A modern, responsive dashboard built with React.js and Vite for managing sleep-related medical data. This application provides a professional interface for healthcare providers to monitor patient statistics, QR code scans, and rewards.

## Tech Stack

- **Frontend**: React.js, Vite, Chart.js, React Icons, CSS
- **Backend**: Express.js, Node.js
- **Database**: PostgreSQL, Prisma ORM
- **Authentication**: JWT, Supabase (optional integration)

## Prerequisites

Before getting started, ensure you have the following installed on your system:

- **Node.js** (v18 or higher)
- **PostgreSQL** (Active local or remote instance)
- **npm** or **yarn** package manager

## Installation

1. **Clone the repository:**
   ```bash
   git clone <repository-url>
   cd DASS-SleepAlfa
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Generate Prisma Client:**
   ```bash
   npx prisma generate
   ```

## Configuration

The repository includes a pre-configured `.env` file with all necessary credentials and settings. No additional configuration is required to start the application.



## Running the Application

This application requires both the backend server and frontend client to be running simultaneously.

### 1. Start the Backend Server
This service handles API requests and database interactions.
```bash
node server.js
```
The server will start on port `3001` (or your configured PORT).

### 2. Start the Frontend Client
Open a new terminal window and start the React development server.
```bash
npm run dev
```
The application will be accessible at `http://localhost:5173`.

## Project Structure

```
src/
├── components/        # Reusable UI components
│   ├── Chart.jsx      # Data visualization components
│   ├── Dashboard.jsx  # Primary dashboard layout
│   ├── Header.jsx     # Navigation and branding
│   ├── Sidebar.jsx    # Side navigation menu
│   └── StatsCard.jsx  # Metric display cards
├── App.jsx            # Application root
├── main.jsx           # Entry point
└── ...
server.js              # Express backend entry point
prisma/                # Database schema and seeds
```

