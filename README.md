# Task Management Web Application

A modern full-stack task management application built using **React.js**, **Node.js**, **Express.js**, and **MongoDB**. The application enables users to create, organize, manage, and track daily tasks through a clean, responsive interface with RESTful API integration and persistent database storage.

---

##  Live Demo

https://task-management-application-rushi.vercel.app/

---

##  Overview

Task Management Web Application is a full-stack productivity application developed using the MERN stack. It allows users to efficiently organize their daily tasks with features such as task creation, editing, completion tracking, and deletion. The application follows a modular architecture, ensuring scalability, maintainability, and a seamless user experience across desktop and mobile devices.

---

##  Features

- Create new tasks
- View all tasks
- Edit existing tasks
- Delete tasks
- Mark tasks as completed or pending
- Real-time task updates
- Dashboard with task statistics
  - Total Tasks
  - Completed Tasks
  - Pending Tasks
- Responsive and mobile-friendly UI
- RESTful API integration
- MongoDB database integration
- Personal user accounts with cookie-based authentication
- Modern UI built with Tailwind CSS
- Persistent data storage

---

##  Technologies Used

### Frontend

- React.js
- JavaScript (ES6+)
- Tailwind CSS
- Vite
- Fetch API

### Backend

- Node.js
- Express.js

### Database

- MongoDB
- Mongoose

### Development Tools

- Git
- GitHub
- VS Code
- MongoDB Atlas
- Render
- Vercel

---

##  Project Structure

```text
Task-Management-App/
│
├── backend/
│   ├── config/
│   │   └── database.js
│   │
│   ├── controllers/
│   │   └── todoItemsController.js
│   │
│   ├── models/
│   │   └── TodoItem.js
│   │
│   ├── routes/
│   │   └── todoItemsRouter.js
│   │
│   ├── app.js
│   ├── server.js
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── services/
│   │   ├── App.jsx
│   │   └── main.jsx
│   │
│   ├── public/
│   ├── package.json
│   └── vite.config.js
│
├── .gitignore
├── README.md
└── package.json
```

---

##  Preview

![Task Management Preview](https://github.com/user-attachments/assets/19a17a75-1113-4911-915a-8b30d1d17d6a)

---

##  Getting Started

### Prerequisites

Before running this project, ensure you have installed:

- Node.js (v18 or above)
- npm
- MongoDB Atlas account

---

##  Installation

### Clone the Repository

```bash
git clone https://github.com/rushikesh-auti/Task-Management-App.git
```

Navigate to the project folder

```bash
cd Task-Management-App
```

---

### Backend Setup

Navigate to backend

```bash
cd backend
```

Install dependencies

```bash
npm install
```

Create a `.env` file

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=replace_with_a_random_secret_at_least_32_characters_long
JWT_EXPIRES_IN=1d
FRONTEND_ORIGIN=http://localhost:5173
```

For production, set `NODE_ENV=production`, use a strong unique `JWT_SECRET`, and
set `FRONTEND_ORIGIN` to the deployed frontend origin. The production auth cookie
uses `Secure` and `SameSite=None` so the Vercel frontend can call the API; keep
the frontend origin restricted to trusted sites. `CORS_ORIGINS` may be used for
additional comma-separated trusted origins. Some browsers block or partition
third-party cookies, which can prevent session restoration when the frontend
and API are on different sites. For reliable persistence, serve the API through
a same-site custom domain or reverse proxy and test `/api/auth/me` in the
browsers you support; application code cannot override browser cookie policy.

Start backend server

```bash
npm start
```

---

### Frontend Setup

Open another terminal

```bash
cd frontend
```

Install dependencies

```bash
npm install
```

Create a `.env` file

```env
VITE_API_URL=http://localhost:5000/api/todo
```

Start frontend

```bash
npm run dev
```

Open your browser

```
http://localhost:5173
```

---

##  API Endpoints

| Method | Endpoint | Description |
|---------|----------|-------------|
| POST | `/api/auth/register` | Register and sign in a user |
| POST | `/api/auth/login` | Sign in |
| POST | `/api/auth/logout` | Sign out |
| GET | `/api/auth/me` | Retrieve the signed-in user |
| GET | `/api/todo` | Retrieve all tasks |
| POST | `/api/todo` | Create a new task |
| PUT | `/api/todo/:id` | Update an existing task |
| PUT | `/api/todo/:id/completed` | Toggle task completion status |
| DELETE | `/api/todo/:id` | Delete a task |

All `/api/todo` endpoints require the authentication cookie and only access
tasks owned by the signed-in user. Existing tasks without an owner are not
visible to user accounts; assign them deliberately through a migration if they
need to be retained.

---

##  Usage

- Add new daily tasks
- Edit task information
- Mark tasks as completed or pending
- Delete completed or unwanted tasks
- Track productivity using dashboard statistics
- Access the application on desktop, tablet, and mobile devices

---

##  Deployment

### Frontend

- Vercel

### Backend

- Render

### Database

- MongoDB Atlas

---

##  Future Enhancements

- Task Categories
- Task Priority Levels
- Search Tasks
- Filter Tasks
- Due Date Sorting
- Drag & Drop Task Management
- Dark Mode
- Email Notifications
- Calendar View
- Progressive Web App (PWA)
- Docker Support
- Unit & Integration Testing
