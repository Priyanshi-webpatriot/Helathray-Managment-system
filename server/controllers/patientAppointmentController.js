import prisma from "../prisma/client.js";
import { processReminders } from "../utils/reminderCron.js";
import { validateAppointmentDateTime, normalizeTimeTo24Hour, isTimeWithinDoctorTiming } from "../utils/dateTimeValidator.js";
import { validateAgainstOpdSchedule, generateShiftSlotsForDate } from "../utils/opdValidator.js";

// GET BOOKED SLOTS FOR A SPECIFIC DOCTOR AND DATE
export const getDoctorBookedSlots = async (req, res) => {
  try {
    const { doctorId, date } = req.query;

    if (!doctorId || !date) {
      return res.json({ bookedSlots: [] });
    }

    const numericDoctorId = Number(doctorId);
    const parsedDate = new Date(date);
    if (!Number.isInteger(numericDoctorId) || numericDoctorId <= 0 || Number.isNaN(parsedDate.getTime())) {
      return res.status(400).json({ error: "Invalid doctorId or date", bookedSlots: [] });
    }

    const dayStart = new Date(parsedDate);
    dayStart.setUTCHours(0, 0, 0, 0);
    const dayEnd = new Date(parsedDate);
    dayEnd.setUTCHours(23, 59, 59, 999);

    const appointments = await prisma.appointment.findMany({
      where: {
        doctorId: numericDoctorId,
        status: { not: "CANCELLED" },
        OR: [
          { date: parsedDate },
          {
            date: {
              gte: dayStart,
              lte: dayEnd,
            },
          },
        ],
      },
      select: {
        time: true,
      },
    });

    const bookedSet = new Set();
    appointments.forEach((appt) => {
      if (appt.time) {
        const raw = appt.time.trim();
        const normalized = normalizeTimeTo24Hour(raw);
        if (raw) bookedSet.add(raw);
        if (normalized) bookedSet.add(normalized);
      }
    });

    const shiftInfo = await generateShiftSlotsForDate(prisma, numericDoctorId, date);
    const availableShiftSlots = shiftInfo.slots.filter((slot) => {
      const normalizedSlot = normalizeTimeTo24Hour(slot.value);
      return !bookedSet.has(normalizedSlot) && !slot.shiftFull;
    });

    res.json({
      bookedSlots: Array.from(bookedSet),
      hasOpdSchedules: shiftInfo.hasAnyOpdSchedule,
      dayOfWeek: shiftInfo.dayCode,
      shiftSlots: shiftInfo.slots,
      availableSlots: availableShiftSlots,
    });
  } catch (error) {
    console.error("Error fetching doctor booked slots:", error?.message || "Unknown error");
    res.status(500).json({ error: "Failed to fetch booked slots", bookedSlots: [] });
  }
};

//  PATIENT BOOK APPOINTMENT
export const bookAppointmentByPatient = async (req, res) => {
  try {
    const { doctorId, date, time } = req.body;

    const numericDoctorId = Number(doctorId);
    if (!Number.isInteger(numericDoctorId) || numericDoctorId <= 0) {
      return res.status(400).json({ error: "Valid doctorId is required" });
    }
    if (typeof date !== "string" || Number.isNaN(new Date(date).getTime())) {
      return res.status(400).json({ error: "Valid appointment date is required" });
    }
    if (typeof time !== "string" || !time.trim() || time.length > 30) {
      return res.status(400).json({ error: "Valid appointment time is required" });
    }

    // Validate that appointment date/time is not in the past
    const check = validateAppointmentDateTime(date, time);
    if (!check.valid) {
      return res.status(400).json({ error: check.error });
    }

    const normalizedTime = normalizeTimeTo24Hour(time);

    // get logged-in user id from headers
    const userId = Number(req.user?.id);
    if (!userId || isNaN(userId)) {
      return res.status(401).json({ error: "Unauthorized. Valid user session required." });
    }

    const patient = await prisma.patient.findUnique({
      where: { userId }
    });

    if (!patient) {
      return res.status(404).json({ error: "Patient not found" });
    }

    if (patient.userId !== userId) {
      return res.status(403).json({ error: "Access denied" });
    }

    if (req.body.patientId !== undefined && Number(req.body.patientId) !== patient.id) {
      return res.status(403).json({ error: "Access denied: You can only book appointments for yourself" });
    }

    // Verify doctor exists and validate against their OPD / Hospital timing
    const doctor = await prisma.doctor.findUnique({
      where: { id: Number(doctorId) },
      include: { orgMemberships: { select: { status: true } } },
    });

    if (!doctor) {
      return res.status(404).json({ error: "Doctor not found" });
    }

    if (
      doctor.orgMemberships?.length > 0 &&
      !doctor.orgMemberships.some((m) => m.status === "APPROVED")
    ) {
      return res.status(403).json({
        error: "This doctor's clinic membership is pending Organization Admin approval and cannot accept appointments yet.",
      });
    }

    const opdCheck = await validateAgainstOpdSchedule(prisma, {
      doctorId: Number(doctorId),
      date,
      time,
      bookingType: "ONLINE",
    });
    if (!opdCheck.valid) {
      return res.status(opdCheck.status || 400).json({ error: opdCheck.error });
    }

    if (!opdCheck.hasOpdSchedules && doctor.timing && doctor.timing !== "N/A" && time) {
      const withinTiming = isTimeWithinDoctorTiming(time, doctor.timing);
      if (!withinTiming) {
        return res.status(400).json({
          error: `Selected time (${time}) is outside Dr. ${doctor.name}'s OPD timing (${doctor.timing}). Please select a time within their working hours.`,
        });
      }
    }

    const dayStart = new Date(date);
    dayStart.setUTCHours(0, 0, 0, 0);
    const dayEnd = new Date(date);
    dayEnd.setUTCHours(23, 59, 59, 999);

    const bookingResult = await prisma.$transaction(async (tx) => {
      if (req.bookingSource === "AI_CHATBOT") {
        const chatbotBookingToday = await tx.appointment.findFirst({
          where: {
            patientId: patient.id,
            bookingSource: "AI_CHATBOT",
            status: { not: "CANCELLED" },
            OR: [
              { date: new Date(date) },
              { date: { gte: dayStart, lte: dayEnd } },
            ],
          },
          select: { id: true },
        });
        if (chatbotBookingToday) {
          return {
            conflict: true,
            error: "You can book a maximum of one appointment per day through the AI chatbot.",
          };
        }
      }

      // Check if THIS patient already booked this doctor at the same date & time (active appointment)
      const patientExisting = await tx.appointment.findFirst({
        where: {
          patientId: patient.id,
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

      if (patientExisting) {
        return {
          conflict: true,
          error: "You have already booked an appointment with this doctor at the selected date and time.",
        };
      }

      // Check if the DOCTOR's time slot is already taken by another active appointment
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
        return {
          conflict: true,
          error: "This time slot is already booked for this doctor. Please choose a different date or time.",
        };
      }

      const appointment = await tx.appointment.create({
        data: {
          patientId: patient.id,
          doctorId: Number(doctorId),
          date: new Date(date),
          time: normalizedTime || time,
          bookingSource: req.bookingSource || "DIRECT",
        },
      });

      return { conflict: false, appointment };
    }, { isolationLevel: "Serializable" });

    if (bookingResult.conflict) {
      return res.status(409).json({ error: bookingResult.error });
    }

    const appointment = bookingResult.appointment;

    res.status(201).json(appointment);

    // Process reminders immediately so patient and doctor don't wait for next cron tick
    processReminders().catch((e) => console.error("Immediate reminder trigger error:", e.message));

  } catch (error) {
    console.error("Book appointment error:", error?.message || "Unknown error");
    if (error?.code === "P2034") {
      return res.status(409).json({
        error: "Your booking could not be completed because another booking was made at the same time. Please refresh and try again.",
      });
    }
    res.status(500).json({ error: "Failed to book appointment" });
  }
};
// for booked doctor list for patient
export const getPatientAppointments = async (req, res) => {
  try {

    const userId = Number(req.user?.id);
    if (!userId || isNaN(userId)) {
      return res.status(401).json({ error: "Unauthorized. Valid user session required." });
    }

    const patient = await prisma.patient.findUnique({
      where: { userId }
    });

    if (!patient) {
      return res.status(404).json({ error: "Patient not found" });
    }

    if (patient.userId !== userId) {
      return res.status(403).json({ error: "Access denied" });
    }

    const appointments = await prisma.appointment.findMany({
      where: { patientId: patient.id },
      include: {
        doctor: {
          select: {
            id: true,
            name: true,
            specialty: true,
            mobile: true,
            experience: true,
            timing: true,
          },
        },
      },
      orderBy: {
        date: "desc",
      },
    });
    res.json(appointments);
  } catch (error) {
    console.error("Fetch patient appointments error:", error?.message || "Unknown error");
    res.status(500).json({ error: "Failed to fetch patient appointments" });
  }
}
