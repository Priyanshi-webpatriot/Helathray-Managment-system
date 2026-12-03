import express from "express";
import prisma from "../prisma/client.js";
import { logAuditEvent } from "../utils/auditLogger.js";
import { checkRole } from "../middleware/roleMiddleware.js";
import { createRateLimiter } from "../middleware/rateLimiter.js";

const router = express.Router();

const auditLogLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 100,
  message: "Too many audit log requests. Please slow down.",
});

// Record client-side HIPAA audit events (print, copy, screen view)
router.post("/log", auditLogLimiter, checkRole(["admin", "doctor", "patient"]), async (req, res) => {
  try {
    const { action, resource = "ConsultationNote", resourceId, patientId, details } = req.body;
    if (typeof action !== "string" || action.trim().length === 0 || action.length > 100) {
      return res.status(400).json({ error: "Action must be a non-empty string (max 100 chars)" });
    }
    if (resource !== undefined && (typeof resource !== "string" || resource.length > 100)) {
      return res.status(400).json({ error: "Resource must be a string (max 100 chars)" });
    }
    if (typeof details === "string" && details.length > 1000) {
      return res.status(400).json({ error: "Details must not exceed 1000 characters" });
    }

    const log = await logAuditEvent(req, {
      action,
      resource,
      resourceId,
      patientId,
      details,
      userId: req.user?.id,
      userRole: req.user?.role,
      userName: req.user?.name,
    });

    return res.status(201).json({ success: true, log });
  } catch (err) {
    console.error("❌ [Audit Route] Log error:", err.message);
    return res.status(500).json({ error: "Failed to record audit log" });
  }
});

// Admin review endpoint to view HIPAA audit trail
router.get("/", checkRole(["admin"]), async (req, res) => {
  try {
    const parsedLimit = parseInt(req.query.limit, 10);
    const limit = Number.isNaN(parsedLimit) ? 100 : Math.min(Math.max(parsedLimit, 1), 500);
    const logs = await prisma.auditLog.findMany({
      take: limit,
      orderBy: { createdAt: "desc" },
    });
    return res.json(logs);
  } catch (err) {
    console.error("❌ [Audit Route] Fetch error:", err.message);
    return res.status(500).json({ error: "Failed to fetch audit logs" });
  }
});

export default router;

