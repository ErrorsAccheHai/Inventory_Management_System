# SCIS Inventory Management System

A full-stack web application for managing inventory assets, room-based access, requests, issue reporting, and monthly stock review for the School of Computer and Information Sciences.

> This README is the single source of project documentation. All other Markdown files have been removed and replaced by this consolidated file.

## Project Summary

- Backend: **Node.js + Express.js**
- Database: **MongoDB** via **Mongoose**
- Frontend: **React** using **React Router** and **React Scripts**
- Authentication: **JWT** + **bcryptjs**
- File upload: **multer** for CSV imports
- Email support: **nodemailer** (optional, requires SMTP env vars)

## Key Features

### Admin capabilities
- Add, update, and remove inventory items
- Manage products, categories, brands, and rooms
- Approve, reject, and route item requests
- View issue reports and update status
- Track asset movement history and audits
- Review monthly stock for assigned rooms

### User capabilities
- Login with assigned room-based access
- View inventory restricted to assigned rooms
- Create item requests and report issues
- Track status of own requests and issues
- Search available inventory within accessible rooms

### System behavior
- Role-based access control: `admin`, `dept_admin`, `user`
- JWT token authentication with 24-hour expiration
- Soft delete and status-based active/inactive records
- CSV import support for bulk inventory uploads
- Separate admin and user workflows

## Repository Structure

```
backend/
  package.json
  server.js
  db.js
  routes/
  controllers/
  middleware/
  models/
  utils/
frontend/
  package.json
  public/
  src/
    App.jsx
    index.jsx
    components/
    context/
    pages/
    styles/
    utils/
```

## Setup Instructions

### Prerequisites
- Node.js v14 or newer
- npm
- MongoDB running locally or accessible via connection URI

### Backend Setup

1. Open a terminal and go to the backend folder:
   ```powershell
   cd backend
   ```
2. Install dependencies:
   ```powershell
   npm install
   ```
3. Create a `.env` file in `backend/` with at least:
   ```env
   MONGODB_URI=mongodb://localhost:27017/inventorydb
   PORT=3001
   JWT_SECRET=your_strong_secret_here
   SMTP_HOST=your_smtp_host       # optional
   SMTP_PORT=587                  # optional
   SMTP_USER=your_smtp_user       # optional
   SMTP_PASS=your_smtp_password   # optional
   SMTP_FROM=sender@example.com   # optional
   ```
4. Start the API server:
   ```powershell
   npm start
   ```
   - Runs on `http://localhost:3001` by default
   - Health check endpoint: `http://localhost:3001/api/health`

### Frontend Setup

1. Open a new terminal and go to the frontend folder:
   ```powershell
   cd frontend
   ```
2. Install dependencies:
   ```powershell
   npm install
   ```
3. Start the frontend app:
   ```powershell
   npm start
   ```
   - Opens at `http://localhost:3000`

## Environment Variables

Backend uses:
- `MONGODB_URI` — MongoDB connection string
- `PORT` — Backend server port (default `3001`)
- `JWT_SECRET` — Secret for signing JWT tokens
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` — Optional SMTP mail settings

## Backend Scripts

From `backend/package.json`:

- `npm start` — run the API server
- `npm run dev` — run the API server with `nodemon`
- `npm run create-rooms` / `npm run setup-rooms` — create or seed room data
- `npm run setup-auth` — setup initial authentication records
- `npm run migrate-passwords` — migrate passwords if needed
- `npm run set-admin-passwords` — reset admin passwords
- `npm run set-admins` — seed admin users
- `npm run fix-roles` — fix role assignments by room
- `npm run seed-department-admins` — seed department admin accounts

## Authentication and Authorization

### Login Endpoint
- `POST /api/auth/login`
- Request body:
  ```json
  {
    "username": "admin",
    "password": "admin@2026"
  }
  ```
- Response includes a JWT token and user data

### Token Verification
- `POST /api/auth/verify`
- Requires header `Authorization: Bearer <token>`

### Protected Middleware
- `authenticateToken` — verifies JWT and attaches user data
- `requireAdmin` — allows only admin users
- `requireUser` — allows user and admin access
- `requireAuth` — allows any authenticated request

## Sample Accounts

These accounts are referenced by the frontend and backend logic. If not seeded, create equivalent records in MongoDB.

- Admin user: `admin` / `admin@2026`
- Department admins: `hardware_admin`, `software_admin`, `electronics_admin`
- Example user: `apcs@uohyd.ac.in` / `scis@2022`

## Database

The backend uses MongoDB collections for:
- `admins`
- `products`
- `categories`
- `brands`
- `rooms`
- `issue_reports`
- `item_requests`
- `monthly_stock_reviews`
- `notifications`
- `asset_logs`

### Connection
- MongoDB connection is established in `backend/db.js`
- Default URI: `mongodb://localhost:27017/inventorydb`

## Important Notes

- The backend no longer uses MySQL; MongoDB is the active database.
- Legacy MySQL code remains commented out in `backend/db.js` and `backend/server.js`.
- Remove or update any hard-coded secrets before production use.
- `.env` must not be committed to source control.

## Main Project Flow

1. Frontend authenticates users via `/api/auth/login`
2. JWT token is stored in the browser and sent on API requests
3. Backend validates roles and room access
4. Admins manage inventory, categories, brands, rooms, requests, and reports
5. Users view assigned-room inventory, submit requests, and report issues
6. History, logs, and notifications are stored in MongoDB

## Where to Start

- For backend behavior, inspect:
  - `backend/server.js`
  - `backend/routes/auth.js`
  - `backend/middleware/auth.js`
  - `backend/models/index.js`
  - `backend/db.js`

- For frontend behavior, inspect:
  - `frontend/src/App.jsx`
  - `frontend/src/index.jsx`
  - `frontend/src/components/admin/`
  - `frontend/src/pages/`
  - `frontend/src/context/`
  - `frontend/src/utils/`

## Maintenance

- Keep `backend/package.json` and `frontend/package.json` dependencies updated
- Ensure MongoDB service is running before starting the backend
- Use `npm run dev` in backend during development for live reload
- Use `npm start` in frontend to run the React application locally

## Summary

This repository contains a production-ready inventory management application with a React frontend and Express/MongoDB backend. This single README now contains all project-specific documentation and eliminates extra Markdown files.
