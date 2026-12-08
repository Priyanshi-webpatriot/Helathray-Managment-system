import { normalizeTimeTo24Hour } from "./dateTimeValidator.js";

const DAY_CODES = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

export const getDayCodeFromDate = (dateInput) => {
  const datePart =
    typeof dateInput === "string"
      ? dateInput.split("T")[0]
      : new Date(dateInput).toISOString().split("T")[0];
  const [y, m, d] = datePart.split("-").map(Number);
  if (!y || !m || !d) return "ALL";
  return DAY_CODES[new Date(y, m - 1, d).getDay()];
};

/**
 * Fetch active OPD schedules for a doctor on a given date.
 * Prefers doctor-specific schedules; falls back to department-wide schedules.
 */
export const getActiveOpdSchedulesForDate = async (prisma, doctorId, dateInput) => {
  const dayCode = getDayCodeFromDate(dateInput);
  const numericDoctorId = Number(doctorId);

  const doctorSchedules = await prisma.opdSchedule.findMany({
    where: {
      doctorId: numericDoctorId,
      isActive: true,
      dayOfWeek: { in: [dayCode, "ALL"] },
    },
    orderBy: { startTime: "asc" },
  });

  if (doctorSchedules.length > 0) {
    return doctorSchedules;
  }

  // Fallback to department-wide schedules if doctor belongs to a department
  const membership = await prisma.organizationMember.findFirst({
    where: {
      doctorId: numericDoctorId,
      status: "APPROVED",
      departmentId: { not: null },
    },
    select: { organizationId: true, departmentId: true },
  });

  if (!membership?.departmentId) return [];

  return prisma.opdSchedule.findMany({
    where: {
      organizationId: membership.organizationId,
      departmentId: membership.departmentId,
      doctorId: null,
      isActive: true,
      dayOfWeek: { in: [dayCode, "ALL"] },
    },
    orderBy: { startTime: "asc" },
  });
};

/**
 * Validates an appointment booking/reschedule against active OPD schedules:
 * - Online/Walk-in booking mode allowed
 * - Within shift start/end time
 * - NOT inside break window (breakStart <= time < breakEnd)
 * - Within shift patientCapacity
 */
export const validateAgainstOpdSchedule = async (
  prisma,
  { doctorId, date, time, bookingType = "ONLINE", excludeAppointmentId = null }
) => {
  const schedules = await getActiveOpdSchedulesForDate(prisma, doctorId, date);
  if (schedules.length === 0) {
    return { valid: true, hasOpdSchedules: false };
  }

  const normalizedTime = normalizeTimeTo24Hour(time);
  if (!normalizedTime) {
    return { valid: false, status: 400, error: "Invalid appointment time format." };
  }

  const modeAllowed = schedules.filter((sch) =>
    bookingType === "WALK_IN" ? sch.allowWalkIn : sch.allowOnline
  );
  if (modeAllowed.length === 0) {
    return {
      valid: false,
      status: 400,
      error:
        bookingType === "ONLINE"
          ? "This doctor is not accepting online appointments on the selected day."
          : "Walk-in appointments are not enabled on the selected day.",
    };
  }

  const matchingShift = modeAllowed.find(
    (sch) => normalizedTime >= sch.startTime && normalizedTime < sch.endTime
  );
  if (!matchingShift) {
    const windows = modeAllowed.map((s) => `${s.startTime}–${s.endTime}`).join(", ");
    return {
      valid: false,
      status: 400,
      error: `Selected time (${normalizedTime}) is outside the doctor's active OPD shift hours (${windows}).`,
    };
  }

  if (
    matchingShift.breakStart &&
    matchingShift.breakEnd &&
    normalizedTime >= matchingShift.breakStart &&
    normalizedTime < matchingShift.breakEnd
  ) {
    return {
      valid: false,
      status: 400,
      error: `Cannot book during the doctor's break time (${matchingShift.breakStart} – ${matchingShift.breakEnd}). Please choose another slot.`,
    };
  }

  // Enforce shift patientCapacity
  const parsedDate = new Date(date);
  const dayStart = new Date(parsedDate);
  dayStart.setUTCHours(0, 0, 0, 0);
  const dayEnd = new Date(parsedDate);
  dayEnd.setUTCHours(23, 59, 59, 999);

  const dayAppts = await prisma.appointment.findMany({
    where: {
      doctorId: Number(doctorId),
      status: { not: "CANCELLED" },
      ...(excludeAppointmentId ? { id: { not: Number(excludeAppointmentId) } } : {}),
      OR: [{ date: parsedDate }, { date: { gte: dayStart, lte: dayEnd } }],
    },
    select: { time: true },
  });

  const shiftCount = dayAppts.filter((a) => {
    const t = normalizeTimeTo24Hour(a.time || "");
    return t && t >= matchingShift.startTime && t < matchingShift.endTime;
  }).length;

  if (shiftCount >= matchingShift.patientCapacity) {
    return {
      valid: false,
      status: 400,
      error: `The ${matchingShift.shiftName} shift has reached its maximum capacity of ${matchingShift.patientCapacity} patients.`,
    };
  }

  return { valid: true, hasOpdSchedules: true, shift: matchingShift };
};

