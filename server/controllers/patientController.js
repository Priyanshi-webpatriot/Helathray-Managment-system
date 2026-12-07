import prisma from "../prisma/client.js";
import bcrypt from "bcrypt"; 
import { encrypt, decrypt, decryptPatient, decryptPatientsList } from "../utils/cryptoUtil.js"; 
import { idOrUuidWhere } from "../utils/resolveId.js";
// create patient
export const createPatient = async (req, res) => {
  try {
    const callerRole = String(req.user?.role || "").toLowerCase();
    if (!["admin", "doctor"].includes(callerRole)) {
      return res.status(403).json({ error: "Access denied. Admin or doctor role required." });
    }

    const { name, age, gender, contact, email, password, bloodGroup, status, medicalNotes } = req.body;

    //required filed
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    if (typeof password !== "string" || password.length < 8 || !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
      return res.status(400).json({
        error: "Password must be at least 8 characters long and include uppercase, lowercase, a number, and a special character.",
      });
    }

    const ALLOWED_STATUSES = ["ACTIVE", "CRITICAL", "DISCHARGED"];
    const normalizedStatus = status ? String(status).trim().toUpperCase() : undefined;
    if (normalizedStatus && !ALLOWED_STATUSES.includes(normalizedStatus)) {
      return res.status(400).json({ error: "Invalid patient status" });
    }

    if (contact !== undefined && contact !== null && String(contact).trim() !== "" && !/^\d{10}$/.test(String(contact).trim())) {
      return res.status(400).json({ error: "Contact number must be exactly 10 digits." });
    }
    if (name !== undefined && (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 100)) {
      return res.status(400).json({ error: "Patient name must be between 2 and 100 characters." });
    }
    if (age !== undefined && age !== "" && (!Number.isInteger(Number(age)) || Number(age) < 0 || Number(age) > 150)) {
      return res.status(400).json({ error: "Age must be a whole number between 0 and 150." });
    }
    if (medicalNotes !== undefined && medicalNotes !== null && (typeof medicalNotes !== "string" || medicalNotes.length > 2000)) {
      return res.status(400).json({ error: "Medical notes must be a string within 2000 characters." });
    }

    //Check if user already exists
     const existingUser = await prisma.user.findUnique({
      where: { email }
    });

    if (existingUser) {
      return res.status(400).json({ error: "User already exists" });
    }

    //hash Password

    const hashedPassword = await bcrypt.hash(password, 10);

    //Create User

    const user = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        role: "patient",  
      }
    });

    const patient = await prisma.patient.create({
      data: {
        name,
        age: Number(age),
        gender,
        contact,
        bloodGroup: bloodGroup || null,
        status: normalizedStatus,
        userId: user.id,
        medicalNotes: medicalNotes ? encrypt(medicalNotes) : null,
      },
    });

    res.status(201).json({
      message: "Patient + User created successfully",
      patient: decryptPatient(patient),
    });
  } catch (error) {
    console.log("GET PATIENT ERROR:", error);
    res.status(500).json({ error: "Failed to create patient" });
  } 
};

// get patient
export const getPatients = async (req, res) => {
  try {
    const role = (req.user?.role || "").toLowerCase();
    const userId = Number(req.user?.id);

    let patients;

    // ADMIN → all patients
    if (role === "admin") {

      patients = await prisma.patient.findMany({
        include: {
          user: {
            select: {
              id: true,
              email: true,
              role: true,
            }
          }
        }
      });

    }

    // DOCTOR → only own patients
    else if (role === "doctor") {

      // find logged in doctor
      const doctor = await prisma.doctor.findUnique({
        where: { userId }
      });

      if (!doctor) {
        return res.status(404).json({
          error: "Doctor not found"
        });
      }
      
      patients = await prisma.patient.findMany({

        where: {
          appointments: {
            some: {
              doctorId: doctor.id
            }
          }
        },

        include: {
          user: {
            select: {
              id: true,
              email: true,
              role: true,
            }
          }
        }
      });

    }

    else {
      return res.status(403).json({
        error: "Unauthorized"
      });
    }

    res.json(decryptPatientsList(patients));

  } catch (error) {

    console.log(error);

    res.status(500).json({
      error: "Failed to fetch patients"
    });
  }
};
// update patient

export const updatePatient = async (req, res) => {
  try{
   const {id} = req.params;
   const whereClause = idOrUuidWhere(id);
   if (!whereClause) {
     return res.status(400).json({ error: "Invalid patient ID or UUID" });
   }
   const { name, age,gender,contact, email, bloodGroup, status, medicalNotes } = req.body;

   if (contact !== undefined && contact !== null && String(contact).trim() !== "" && !/^\d{10}$/.test(String(contact).trim())) {
     return res.status(400).json({ error: "Contact number must be exactly 10 digits." });
   }
   if (name !== undefined && (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 100)) {
     return res.status(400).json({ error: "Patient name must be between 2 and 100 characters." });
   }
   if (age !== undefined && age !== "" && (!Number.isInteger(Number(age)) || Number(age) < 0 || Number(age) > 150)) {
     return res.status(400).json({ error: "Age must be a whole number between 0 and 150." });
   }
   if (status !== undefined && status !== "" && !["ACTIVE", "CRITICAL", "DISCHARGED"].includes(String(status).trim().toUpperCase())) {
     return res.status(400).json({ error: "Invalid patient status." });
   }
   if (medicalNotes !== undefined && medicalNotes !== null && (typeof medicalNotes !== "string" || medicalNotes.length > 2000)) {
     return res.status(400).json({ error: "Medical notes must be a string within 2000 characters." });
   }

   //check if patient exist
    const existingPatient = await prisma.patient.findUnique({
      where: whereClause,
      include: { user: true }
    });

    if (!existingPatient) {
      return res.status(404).json({ error: "Patient not found" });
    }

    const callerRole = String(req.user?.role || "").toLowerCase();
    const callerUserId = Number(req.user?.id);
    let targetPatientId = existingPatient.id;
    if (callerRole === "doctor") {
      const callerDoctor = await prisma.doctor.findUnique({ where: { userId: callerUserId } });
      const hasAppt = callerDoctor
        ? await prisma.appointment.findFirst({
            where: { doctorId: callerDoctor.id, patientId: existingPatient.id },
            select: { id: true, patientId: true },
          })
        : null;
      if (!hasAppt) {
        return res.status(403).json({ error: "Access denied. You can only update patients you have appointments with." });
      }
      targetPatientId = hasAppt.patientId;
    } else if (callerRole !== "admin") {
      return res.status(403).json({ error: "Access denied. Admin or assigned doctor role required." });
    }

   const updatePatient = await prisma.patient.update ({
    where: { id: targetPatientId },
    data: {
      name,
      age: Number(age),
      gender,
      contact,
      bloodGroup: bloodGroup || null,
      status: status ? status.toUpperCase() : undefined,
      medicalNotes: medicalNotes !== undefined ? (medicalNotes ? encrypt(medicalNotes) : null) : existingPatient.medicalNotes,
    },    
   });
     // 3. Update linked user (only admin may change login email)
    const userUpdateData = {};
    if (name && typeof name === "string" && name.trim()) {
      userUpdateData.name = name.trim();
    }
    if (email && callerRole === "admin") {
      const normalizedEmail = String(email).trim().toLowerCase();
      if (normalizedEmail && normalizedEmail !== existingPatient.user.email) {
        const existingEmailUser = await prisma.user.findUnique({ where: { email: normalizedEmail } });
        if (existingEmailUser && existingEmailUser.id !== existingPatient.userId) {
          return res.status(400).json({ error: "Email is already in use by another account" });
        }
        userUpdateData.email = normalizedEmail;
      }
    }
    if (Object.keys(userUpdateData).length > 0) {
      await prisma.user.update({
        where: { id: existingPatient.userId },
        data: userUpdateData
      });
    }

   res.status(200).json(decryptPatient(updatePatient));
  }catch(error){
    res.status(500).json({ error: "Failed to update patient" });
  }
};

//delete patient

export const deletePatient = async (req, res) => {
  try {
    if (String(req.user?.role || "").toLowerCase() !== "admin") {
      return res.status(403).json({ error: "Access denied. Admin role required." });
    }
    const { id } = req.params;
    const whereClause = idOrUuidWhere(id);
    if (!whereClause) {
      return res.status(400).json({ error: "Invalid patient ID or UUID" });
    }

    //  Find patient with user
    const patient = await prisma.patient.findUnique({
      where: whereClause,
      include: { user: true }
    });

    if (!patient) {
      return res.status(404).json({ error: "Patient not found" });
    }

    //  Delete patient
    await prisma.patient.delete({
      where: { id: patient.id }
    });

    //  Delete linked user
    if (patient.userId) {
      await prisma.user.delete({
        where: { id: patient.userId }
      });
    }

    res.status(200).json({ message: "Patient + User deleted successfully" });

  } catch (error) {
    console.log("DELETE ERROR:", error);
    res.status(500).json({ error: "Failed to delete patient" });
  }
};

// GET LOGGED IN PATIENT PROFILE

export const getPatientProfile = async (req, res) => {
  try {

    const userId = Number(req.user?.id);
    if (!userId || isNaN(userId)) {
      return res.status(401).json({ error: "Unauthorized. Valid user session required." });
    }

    const patient = await prisma.patient.findUnique({
      where: {
        userId
      },

      include: {
        user: {
          select: {
            email: true,
            role: true
          }
        }
      }
    });

    if (!patient) {
      return res.status(404).json({
        error: "Patient not found"
      });
    }

    res.status(200).json(decryptPatient(patient));

  } catch (error) {

    console.log(error);

    res.status(500).json({
      error: "Failed to fetch profile"
    });

  }
};

// UPDATE LOGGED IN PATIENT PROFILE
export const updatePatientProfile = async (req, res) => {
  try {
    const userId = Number(req.user?.id);
    if (!userId || isNaN(userId)) {
      return res.status(401).json({ error: "Unauthorized. Valid user session required." });
    }
    const { name, age, gender, contact, bloodGroup, medicalNotes } = req.body;

    if (name !== undefined && name !== "" && (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 100)) {
      return res.status(400).json({ error: "Name must be between 2 and 100 characters." });
    }
    if (age !== undefined && age !== "" && (!Number.isInteger(Number(age)) || Number(age) < 0 || Number(age) > 150)) {
      return res.status(400).json({ error: "Age must be a whole number between 0 and 150." });
    }
    if (gender !== undefined && gender !== "" && !["Male", "Female", "Other"].includes(String(gender).trim())) {
      return res.status(400).json({ error: "Gender must be Male, Female, or Other." });
    }
    if (bloodGroup !== undefined && bloodGroup !== null && bloodGroup !== "" && !["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"].includes(String(bloodGroup).trim().toUpperCase())) {
      return res.status(400).json({ error: "Invalid blood group." });
    }
    if (medicalNotes !== undefined && medicalNotes !== null && (typeof medicalNotes !== "string" || medicalNotes.length > 2000)) {
      return res.status(400).json({ error: "Medical notes must be within 2000 characters." });
    }
    if (contact !== undefined && contact !== null && String(contact).trim() !== "" && !/^\d{10}$/.test(String(contact).trim())) {
      return res.status(400).json({ error: "Contact number must be exactly 10 digits." });
    }
    if (name !== undefined && (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 100)) {
      return res.status(400).json({ error: "Patient name must be between 2 and 100 characters." });
    }
    if (age !== undefined && age !== "" && (!Number.isInteger(Number(age)) || Number(age) < 0 || Number(age) > 150)) {
      return res.status(400).json({ error: "Age must be a whole number between 0 and 150." });
    }
    if (medicalNotes !== undefined && medicalNotes !== null && (typeof medicalNotes !== "string" || medicalNotes.length > 2000)) {
      return res.status(400).json({ error: "Medical notes must be a string within 2000 characters." });
    }

    const existingPatient = await prisma.patient.findUnique({
      where: { userId },
      include: { user: true }
    });

    if (!existingPatient) {
      return res.status(404).json({ error: "Patient record not found" });
    }

    const updated = await prisma.patient.update({
      where: { userId },
      data: {
        name: name !== undefined && name !== "" ? name : existingPatient.name,
        age: age !== undefined && age !== "" ? Number(age) : existingPatient.age,
        gender: gender !== undefined && gender !== "" ? gender : existingPatient.gender,
        contact: contact !== undefined && contact !== "" ? contact : existingPatient.contact,
        bloodGroup: bloodGroup !== undefined ? (bloodGroup || null) : existingPatient.bloodGroup,
        medicalNotes: medicalNotes !== undefined ? (medicalNotes ? encrypt(medicalNotes) : null) : existingPatient.medicalNotes,
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            role: true
          }
        }
      }
    });

    // Also update User.name if name changed
    if (name && name.trim()) {
      await prisma.user.update({
        where: { id: userId },
        data: { name: name.trim() }
      });
    }

    res.status(200).json(decryptPatient(updated));
  } catch (error) {
    console.error("UPDATE PATIENT PROFILE ERROR:", error);
    res.status(500).json({ error: "Failed to update profile" });
  }
};