import "./env.js"; // ← MUST be first: loads .env before any other module
import express from "express";
import cors from "cors";
import jwt from "jsonwebtoken";
import authRoutes from "./routes/authRoutes.js";
import patientRoutes from "./routes/patientRoutes.js";
import doctorRoutes from "./routes/doctorRoutes.js";
import appointmentRoutes from "./routes/appointmentRoutes.js";
import patientAppointmentRoutes from "./routes/patientAppointmentRoutes.js";
import chatRoutes from "./routes/chatRoutes.js";
import medicalRecordRoutes from "./routes/medicalRecordRoutes.js";
import "./utils/reminderCron.js";
import reminderRoutes from "./routes/reminderRoutes.js";
import consultationNoteRoutes from "./routes/consultationNoteRoutes.js";
import auditRoutes from "./routes/auditRoutes.js";
import organizationRoutes from "./routes/organizationRoutes.js";
import opdRoutes from "./routes/opdRoutes.js";
import { createRateLimiter } from "./middleware/rateLimiter.js";

const app = express();
app.set("etag", false); // Disables 304 ETag caching so APIs always return fresh 200 OK
const JWT_SECRET = process.env.JWT_SECRET;

// ── HIPAA / OWASP SECURITY HEADERS ──
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("X-XSS-Protection", "1; mode=block");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(self), geolocation=()"
  );
  next();
});

const allowedOrigins = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no Origin header (e.g., server-to-server, Postman, curl) or whitelisted frontends
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Not allowed by CORS"));
    },
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With", "X-CSRF-Protection"],
    credentials: true,
  })
);
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

// ── CSRF / ORIGIN GUARD FOR STATE-CHANGING BROWSER REQUESTS ──
app.use("/api", (req, res, next) => {
  if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
    const origin = req.headers.origin;
    if (origin && !allowedOrigins.includes(origin)) {
      return res.status(403).json({ error: "Forbidden: Untrusted CSRF origin" });
    }
    // For browser requests (Origin present), require custom anti-CSRF header that cross-site HTML forms cannot send
    if (origin && req.headers["x-requested-with"] !== "XMLHttpRequest" && !req.headers["x-csrf-protection"]) {
      return res.status(403).json({ error: "Forbidden: Missing CSRF protection header" });
    }
  }
  next();
});

// ── JWT DECODE MIDDLEWARE ──
// Decodes the JWT token (if present) and populates req.user, req.headers.role,
// and req.headers.userid so all existing controllers continue to work unchanged.
app.use((req, res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.split(" ")[1];
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      req.user = decoded;
      // Keep legacy header fields populated for backward compatibility
      req.headers.role = decoded.role;
      req.headers.userid = String(decoded.id);
      if (decoded.name) req.headers.username = decoded.name;
    } catch {
      // Invalid token — req.user stays undefined; protected routes will reject via checkRole
    }
  }
  next();
});

// ── GLOBAL BACKEND REQUEST LOGGER ──
app.use((req, res, next) => {
  const start = Date.now();
  const time = new Date().toLocaleTimeString();
  const role = req.headers.role || "anonymous";
  const userId = req.headers.userid || "none";

  console.log(`\n📥 [SERVER REQUEST] [${time}] ${req.method} ${req.originalUrl} | Role: ${role} | UserId: ${userId}`);

  res.on("finish", () => {
    const elapsed = Date.now() - start;
    const status = res.statusCode;
    const icon = status >= 400 ? "❌" : "✅";
    console.log(`${icon} [SERVER RESPONSE] [${time}] ${req.method} ${req.originalUrl} -> Status: ${status} (${elapsed}ms)`);
  });

  next();
});

const apiRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 1000,
  message: "Too many API requests from this IP. Please try again later.",
});
app.use("/api", apiRateLimiter);

app.use("/api/auth", authRoutes);
app.use("/api/patients", patientRoutes);
app.use("/api/doctors", doctorRoutes);
app.use("/api/appointments", appointmentRoutes);
app.use("/api/patient-appointments", patientAppointmentRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/medical-records", medicalRecordRoutes);
app.use("/api/reminders", reminderRoutes);
app.use("/api/consultation-notes", consultationNoteRoutes);
app.use("/api/audit", auditRoutes);
app.use("/api/organizations", organizationRoutes);
app.use("/api/opd", opdRoutes);

// ── GLOBAL BACKEND ERROR HANDLER ──
app.use((err, req, res, next) => {
  const time = new Date().toLocaleTimeString();
  console.error(`\n💥 [SERVER UNCAUGHT ERROR] [${time}] ${req.method} ${req.originalUrl}:`, err);
  if (!res.headersSent) {
    const statusCode = err.status || 500;
    const safeMessage = statusCode < 500 ? (err.message || "Bad Request") : "Internal Server Error";
    res.status(statusCode).json({ error: safeMessage });
  }
});

console.log("Starting CareScribe server...");

app.listen(3360, () => {
  console.log("🚀 Server is running on: http://localhost:3360");
});