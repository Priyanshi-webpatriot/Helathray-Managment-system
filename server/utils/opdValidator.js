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

const toMinutes = (hhmm) => {
  const [h, m] = String(hhmm || "00:00").split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};

const toHHMM = (mins) => {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
};

const to12Hour = (mins) => {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  const ampm = h >= 12 ? "PM" : "AM";
  const dispH = h % 12 || 12;
  return `${String(dispH).padStart(2, "0")}:${String(m).padStart(2, "0")} ${ampm}`;
};

/**
 * Generates day-wise, shift-wise, break-aware available slots for a doctor on a given date.
 */
export const generateShiftSlotsForDate = async (prisma, doctorId, dateInput) => {
  const numericDoctorId = Number(doctorId);
  const dayCode = getDayCodeFromDate(dateInput);

  // Check if doctor (or their department) has ANY OPD schedules configured
  const directCount = await prisma.opdSchedule.count({
    where: { doctorId: numericDoctorId },
  });

  let hasAnyOpdSchedule = directCount > 0;
  if (!hasAnyOpdSchedule) {
    const membership = await prisma.organizationMember.findFirst({
      where: {
        doctorId: numericDoctorId,
        status: "APPROVED",
        departmentId: { not: null },
      },
      select: { organizationId: true, departmentId: true },
    });
    if (membership?.departmentId) {
      const deptCount = await prisma.opdSchedule.count({
        where: {
          organizationId: membership.organizationId,
          departmentId: membership.departmentId,
          doctorId: null,
        },
      });
      hasAnyOpdSchedule = deptCount > 0;
    }
  }

  if (!hasAnyOpdSchedule) {
    return { hasAnyOpdSchedule: false, dayCode, slots: [] };
  }

  const daySchedules = await getActiveOpdSchedulesForDate(prisma, numericDoctorId, dateInput);
  const onlineSchedules = daySchedules.filter((s) => s.allowOnline);

  if (onlineSchedules.length === 0) {
    return { hasAnyOpdSchedule: true, dayCode, slots: [] };
  }

  // Count existing appointments on this date to enforce shift patientCapacity
  const parsedDate = new Date(dateInput);
  const dayStart = new Date(parsedDate);
  dayStart.setUTCHours(0, 0, 0, 0);
  const dayEnd = new Date(parsedDate);
  dayEnd.setUTCHours(23, 59, 59, 999);

  const dayAppts = await prisma.appointment.findMany({
    where: {
      doctorId: numericDoctorId,
      status: { not: "CANCELLED" },
      OR: [{ date: parsedDate }, { date: { gte: dayStart, lte: dayEnd } }],
    },
    select: { time: true },
  });

  const bookedTimes = dayAppts.map((a) => normalizeTimeTo24Hour(a.time || "")).filter(Boolean);

  const slotsMap = new Map();
  for (const sch of onlineSchedules) {
    const startMins = toMinutes(sch.startTime);
    const endMins = toMinutes(sch.endTime);
    const step = Math.max(5, Number(sch.slotDurationMinutes) || 30);
    const hasBreak = Boolean(sch.breakStart && sch.breakEnd);
    const breakStartMins = hasBreak ? toMinutes(sch.breakStart) : -1;
    const breakEndMins = hasBreak ? toMinutes(sch.breakEnd) : -1;

    const shiftBookedCount = bookedTimes.filter(
      (t) => t >= sch.startTime && t < sch.endTime
    ).length;
    const isShiftFull = shiftBookedCount >= sch.patientCapacity;

    for (let mins = startMins; mins < endMins; mins += step) {
      if (hasBreak && mins >= breakStartMins && mins < breakEndMins) {
        continue; // Skip break window
      }
      const value = toHHMM(mins);
      if (!slotsMap.has(value)) {
        const h = Math.floor(mins / 60);
        slotsMap.set(value, {
          value,
          label: to12Hour(mins),
          period: h < 12 ? "Morning" : h < 17 ? "Afternoon" : "Evening",
          shiftName: sch.shiftName,
          shiftFull: isShiftFull,
        });
      }
    }
  }

  const slots = Array.from(slotsMap.values()).sort((a, b) => a.value.localeCompare(b.value));
  return { hasAnyOpdSchedule: true, dayCode, slots };
};

