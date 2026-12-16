# StayEase | Full-Stack Hotel Management & Reservation App

A full-stack hotel reservation and property administration platform built with React (Vite), Node.js, Express, and MongoDB (Mongoose).

## Project Structure

```text
linden-stays/
├── client/                 # React + Vite frontend
│   ├── public/favicon.svg
│   ├── src/
│   │   ├── api/            # Axios client with JWT interceptor
│   │   ├── components/     # Navbar, Footer, Icons, HotelImage, ProtectedRoute
│   │   ├── context/        # AuthContext (persistent JWT session)
│   │   ├── pages/          # Home, HotelDetails, MyBookings, AdminDashboard, Auth, Legal
│   │   ├── styles/         # Modular CSS (tokens, global, components, pages)
│   │   └── utils/          # Date and pricing helpers
└── server/                 # Node + Express + Mongoose backend
    ├── src/
    │   ├── config/         # MongoDB connection
    │   ├── controllers/    # Auth, Hotels, Bookings, Reviews, Admin
    │   ├── middleware/     # JWT protect, requireAdmin, error handlers
    │   ├── models/         # User, Hotel, Booking, Review schemas & indexes
    │   ├── routes/         # REST API endpoints
    │   ├── seed/           # Database seed script
    │   └── utils/          # Conflict-safe booking locks & pricing calculations
```

## Local Setup & Run Commands

### 1. Prerequisites
- Node.js 20+
- MongoDB running locally on `mongodb://127.0.0.1:27017`

### 2. Install Dependencies

```bash
cd server
npm install

cd ../client
npm install
```

### 3. Seed the Database

```bash
cd server
npm run seed
```

Seeded test accounts:
- Customer: `claire.bennett@example.com` / `Guest123!`
- Admin: `admin@stayease.com` / `Admin123!`

### 4. Start Backend and Frontend Servers

Terminal 1 (API server on port 5000):
```bash
cd server
npm run dev
```

Terminal 2 (Vite dev server on port 5173):
```bash
cd client
npm run dev
```

Open `http://localhost:5173` in your browser.

For production hosting and custom domain DNS setup, see [DEPLOYMENT.md](./DEPLOYMENT.md).
