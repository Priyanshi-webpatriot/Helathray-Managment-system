import prisma from "../prisma/client.js";
import { processReminders } from "../utils/reminderCron.js";
import { validateAppointmentDateTime, normalizeTimeTo24Hour } from "../utils/dateTimeValidator.js";
import { validateAgainstOpdSchedule } from "../utils/opdValidator.js";
import { idOrUuidWhere } from "../utils/resolveId.js";
import { encrypt } from "../utils/cryptoUtil.js";
import { sendEmail } from "../utils/sendEmail.js";
import {
  getAppointmentDateTimes,
  buildIcsCalendarEvent,
  buildGoogleCalendarLink,
} from "../utils/calendarInvite.js";

// BOOK APPOINTMENT
export const createAppointment = async (req, res) => {
  try {
    const callerUserId = Number(req.user?.id);
    const callerRole = String(req.user?.role || "").toLowerCase();
    if (!callerUserId || isNaN(callerUserId) || !callerRole) {
      return res.status(401).json({ error: "Unauthorized. Valid session required." });
    }
    if (!["admin", "doctor"].includes(callerRole)) {
      return res.status(403).json({ error: "Forbidden. Admin or doctor role required." });
    }

    const { patientId, doctorId, date, time } = req.body;
    const numericPatientId = Number(patientId);
    const numericDoctorId = Number(doctorId);
    if (!Number.isInteger(numericPatientId) || numericPatientId <= 0 || !Number.isInteger(numericDoctorId) || numericDoctorId <= 0) {
      return res.status(400).json({ error: "Valid patientId and doctorId are required." });
    }

    const targetPatient = await prisma.patient.findUnique({
      where: { id: numericPatientId },
      select: { id: true },
    });
    if (!targetPatient) {
      return res.status(404).json({ error: "Patient not found." });
    }

    if (callerRole === "doctor") {
      const callerDoctor = await prisma.doctor.findUnique({
        where: { userId: callerUserId },
        select: { id: true, orgMemberships: { select: { status: true } } },
      });
      if (!callerDoctor || callerDoctor.id !== numericDoctorId) {
        return res.status(403).json({ error: "Access denied. Doctors can only create appointments for themselves." });
      }
      if (
        callerDoctor.orgMemberships?.length > 0 &&
        !callerDoctor.orgMemberships.some((m) => m.status === "APPROVED")
      ) {
        return res.status(403).json({
          error: "Your clinic membership is pending Organization Admin approval. You cannot book appointments yet.",
        });
      }
    }

    // Validate that appointment date/time is not in the past
    const check = validateAppointmentDateTime(date, time);
    if (!check.valid) {
      return res.status(400).json({ error: check.error });
    }

    const normalizedTime = normalizeTimeTo24Hour(time);
    const requestedBookingType = String(req.body.bookingType || "ONLINE").toUpperCase() === "WALK_IN" ? "WALK_IN" : "ONLINE";
    const opdCheck = await validateAgainstOpdSchedule(prisma, {
      doctorId: numericDoctorId,
      date,
      time,
      bookingType: requestedBookingType,
    });
    if (!opdCheck.valid) {
      return res.status(opdCheck.status || 400).json({ error: opdCheck.error });
    }

    const dayStart = new Date(date);
    dayStart.setUTCHours(0, 0, 0, 0);
    const dayEnd = new Date(date);
    dayEnd.setUTCHours(23, 59, 59, 999);

    // Atomically check slot availability and create appointment inside a transaction (prevents TOCTOU double-booking)
    const appointment = await prisma.$transaction(async (tx) => {
      if (normalizedTime || time) {
        const slotTaken = await tx.appointment.findFirst({
          where: {
            doctorId: Number(doctorId),
            status: { not: "CANCELLED" },
            OR: [
              { date: new Date(date) },
              { date: { gte: dayStart, lte: dayEnd } },
            ],
            AND: [
              {
                OR: [
                  { time: normalizedTime },
                  { time: time },
                ],
              },
            ],
          },
        });

        if (slotTaken) {
          return null;
        }
      }

      return tx.appointment.create({
        data: {
          patientId: Number(patientId),
          doctorId: Number(doctorId),
          date: new Date(date),
          time: normalizedTime || time || null,
        },
      });
    });

    if (!appointment) {
      return res.status(409).json({
        error: "This time slot is already booked for this doctor. Please choose a different date or time.",
      });
    }

    // If the patient was previously DISCHARGED, reactivate their status to ACTIVE
    try {
      const currentPatient = await prisma.patient.findUnique({
        where: { id: Number(patientId) },
        select: { status: true },
      });
      if (currentPatient?.status === "DISCHARGED") {
        await prisma.patient.update({
          where: { id: Number(patientId) },
          data: { status: "ACTIVE" },
        });
        console.log(`🔄 [Dynamic Patient Status] Patient #${patientId} reactivated to ACTIVE upon new appointment booking`);
      }
    } catch (statusErr) {
      console.warn("⚠️ [Dynamic Patient Status] Reactivation check notice:", statusErr.message);
    }

    res.status(201).json(appointment);

    // Process reminders immediately so patient and doctor don't wait for next cron tick
    processReminders().catch((e) => console.error("Immediate reminder trigger error:", e.message));
  } catch (error) {
    console.log(error);
    res.status(500).json({ error: "Failed to create appointment" });
  }
};

// GET ALL APPOINTMENTS
export const getAppointments = async (req, res) => {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 5;
    const skip = (page - 1) * limit;

    const role = (req.user?.role || "").toLowerCase();
    const userId = Number(req.user?.id);

    let whereCondition = {};

    // If logged in user is admin, they can view all appointments
    if (role === "admin") {
      whereCondition = {};
    }
    // If logged in user is doctor
    else if (role === "doctor") {
      // find doctor using logged-in userId
      const doctor = await prisma.doctor.findUnique({
        where: { userId }
      });

      if (!doctor) {
        return res.status(404).json({
          error: "Doctor not found"
        });
      }

      // show only this doctor's appointments
      whereCondition = {
        doctorId: doctor.id
      };
    } else if (role === "patient") {
      // find patient using logged-in userId
      const patient = await prisma.patient.findUnique({
        where: { userId }
      });

      if (!patient) {
        return res.status(404).json({
          error: "Patient not found"
        });
      }

      // show only this patient's appointments
      whereCondition = {
        patientId: patient.id
      };
    } else {
      return res.status(403).json({ error: "Access denied. Valid role required." });
    }

    const total = await prisma.appointment.count({
      where: whereCondition
    });

    const appointments = await prisma.appointment.findMany({
      where: whereCondition,
      skip,
      take: limit,

      include: {
        patient: {
          select: {
            id: true,
            name: true,
            age: true,
            gender: true,
            contact: true,
            user: {
              select: {
                email: true,
              },
            },
          },
        },

        doctor: {
          select: {
            id: true,
            name: true,
            specialty: true,
          },
        },
      },

      orderBy: {
        date: "desc"
      }
    });

    res.json({
      data: appointments,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      error: "Failed to fetch appointments"
    });
  }
};

// Return only appointment dates for dashboard trend aggregation. This endpoint
// is date-windowed and role-scoped, so charts are not constrained by list pagination.
export const getAppointmentTrendDates = async (req, res) => {
  try {
    const from = new Date(req.query.from);
    const to = new Date(req.query.to);
    if (
      !req.query.from ||
      !req.query.to ||
      Number.isNaN(from.getTime()) ||
      Number.isNaN(to.getTime()) ||
      from > to
    ) {
      return res.status(400).json({ error: "Valid from and to dates are required." });
    }

    const role = String(req.user?.role || "").toLowerCase();
    const userId = Number(req.user?.id);
    let whereCondition = {};

    if (role === "doctor") {
      const doctor = await prisma.doctor.findUnique({
        where: { userId },
        select: { id: true },
      });
      if (!doctor) return res.status(404).json({ error: "Doctor not found" });
      whereCondition = { doctorId: doctor.id };
    } else if (role === "patient") {
      const patient = await prisma.patient.findUnique({
        where: { userId },
        select: { id: true },
      });
      if (!patient) return res.status(404).json({ error: "Patient not found" });
      whereCondition = { patientId: patient.id };
    } else if (role !== "admin") {
      return res.status(403).json({ error: "Access denied. Valid role required." });
    }

    const appointments = await prisma.appointment.findMany({
      where: {
        ...whereCondition,
        date: { gte: from, lte: to },
      },
      select: { date: true },
      orderBy: { date: "asc" },
    });

    return res.json({ dates: appointments.map(({ date }) => date) });
  } catch (error) {
    console.error("Appointment trend fetch error:", error);
    return res.status(500).json({ error: "Failed to fetch appointment trends" });
  }
};

/**
 * Verifies that an admin or the assigned doctor is authorized to modify an appointment.
 */
const verifyAppointmentAccess = async (req, appointment) => {
  const role = (req.user?.role || "").toLowerCase();
  const userId = Number(req.user?.id);

  if (role === "admin") return { allowed: true };

  if (role === "doctor") {
    const doctor = await prisma.doctor.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!doctor || doctor.id !== appointment.doctorId) {
      return { allowed: false, status: 403, error: "Access denied: You can only manage your own appointments" };
    }
    return { allowed: true };
  }

  if (role === "patient") {
    const patient = await prisma.patient.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!patient || patient.id !== appointment.patientId) {
      return { allowed: false, status: 403, error: "Access denied: You can only manage your own appointments" };
    }
    return { allowed: true };
  }

  return { allowed: false, status: 403, error: "Access denied" };
};

const formatReadableDate = (d) =>
  new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

const formatReadableTime = (timeStr) => {
  if (!timeStr) return "As scheduled";
  const [h, m] = String(timeStr).split(":").map(Number);
  if (isNaN(h) || isNaN(m)) return timeStr;
  const period = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(hour12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${period}`;
};

const getKolkataDayRange = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const dateKey = `${parts.find((part) => part.type === "year")?.value}-${parts.find((part) => part.type === "month")?.value}-${parts.find((part) => part.type === "day")?.value}`;
  const start = new Date(`${dateKey}T00:00:00+05:30`);
  return { start, end: new Date(start.getTime() + 24 * 60 * 60 * 1000) };
};

const notifyAppointmentChange = async (existing, updated, type, actorRole = "") => {
  const patientEmail = existing.patient?.user?.email;
  const doctorEmail = existing.doctor?.user?.email;
  const patientName = existing.patient?.name || "Patient";
  const docName = existing.doctor?.name || "Doctor";
  const specialty = existing.doctor?.specialty || "General";
  const dateStr = formatReadableDate(updated.date);
  const timeStr = formatReadableTime(updated.time);
  const isCancel = type === "CANCELLED";

  // 1. Notify Patient (with updated Google Calendar link on Reschedule, or METHOD:CANCEL .ics on Cancel)
  if (patientEmail) {
    const cleanDoc = docName.replace(/^Dr\.\s*/i, "");
    const clinicName = existing.doctor?.clinicName || "CareScribe Clinic";
    const clinicLoc = existing.doctor?.address || existing.doctor?.city || "Consultation Clinic";
    const fullLocation = `${clinicName}, ${clinicLoc}`;
    const eventTitle = isCancel
      ? `CANCELLED: Doctor Appointment - Dr. ${cleanDoc}`
      : `Doctor Appointment: Dr. ${cleanDoc} (${specialty})`;

    const { startDate, endDate } = getAppointmentDateTimes(
      isCancel ? existing.date : updated.date,
      isCancel ? existing.time : updated.time,
      30
    );

    const icsContent = buildIcsCalendarEvent({
      appointmentId: existing.id,
      title: eventTitle,
      description: isCancel
        ? `Cancelled appointment with Dr. ${cleanDoc} (${specialty}).`
        : `Rescheduled appointment with Dr. ${cleanDoc} (${specialty}).`,
      location: fullLocation,
      startDate,
      endDate,
      organizerName: `CareScribe • Dr. ${cleanDoc}`,
      attendeeName: patientName,
      attendeeEmail: patientEmail,
      method: isCancel ? "CANCEL" : "REQUEST",
      sequence: isCancel ? 2 : 1,
    });

    const googleCalendarUrl = isCancel
      ? null
      : buildGoogleCalendarLink({
          title: eventTitle,
          description: `Rescheduled consultation with Dr. ${cleanDoc} (${specialty}).`,
          location: fullLocation,
          startDate,
          endDate,
        });

    const subject = isCancel
      ? "Appointment Cancelled - CareScribe"
      : "Appointment Rescheduled - CareScribe";
    const text = isCancel
      ? `Your appointment with Dr. ${docName} (${specialty}) scheduled for ${dateStr} at ${timeStr} has been cancelled. Please contact the clinic if you wish to book a new slot.`
      : `Your appointment with Dr. ${docName} (${specialty}) has been rescheduled to ${dateStr} at ${timeStr}. Please arrive 10 minutes before your new slot.`;

    sendEmail({
      to: patientEmail,
      subject,
      text,
      recipientName: patientName,
      role: "patient",
      googleCalendarUrl,
      icsContent,
      icsMethod: isCancel ? "CANCEL" : "REQUEST",
      details: {
        Doctor: `Dr. ${docName}`,
        Specialty: specialty,
        ...(isCancel ? { Date: dateStr, Time: timeStr } : { "New Date": dateStr, "New Time": timeStr }),
        Status: type,
      },
    }).catch((e) => console.error(`❌ [${type} Patient Email Error]:`, e.message));
  }

  // 2. Notify Doctor (when Patient or Admin cancels/reschedules)
  if (doctorEmail && actorRole !== "doctor") {
    const actorLabel = actorRole === "patient" ? `Patient ${patientName}` : "Clinic Admin";
    const subject = isCancel
      ? `Appointment Cancelled by ${actorLabel} - CareScribe`
      : `Appointment Rescheduled by ${actorLabel} - CareScribe`;
    const text = isCancel
      ? `${actorLabel} has cancelled the appointment for ${patientName} scheduled on ${dateStr} at ${timeStr}. This time slot is now open.`
      : `${actorLabel} has rescheduled ${patientName}'s appointment to ${dateStr} at ${timeStr}.`;

    sendEmail({
      to: doctorEmail,
      subject,
      text,
      recipientName: `Dr. ${docName}`,
      role: "doctor",
      details: {
        Patient: patientName,
        ...(isCancel ? { Date: dateStr, Time: timeStr } : { "New Date": dateStr, "New Time": timeStr }),
        Status: type,
      },
    }).catch((e) => console.error(`❌ [${type} Doctor Email Error]:`, e.message));
  }

  // Clear stale reminders for this appointment so Bell notifications always match the latest date/time/status
  try {
    await prisma.reminder.deleteMany({
      where: { appointmentId: existing.id },
    });
  } catch (e) {
    console.error(`❌ [${type} Clear Old Reminders Error]:`, e.message);
  }

  // Save fresh in-app notification for the Doctor's top navbar bell dropdown
  if (existing.doctorId && (!isCancel || actorRole !== "doctor")) {
    const actorPrefix =
      actorRole === "patient"
        ? `Patient ${patientName}`
        : actorRole === "admin"
        ? "Clinic Admin"
        : null;

    const docMsg = isCancel
      ? `Cancelled: ${actorPrefix || "Appointment"} cancelled ${patientName}'s appointment (${dateStr} at ${timeStr}).`
      : actorPrefix
      ? `Rescheduled: ${actorPrefix} moved ${patientName}'s appointment to ${dateStr} at ${timeStr}.`
      : `Rescheduled: ${patientName}'s appointment moved to ${dateStr} at ${timeStr}.`;

    await prisma.reminder
      .create({
        data: {
          appointmentId: existing.id,
          message: encrypt(docMsg),
          receiverType: "doctor",
          receiverId: existing.doctorId,
          sent: true,
        },
      })
      .catch((e) => console.error(`❌ [${type} Doctor Reminder DB Error]:`, e.message));
  }
};

// CANCEL APPOINTMENT (Admin / Doctor)
export const cancelAppointment = async (req, res) => {
  try {
    const whereClause = idOrUuidWhere(req.params.id);
    if (!whereClause) {
      return res.status(400).json({ error: "Invalid appointment ID or UUID" });
    }

    const existing = await prisma.appointment.findUnique({
      where: whereClause,
      include: {
        patient: { include: { user: { select: { email: true } } } },
        doctor: {
          select: {
            name: true,
            specialty: true,
            clinicName: true,
            address: true,
            city: true,
            user: { select: { email: true } },
          },
        },
      },
    });
    if (!existing) {
      return res.status(404).json({ error: "Appointment not found" });
    }

    const access = await verifyAppointmentAccess(req, existing);
    if (!access.allowed) {
      return res.status(access.status).json({ error: access.error });
    }

    if (existing.status === "CANCELLED") {
      return res.status(400).json({ error: "Appointment is already cancelled" });
    }
    if (existing.status === "COMPLETED") {
      return res.status(400).json({ error: "Completed appointments cannot be cancelled" });
    }

    const updated = await prisma.appointment.update({
      where: { id: existing.id },
      data: { status: "CANCELLED" },
    });

    await notifyAppointmentChange(existing, updated, "CANCELLED", (req.user?.role || "").toLowerCase());

    return res.json({ message: "Appointment cancelled successfully", appointment: updated });
  } catch (error) {
    console.error("Cancel appointment error:", error);
    return res.status(500).json({ error: "Failed to cancel appointment" });
  }
};

// RESCHEDULE APPOINTMENT (Admin / Doctor)
export const rescheduleAppointment = async (req, res) => {
  try {
    const whereClause = idOrUuidWhere(req.params.id);
    if (!whereClause) {
      return res.status(400).json({ error: "Invalid appointment ID or UUID" });
    }

    const { date, time } = req.body;
    const check = validateAppointmentDateTime(date, time);
    if (!check.valid) {
      return res.status(400).json({ error: check.error });
    }

    const existing = await prisma.appointment.findUnique({
      where: whereClause,
      include: {
        patient: { include: { user: { select: { email: true } } } },
        doctor: {
          select: {
            name: true,
            specialty: true,
            clinicName: true,
            address: true,
            city: true,
            user: { select: { email: true } },
          },
        },
      },
    });
    if (!existing) {
      return res.status(404).json({ error: "Appointment not found" });
    }

    const access = await verifyAppointmentAccess(req, existing);
    if (!access.allowed) {
      return res.status(access.status).json({ error: access.error });
    }

    if (existing.status === "CANCELLED") {
      return res.status(400).json({ error: "Cannot reschedule a cancelled appointment" });
    }
    if (existing.status === "COMPLETED") {
      return res.status(400).json({ error: "Completed appointments cannot be rescheduled" });
    }

    const normalizedTime = normalizeTimeTo24Hour(time);
    const opdRescheduleCheck = await validateAgainstOpdSchedule(prisma, {
      doctorId: existing.doctorId,
      date,
      time,
      bookingType: existing.bookingType || "ONLINE",
      excludeAppointmentId: existing.id,
    });
    if (!opdRescheduleCheck.valid) {
      return res.status(opdRescheduleCheck.status || 400).json({ error: opdRescheduleCheck.error });
    }
    const dayStart = new Date(date);
    dayStart.setUTCHours(0, 0, 0, 0);
    const dayEnd = new Date(date);
    dayEnd.setUTCHours(23, 59, 59, 999);

    const transactionResult = await prisma.$transaction(async (tx) => {
      const isPatientReschedule = (req.user?.role || "").toLowerCase() === "patient";

      if (isPatientReschedule) {
        // Serialize this patient's reschedule attempts so concurrent requests
        // cannot both pass the daily limit check.
        await tx.$queryRaw`SELECT id FROM Patient WHERE id = ${existing.patientId} FOR UPDATE`;

        const { start, end } = getKolkataDayRange();
        const priorRescheduleToday = await tx.auditLog.findFirst({
          where: {
            userId: Number(req.user.id),
            patientId: existing.patientId,
            action: "PATIENT_RESCHEDULED_APPOINTMENT",
            createdAt: { gte: start, lt: end },
          },
          select: { id: true },
        });

        if (priorRescheduleToday) return { kind: "daily_limit" };
      }

      if (normalizedTime || time) {
        const slotTaken = await tx.appointment.findFirst({
          where: {
            id: { not: existing.id },
            doctorId: existing.doctorId,
            status: { not: "CANCELLED" },
            OR: [
              { date: new Date(date) },
              { date: { gte: dayStart, lte: dayEnd } },
            ],
            AND: [
              {
                OR: [
                  { time: normalizedTime },
                  { time: time },
                ],
              },
            ],
          },
        });

        if (slotTaken) {
          return { kind: "slot_taken" };
        }
      }

      const appointment = await tx.appointment.update({
        where: { id: existing.id },
        data: {
          date: new Date(date),
          time: normalizedTime || time || null,
          status: "RESCHEDULED",
          patientReminderSent: false,
          doctorReminderSent: false,
          patientSameDayEmailSent: false,
        },
      });

      if (isPatientReschedule) {
        await tx.auditLog.create({
          data: {
            userId: Number(req.user.id),
            userRole: "patient",
            userName: req.user.name || existing.patient?.name || null,
            action: "PATIENT_RESCHEDULED_APPOINTMENT",
            resource: "Appointment",
            resourceId: existing.id,
            patientId: existing.patientId,
            ipAddress: String(req.headers?.["x-forwarded-for"] || req.socket?.remoteAddress || "").slice(0, 45) || null,
            userAgent: String(req.headers?.["user-agent"] || "").slice(0, 255) || null,
            details: JSON.stringify({
              fromDate: existing.date,
              fromTime: existing.time,
              toDate: appointment.date,
              toTime: appointment.time,
            }),
          },
        });
      }

      return { kind: "updated", appointment };
    });

    if (transactionResult.kind === "daily_limit") {
      return res.status(429).json({
        error: "You can reschedule only one appointment per day. Please try again tomorrow.",
      });
    }

    if (transactionResult.kind === "slot_taken") {
      return res.status(409).json({
        error: "This time slot is already booked for this doctor. Please choose a different date or time.",
      });
    }

    const updated = transactionResult.appointment;

    await notifyAppointmentChange(existing, updated, "RESCHEDULED", (req.user?.role || "").toLowerCase());
    processReminders().catch((e) => console.error("Reschedule reminder trigger error:", e.message));

    return res.json({ message: "Appointment rescheduled successfully", appointment: updated });
  } catch (error) {
    console.error("Reschedule appointment error:", error);
    return res.status(500).json({ error: "Failed to reschedule appointment" });
  }
};
