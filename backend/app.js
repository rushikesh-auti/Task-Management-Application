const express = require("express");
const cookieParser = require("cookie-parser");
const todoItemRouter = require("./routes/todoItemsRouter");
const authRouter = require("./routes/authRouter");
const cors = require("cors");

const app = express();

const allowedOrigins = new Set([
  "http://localhost:5173",
  "http://localhost:5174",
  "https://task-management-application-rushi.vercel.app",
  ...(process.env.FRONTEND_ORIGIN || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  ...(process.env.CORS_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
]);

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.use(
  cors({
    origin: (origin, callback) => {
      callback(null, !origin || allowedOrigins.has(origin));
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    credentials: true,
  }),
);

app.use("/api", (req, res, next) => {
  const isReadOnly =
    req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS";
  const origin = req.get("origin");

  if (!isReadOnly && origin && !allowedOrigins.has(origin)) {
    return res.status(403).json({
      success: false,
      message: "Origin is not allowed.",
    });
  }

  next();
});

app.use("/api/auth", authRouter);
app.use("/api/todo", todoItemRouter);

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Task Management API Running",
  });
});

app.use((error, req, res, next) => {
  console.error(error);
  if (res.headersSent) {
    return next(error);
  }

  res.status(500).json({
    success: false,
    message: "Internal server error.",
  });
});

module.exports = app;
