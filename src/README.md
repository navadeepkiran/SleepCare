# SleepAI Dashboard

A modern, responsive dashboard built with React.js and Vite for managing sleep-related medical data. This application provides a professional interface for healthcare providers to monitor patient statistics, QR code scans, and rewards.

## Tech Stack

- **Frontend**: React.js, Vite, Chart.js, React Icons, CSS
- **Backend**: Express.js, Node.js
- **Database**: PostgreSQL, Prisma ORM
- **Authentication**: JWT, Supabase

## Prerequisites

Before getting started, ensure you have the following installed on your system:

- **Node.js** (v18 or higher)
- **PostgreSQL** (Active local or remote instance)
- **npm** package manager

## Installation

1. **Clone the repository:**
   ```bash
   git clone <repository-url>
   cd project-monorepo-team-3/src
   ```

2. **Install all dependencies (frontend + backend):**
   ```bash
   npm run install:all
   ```

3. **Generate Prisma Client:**
   ```bash
   cd backend && npx prisma generate && cd ..
   ```

## Configuration

Place a `.env` file inside the `backend/` directory with all necessary credentials and settings (database URL, JWT secret, Supabase keys, etc.). No additional configuration is required to start the application.

## Running the Application

This application requires both the backend server and frontend client to be running simultaneously. All commands should be run from the `src/` directory.

### 1. Start the Backend Server
This service handles API requests and database interactions.
```bash
npm run dev:backend
```
The server will start on port `3001` (or your configured PORT).

### 2. Start the Frontend Client
Open a new terminal window and start the React development server.
```bash
npm run dev:frontend
```
The application will be accessible at `http://localhost:5173`.

### (Optional) Seed the Database
```bash
npm run seed
```

## Available Scripts (from `src/`)

| Script | Description |
|---|---|
| `npm run install:all` | Install dependencies for both frontend and backend |
| `npm run install:frontend` | Install frontend dependencies only |
| `npm run install:backend` | Install backend dependencies only |
| `npm run dev:frontend` | Start the Vite frontend dev server |
| `npm run dev:backend` | Start the Express backend server |
| `npm run build` | Build the frontend for production |
| `npm run seed` | Seed the database with initial data |

## Project Structure

```
src/
├── package.json           # Root scripts for running frontend & backend
├── frontend/              # React + Vite application
│   ├── src/
│   │   ├── components/    # Reusable UI components
│   │   ├── pages/         # Page-level components
│   │   ├── utils/         # Auth and role helpers
│   │   ├── App.jsx        # Application root
│   │   └── main.jsx       # Entry point
│   └── package.json
└── backend/               # Express.js API server
    ├── server.js          # Entry point
    ├── routes/            # API route handlers
    ├── middleware/        # Auth middleware
    ├── services/          # Business logic (PDF generation, etc.)
    ├── prisma/            # Schema, migrations, and seed
    └── package.json
```

