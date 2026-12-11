import prisma from "../prisma/client.js";
import { getDoctorAndMembership } from "./organizationController.js";

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const ALLOWED_DAYS = ["ALL", "MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

const findOverlappingSchedule = async ({
  organizationId,
  doctorId,
  departmentId,
  dayOfWeek,
  startTime,
  endTime,
  excludeId = null,
}) => {
  const dayFilter = dayOfWeek === "ALL" ? ALLOWED_DAYS : [dayOfWeek, "ALL"];
  const scopeWhere = doctorId
    ? { doctorId: Number(doctorId) }
    : { organizationId: Number(organizationId), departmentId: Number(departmentId), doctorId: null };

  const candidates = await prisma.opdSchedule.findMany({
    where: {
      ...scopeWhere,
      isActive: true,
      dayOfWeek: { in: dayFilter },
      ...(excludeId ? { id: { not: Number(excludeId) } } : {}),
    },
    include: {
      doctor: { select: { name: true } },
      department: { select: { name: true } },
    },
  });

  return candidates.find((c) => startTime < c.endTime && endTime > c.startTime) || null;
};

const validateOpdPayload = (body) => {
  const {
    dayOfWeek = "ALL",
    shiftName = "Morning OPD",
    startTime,
    endTime,
    breakStart,
    breakEnd,
    slotDurationMinutes = 30,
    patientCapacity = 20,
  } = body;

  const normalizedDay = String(dayOfWeek).trim().toUpperCase();
  if (!ALLOWED_DAYS.includes(normalizedDay)) {
    return "Invalid dayOfWeek value.";
  }
  const normalizedShiftName = String(shiftName || "").trim();
  if (normalizedShiftName.length < 2) {
    return "Shift name must be at least 2 characters.";
  }
  if (normalizedShiftName.length > 60) {
    return "Shift name must be 60 characters or fewer.";
  }
  if (!TIME_RE.test(String(startTime || "")) || !TIME_RE.test(String(endTime || ""))) {
    return "Start time and end time must be in HH:MM (24-hour) format.";
  }
  if (startTime >= endTime) {
    return "End time must be after start time.";
  }
  if ((breakStart && !breakEnd) || (!breakStart && breakEnd)) {
    return "Both break start and break end times are required when specifying a break.";
  }
  if (breakStart && breakEnd) {
    if (!TIME_RE.test(String(breakStart)) || !TIME_RE.test(String(breakEnd))) {
      return "Break times must be in HH:MM (24-hour) format.";
    }
    if (breakStart >= breakEnd || breakStart <= startTime || breakEnd >= endTime) {
      return "Break time must fall cleanly within the shift start and end times.";
    }
  }
  const duration = Number(slotDurationMinutes);
  if (!Number.isInteger(duration) || duration < 5 || duration > 120) {
    return "Slot duration must be between 5 and 120 minutes.";
  }
  const capacity = Number(patientCapacity);
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 500) {
    return "Patient capacity must be between 1 and 500.";
  }
  return null;
};

// AUTH: List OPD schedules (all org schedules for ORG_ADMIN; only own schedules for DOCTOR)
export const getOpdSchedules = async (req, res) => {
  try {
    const userId = Number(req.user?.id);
    const { doctor, membership } = await getDoctorAndMembership(userId);
    if (!doctor) {
      return res.status(404).json({ error: "Doctor profile not found" });
    }

    const isOrgAdmin = membership && membership.status === "APPROVED" && membership.role === "ORG_ADMIN";
    const where = isOrgAdmin
      ? { organizationId: membership.organizationId }
      : { doctorId: doctor.id };

    const schedules = await prisma.opdSchedule.findMany({
      where,
      include: {
        department: { select: { id: true, name: true } },
        doctor: { select: { id: true, name: true, specialty: true } },
      },
      orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
    });

    res.json(schedules);
  } catch (error) {
    console.error("getOpdSchedules error:", error.message);
    res.status(500).json({ error: "Failed to fetch OPD schedules" });
  }
};

// AUTH: Create an OPD schedule/shift (department-wise or doctor-wise)
export const createOpdSchedule = async (req, res) => {
  try {
    const userId = Number(req.user?.id);
    const { doctor, membership } = await getDoctorAndMembership(userId);
    if (!doctor) {
      return res.status(404).json({ error: "Doctor profile not found" });
    }
    if (membership && membership.status !== "APPROVED") {
      return res.status(403).json({
        error: `Your organization membership is ${membership.status}. Wait for Organization Admin approval before configuring OPD shifts.`,
      });
    }

    const validationError = validateOpdPayload(req.body);
    if (validationError) {
      return res.status(400).json({ error: validationError });
    }

    const isApprovedOrgMember = membership && membership.status === "APPROVED";
    const isOrgAdmin = isApprovedOrgMember && membership.role === "ORG_ADMIN";

    let targetOrgId = isApprovedOrgMember ? membership.organizationId : null;
    let targetDeptId = req.body.departmentId ? Number(req.body.departmentId) : null;
    let targetDoctorId = req.body.doctorId ? Number(req.body.doctorId) : doctor.id;

    // Allow department-wide schedule (doctorId: null) for ORG_ADMIN
    if (req.body.scope === "department") {
      if (!isOrgAdmin) {
        return res.status(403).json({ error: "Only Organization Admins can create department-wide schedules." });
      }
      if (!targetDeptId) {
        return res.status(400).json({ error: "Please select a department for a department-wide schedule." });
      }
      targetDoctorId = null;
    } else if (targetDoctorId !== doctor.id && !isOrgAdmin) {
      return res.status(403).json({ error: "You can only create OPD schedules for yourself." });
    }

    if (targetDeptId && targetOrgId) {
      const dept = await prisma.department.findFirst({
        where: { id: targetDeptId, organizationId: targetOrgId },
      });
      if (!dept) {
        return res.status(400).json({ error: "Selected department does not belong to your organization." });
      }
    } else {
      targetDeptId = null;
    }

    const normalizedDay = String(req.body.dayOfWeek || "ALL").trim().toUpperCase();
    const startTime = String(req.body.startTime).trim();
    const endTime = String(req.body.endTime).trim();

    if (req.body.isActive !== false) {
      const conflict = await findOverlappingSchedule({
        organizationId: targetOrgId,
        doctorId: targetDoctorId,
        departmentId: targetDeptId,
        dayOfWeek: normalizedDay,
        startTime,
        endTime,
      });
      if (conflict) {
        const who = conflict.doctor ? `Dr. ${conflict.doctor.name}` : (conflict.department?.name || "This department");
        return res.status(409).json({
          error: `Schedule conflict: ${who} already has an overlapping shift (${conflict.shiftName}: ${conflict.startTime}–${conflict.endTime} on ${conflict.dayOfWeek}).`,
        });
      }
    }

    const schedule = await prisma.opdSchedule.create({
      data: {
        organizationId: targetOrgId,
        departmentId: targetDeptId,
        doctorId: targetDoctorId,
        dayOfWeek: normalizedDay,
        shiftName: String(req.body.shiftName || "Morning OPD").trim(),
        startTime,
        endTime,
        breakStart: req.body.breakStart ? String(req.body.breakStart).trim() : null,
        breakEnd: req.body.breakEnd ? String(req.body.breakEnd).trim() : null,
        slotDurationMinutes: Number(req.body.slotDurationMinutes || 30),
        patientCapacity: Number(req.body.patientCapacity || 20),
        allowOnline: true,
        allowWalkIn: false,
        isActive: req.body.isActive !== false,
      },
      include: {
        department: { select: { id: true, name: true } },
        doctor: { select: { id: true, name: true, specialty: true } },
      },
    });

    res.status(201).json(schedule);
  } catch (error) {
    console.error("createOpdSchedule error:", error.message);
    res.status(500).json({ error: "Failed to create OPD schedule" });
  }
};

// AUTH: Update or toggle an OPD schedule
export const updateOpdSchedule = async (req, res) => {
  try {
    const userId = Number(req.user?.id);
    const { doctor, membership } = await getDoctorAndMembership(userId);
    if (!doctor) {
      return res.status(404).json({ error: "Doctor profile not found" });
    }
    if (membership && membership.status !== "APPROVED") {
      return res.status(403).json({
        error: `Your organization membership is ${membership.status}. Wait for Organization Admin approval before updating OPD shifts.`,
      });
    }

    const scheduleId = Number(req.params.id);
    const existing = await prisma.opdSchedule.findUnique({ where: { id: scheduleId } });
    if (!existing) {
      return res.status(404).json({ error: "OPD schedule not found" });
    }

    const isOrgAdmin = membership && membership.status === "APPROVED" && membership.role === "ORG_ADMIN";
    const canManage =
      existing.doctorId === doctor.id ||
      (isOrgAdmin && existing.organizationId === membership.organizationId);

    if (!canManage) {
      return res.status(403).json({ error: "Access denied. You cannot modify this OPD schedule." });
    }

    // Allow quick toggle of isActive without requiring full payload
    if (Object.keys(req.body).length === 1 && req.body.isActive !== undefined) {
      if (Boolean(req.body.isActive)) {
        const conflict = await findOverlappingSchedule({
          organizationId: existing.organizationId,
          doctorId: existing.doctorId,
          departmentId: existing.departmentId,
          dayOfWeek: existing.dayOfWeek,
          startTime: existing.startTime,
          endTime: existing.endTime,
          excludeId: existing.id,
        });
        if (conflict) {
          return res.status(409).json({
            error: `Cannot activate: overlaps with existing shift (${conflict.shiftName}: ${conflict.startTime}–${conflict.endTime} on ${conflict.dayOfWeek}).`,
          });
        }
      }
      const toggled = await prisma.opdSchedule.update({
        where: { id: scheduleId },
        data: { isActive: Boolean(req.body.isActive) },
        include: {
          department: { select: { id: true, name: true } },
          doctor: { select: { id: true, name: true, specialty: true } },
        },
      });
      return res.json(toggled);
    }

    const validationError = validateOpdPayload(req.body);
    if (validationError) {
      return res.status(400).json({ error: validationError });
    }

    let updatedDepartmentId = existing.departmentId;
    if (req.body.departmentId !== undefined) {
      if (req.body.departmentId === null || req.body.departmentId === "") {
        updatedDepartmentId = null;
      } else if (existing.organizationId) {
        const dept = await prisma.department.findFirst({
          where: { id: Number(req.body.departmentId), organizationId: existing.organizationId },
        });
        if (!dept) {
          return res.status(400).json({ error: "Selected department does not belong to your organization." });
        }
        updatedDepartmentId = dept.id;
      }
    }

    let updatedDoctorId = existing.doctorId;
    if (req.body.scope === "department") {
      updatedDoctorId = null;
    } else if (req.body.doctorId !== undefined && isOrgAdmin) {
      updatedDoctorId = req.body.doctorId ? Number(req.body.doctorId) : existing.doctorId;
    }

    const updatedDay = String(req.body.dayOfWeek || existing.dayOfWeek).trim().toUpperCase();
    const updatedStart = String(req.body.startTime).trim();
    const updatedEnd = String(req.body.endTime).trim();
    const nextIsActive = req.body.isActive !== undefined ? Boolean(req.body.isActive) : existing.isActive;

    if (nextIsActive) {
      const conflict = await findOverlappingSchedule({
        organizationId: existing.organizationId,
        doctorId: updatedDoctorId,
        departmentId: updatedDepartmentId,
        dayOfWeek: updatedDay,
        startTime: updatedStart,
        endTime: updatedEnd,
        excludeId: existing.id,
      });
      if (conflict) {
        const who = conflict.doctor ? `Dr. ${conflict.doctor.name}` : (conflict.department?.name || "This department");
        return res.status(409).json({
          error: `Schedule conflict: ${who} already has an overlapping shift (${conflict.shiftName}: ${conflict.startTime}–${conflict.endTime} on ${conflict.dayOfWeek}).`,
        });
      }
    }

    const updated = await prisma.opdSchedule.update({
      where: { id: scheduleId },
      data: {
        departmentId: updatedDepartmentId,
        doctorId: updatedDoctorId,
        dayOfWeek: updatedDay,
        shiftName: String(req.body.shiftName || existing.shiftName).trim(),
        startTime: updatedStart,
        endTime: updatedEnd,
        breakStart: req.body.breakStart ? String(req.body.breakStart).trim() : null,
        breakEnd: req.body.breakEnd ? String(req.body.breakEnd).trim() : null,
        slotDurationMinutes: Number(req.body.slotDurationMinutes || existing.slotDurationMinutes),
        patientCapacity: Number(req.body.patientCapacity || existing.patientCapacity),
        allowOnline: true,
        isActive: nextIsActive,
      },
      include: {
        department: { select: { id: true, name: true } },
        doctor: { select: { id: true, name: true, specialty: true } },
      },
    });

    res.json(updated);
  } catch (error) {
    console.error("updateOpdSchedule error:", error.message);
    res.status(500).json({ error: "Failed to update OPD schedule" });
  }
};

// AUTH: Delete an OPD schedule
export const deleteOpdSchedule = async (req, res) => {
  try {
    const userId = Number(req.user?.id);
    const { doctor, membership } = await getDoctorAndMembership(userId);
    if (!doctor) {
      return res.status(404).json({ error: "Doctor profile not found" });
    }
    if (membership && membership.status !== "APPROVED") {
      return res.status(403).json({
        error: `Your organization membership is ${membership.status}. Wait for Organization Admin approval before deleting OPD shifts.`,
      });
    }

    const scheduleId = Number(req.params.id);
    const existing = await prisma.opdSchedule.findUnique({ where: { id: scheduleId } });
    if (!existing) {
      return res.status(404).json({ error: "OPD schedule not found" });
    }

    const isOrgAdmin = membership && membership.status === "APPROVED" && membership.role === "ORG_ADMIN";
    const canManage =
      existing.doctorId === doctor.id ||
      (isOrgAdmin && existing.organizationId === membership.organizationId);

    if (!canManage) {
      return res.status(403).json({ error: "Access denied. You cannot delete this OPD schedule." });
    }

    await prisma.opdSchedule.delete({ where: { id: scheduleId } });
    res.json({ message: "OPD schedule deleted" });
  } catch (error) {
    console.error("deleteOpdSchedule error:", error.message);
    res.status(500).json({ error: "Failed to delete OPD schedule" });
  }
};

