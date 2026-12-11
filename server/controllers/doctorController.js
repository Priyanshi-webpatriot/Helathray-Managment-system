import prisma from "../prisma/client.js";
import bcrypt from "bcrypt";
import { idOrUuidWhere, isUuid } from "../utils/resolveId.js";
import { validatePhoneNumber } from "../utils/phoneValidator.js";
import { validateProfileTextFields } from "../utils/profileTextValidation.js";

// Create doctor
export const createDoctor = async (req, res) => {
  try {
    const { name, specialty, experience, mobile, email, password, clinicName, city, state, address, timing, rating, image } = req.body;

    const textError = validateProfileTextFields(
      { name, specialty, clinicName, city, state },
      [["name", { required: true }], ["specialty"], ["clinicName"], ["city"], ["state"]]
    );
    if (textError) return res.status(400).json({ error: textError });

    const mobileCheck = validatePhoneNumber(mobile);
    if (!mobileCheck.valid) {
      return res.status(400).json({ error: mobileCheck.error });
    }
    if (experience !== undefined && experience !== null && String(experience).trim() !== "" && String(experience).trim() !== "N/A" && !/^\d{1,2}(\.\d+)?$/.test(String(experience).trim())) {
      return res.status(400).json({ error: "Experience (years) must be max 2 digits (e.g. 12 or 0.5)." });
    }

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password required" });
    }
    const hashedPassword = await bcrypt.hash(password, 10);
    const cleanOpt = (val) =>
      val !== undefined && val !== null && String(val).trim() !== "" ? String(val).trim() : "N/A";

    // Create user first
    const user = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        role: "doctor",
      },
    });
    const doctor = await prisma.doctor.create({
      data: {
        name,
        specialty: cleanOpt(specialty),
        userId: user.id,
        experience: cleanOpt(experience),
        mobile: cleanOpt(mobile),
        clinicName: cleanOpt(clinicName),
        city: cleanOpt(city),
        state: cleanOpt(state),
        address: cleanOpt(address),
        timing: cleanOpt(timing),
        rating: rating ? parseFloat(rating) : 4.8,
        image: image || null
      },
    });

    res.status(201).json(doctor);
  } catch (error) {
    console.log(error);
    res.status(500).json({ error: "Failed to create doctor" });
  }
};

const doctorSafeSelect = {
  id: true,
  uuid: true,
  name: true,
  specialty: true,
  experience: true,
  mobile: true,
  clinicName: true,
  city: true,
  state: true,
  address: true,
  timing: true,
  image: true,
  userId: true,
  user: {
    select: {
      id: true,
      uuid: true,
      name: true,
      role: true
    }
  }
};

const format24To12 = (hhmm = "") => {
  const [hStr, mStr] = String(hhmm).split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const ampm = h >= 12 ? "PM" : "AM";
  const dispH = h % 12 || 12;
  return `${String(dispH).padStart(2, "0")}:${String(m).padStart(2, "0")} ${ampm}`;
};

const summarizeOpdSchedules = (schedules = []) => {
  if (!Array.isArray(schedules) || schedules.length === 0) return null;
  if (schedules.length === 1 && schedules[0].dayOfWeek === "ALL") {
    return `${format24To12(schedules[0].startTime)} - ${format24To12(schedules[0].endTime)}`;
  }
  return schedules
    .slice(0, 3)
    .map((s) => `${s.dayOfWeek === "ALL" ? "Daily" : s.dayOfWeek}: ${format24To12(s.startTime)}–${format24To12(s.endTime)}`)
    .join(" | ") + (schedules.length > 3 ? ` (+${schedules.length - 3} more)` : "");
};

// Get all doctors from database dynamically
export const getDoctors = async (req, res) => {
  try {
    const isAdmin = String(req.user?.role || "").toLowerCase() === "admin";
    const selectFields = isAdmin
      ? {
          ...doctorSafeSelect,
          user: {
            select: {
              ...doctorSafeSelect.user.select,
              email: true,
            },
          },
        }
      : doctorSafeSelect;

    const [doctors, activeSchedules, allMemberships] = await Promise.all([
      prisma.doctor.findMany({ select: selectFields }),
      prisma.opdSchedule.findMany({
        where: { isActive: true, allowOnline: true },
        orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
      }),
      prisma.organizationMember.findMany({
        select: { doctorId: true, organizationId: true, departmentId: true, status: true },
      }),
    ]);

    const approvedMembers = allMemberships.filter((m) => m.status === "APPROVED");
    const unapprovedDoctorIds = new Set(
      allMemberships
        .filter((m) => m.status !== "APPROVED")
        .map((m) => m.doctorId)
        .filter((id) => !approvedMembers.some((am) => am.doctorId === id))
    );

    const memberDeptMap = new Map(
      approvedMembers.filter((m) => m.departmentId).map((m) => [m.doctorId, m])
    );

    const enriched = doctors
      .filter((doc) => isAdmin || !unapprovedDoctorIds.has(doc.id))
      .map((doc) => {
      const directSchedules = activeSchedules.filter((s) => s.doctorId === doc.id);
      let effectiveSchedules = directSchedules;
      if (effectiveSchedules.length === 0) {
        const mem = memberDeptMap.get(doc.id);
        if (mem?.departmentId) {
          effectiveSchedules = activeSchedules.filter(
            (s) => s.doctorId === null && s.organizationId === mem.organizationId && s.departmentId === mem.departmentId
          );
        }
      }
      const computedTiming = summarizeOpdSchedules(effectiveSchedules);
      return {
        ...doc,
        timing: computedTiming || doc.timing || "N/A",
      };
    });

    res.status(200).json(enriched);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to fetch doctors" });
  }
};

// Get single doctor profile by userId or id (with robust fallback & auto-healing)
export const getDoctorProfile = async (req, res) => {
  try {
    const { userId } = req.params;
    const numId = Number(userId);
    const headerUserId = Number(req.user?.id);
    const callerRole = String(req.user?.role || "").toLowerCase();

    if (!headerUserId || isNaN(headerUserId) || !["admin", "doctor"].includes(callerRole)) {
      return res.status(403).json({ error: "Access denied. Doctor or admin role required." });
    }

    let doctor = null;

    if (callerRole !== "admin") {
      doctor = await prisma.doctor.findUnique({
        where: { userId: headerUserId },
        select: doctorSafeSelect,
      });
      if (doctor && userId) {
        const cleanParam = userId.trim();
        const matchesOwn =
          (!isNaN(numId) && (numId === headerUserId || numId === doctor.id)) ||
          (isUuid(cleanParam) && (cleanParam === doctor.uuid || cleanParam === doctor.user?.uuid));
        if (!matchesOwn) {
          return res.status(403).json({ error: "Access denied. You can only view your own doctor profile." });
        }
      }
    } else if (isUuid(userId)) {
      const cleanUuid = userId.trim();
      doctor = await prisma.doctor.findFirst({
        where: {
          OR: [
            { uuid: cleanUuid },
            { user: { uuid: cleanUuid } }
          ]
        },
        select: doctorSafeSelect
      });
    } else if (!isNaN(numId) && numId > 0) {
      doctor = await prisma.doctor.findFirst({
        where: {
          OR: [
            { userId: numId },
            { id: numId }
          ]
        },
        select: doctorSafeSelect
      });
    }

    if (!doctor && callerRole === "admin" && !isNaN(headerUserId) && headerUserId > 0) {
      doctor = await prisma.doctor.findFirst({
        where: {
          OR: [
            { userId: headerUserId },
            { id: headerUserId }
          ]
        },
        select: doctorSafeSelect
      });
    }

    // Auto-heal: If doctor record doesn't exist yet, check if User exists safely
    if (!doctor) {
      const targetUserId = callerRole === "admin" && !isNaN(numId) && numId > 0 ? numId : headerUserId;
      if (targetUserId) {
        try {
          const existingUser = await prisma.user.findUnique({
            where: { id: targetUserId }
          });

          if (existingUser && existingUser.role === "doctor") {
            doctor = await prisma.doctor.create({
              data: {
                name: existingUser.name,
                specialty: "N/A",
                experience: "N/A",
                mobile: "N/A",
                clinicName: "N/A",
                city: "N/A",
                state: "N/A",
                address: "N/A",
                timing: "N/A",
                userId: existingUser.id
              },
              select: doctorSafeSelect
            });
          }
        } catch (createErr) {
          console.warn("[getDoctorProfile] Safe auto-create warning:", createErr.message);
        }
      }
    }

    if (!doctor) {
      return res.status(404).json({ error: "Doctor profile not found in database" });
    }

    if (callerRole !== "admin" && doctor.userId !== headerUserId) {
      return res.status(403).json({ error: "Access denied. You can only view your own doctor profile." });
    }

    res.status(200).json(doctor);
  } catch (error) {
    console.error("Failed to fetch doctor profile:", error);
    res.status(500).json({ error: "Failed to fetch doctor profile" });
  }
};

//update doctor
export const updateDoctor = async (req, res) => {
  try {
    const { id } = req.params;
    const numId = Number(id);
    const { name, specialty, experience, mobile, email, password, clinicName, city, state, address, timing, rating, image } = req.body;

    const textError = validateProfileTextFields(
      { name, specialty, clinicName, city, state },
      [["name"], ["specialty"], ["clinicName"], ["city"], ["state"]]
    );
    if (textError) return res.status(400).json({ error: textError });

    const mobileCheck = validatePhoneNumber(mobile);
    if (!mobileCheck.valid) {
      return res.status(400).json({ error: mobileCheck.error });
    }
    if (experience !== undefined && experience !== null && String(experience).trim() !== "" && String(experience).trim() !== "N/A" && !/^\d{1,2}(\.\d+)?$/.test(String(experience).trim())) {
      return res.status(400).json({ error: "Experience (years) must be max 2 digits (e.g. 12 or 0.5)." });
    }

    const callerRole = String(req.user?.role || "").toLowerCase();
    const callerUserId = Number(req.user?.id);

    let doctor = null;
    if (callerRole !== "admin") {
      // Always scope non-admin updates directly to the authenticated doctor's userId
      // to avoid id vs userId collisions in OR queries.
      doctor = await prisma.doctor.findUnique({
        where: { userId: callerUserId },
        include: { user: { select: { uuid: true } } },
      });
      if (!doctor) {
        return res.status(404).json({ error: "Doctor not found" });
      }
      const cleanParam = String(id || "").trim();
      const matchesOwn =
        (!isNaN(numId) && (numId === doctor.id || numId === doctor.userId)) ||
        (isUuid(cleanParam) && (cleanParam === doctor.uuid || cleanParam === doctor.user?.uuid));
      if (!matchesOwn) {
        return res.status(403).json({ error: "Access denied. You can only update your own doctor profile." });
      }
    } else {
      doctor = await prisma.doctor.findFirst({
        where: isUuid(id)
          ? { OR: [{ uuid: id.trim() }, { user: { uuid: id.trim() } }] }
          : { id: numId },
      });
      if (!doctor && !isNaN(numId)) {
        doctor = await prisma.doctor.findFirst({ where: { userId: numId } });
      }
      if (!doctor) {
        return res.status(404).json({ error: "Doctor not found" });
      }
    }

    const cleanOpt = (val) =>
      val !== undefined && val !== null && String(val).trim() !== "" ? String(val).trim() : "N/A";

    const updatedData = {
      name: name ? String(name).trim() : doctor.name,
      specialty: specialty !== undefined ? cleanOpt(specialty) : doctor.specialty,
      experience: experience !== undefined ? cleanOpt(experience) : doctor.experience,
      mobile: mobile !== undefined ? cleanOpt(mobile) : doctor.mobile,
    };
    if (clinicName !== undefined) updatedData.clinicName = cleanOpt(clinicName);
    if (city !== undefined) updatedData.city = cleanOpt(city);
    if (state !== undefined) updatedData.state = cleanOpt(state);
    if (address !== undefined) updatedData.address = cleanOpt(address);
    if (timing !== undefined) updatedData.timing = cleanOpt(timing);
    if (rating !== undefined) updatedData.rating = parseFloat(rating);
    if (image !== undefined) updatedData.image = image;

    const updateDoctorRes = await prisma.doctor.update({
      where: { id: doctor.id },
      data: updatedData,
    });

    // prepare user update safely
    const userData = {};
    if (name && String(name).trim()) {
      userData.name = String(name).trim();
    }
    if (email && String(email).trim()) {
      userData.email = String(email).trim().toLowerCase();
    }
    if (password) {
      userData.password = await bcrypt.hash(password, 10);
    }

    if (doctor.userId && Object.keys(userData).length > 0) {
      await prisma.user.update({
        where: { id: doctor.userId },
        data: userData,
      });
    }

    res.status(200).json(updateDoctorRes);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to update doctor" });
  }
};

//delete doctor

export const deleteDoctor = async (req, res) => {
  try {
    if (String(req.user?.role || "").toLowerCase() !== "admin") {
      return res.status(403).json({ error: "Access denied. Admin role required." });
    }
    const { id } = req.params;
    const whereClause = idOrUuidWhere(id);
    if (!whereClause) {
      return res.status(400).json({ error: "Invalid doctor ID or UUID" });
    }

    //  Find doctor FIRST
    const doctor = await prisma.doctor.findUnique({
      where: whereClause,
    });

    if (!doctor) {
      return res.status(404).json({ error: "Doctor not found" });
    }

    const callerRole = String(req.user?.role || "").toLowerCase();
    const callerUserId = Number(req.user?.id);
    if (callerRole !== "admin" && doctor.userId !== callerUserId) {
      return res.status(403).json({ error: "Access denied. You can only update your own doctor profile." });
    }

    //  Delete doctor
    await prisma.doctor.delete({
      where: { id: doctor.id },
    });

    //  Delete user
    if (doctor.userId) {
      await prisma.user.delete({
        where: { id: doctor.userId },
      });
    }

    res.status(200).json({ message: "Doctor deleted successfully" });

  } catch (error) {
    console.log(error);
    res.status(500).json({ error: "Failed to delete doctor" });
  }
};
