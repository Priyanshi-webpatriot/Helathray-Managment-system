import prisma from "../prisma/client.js";
import { idOrUuidWhere } from "../utils/resolveId.js";

// ===============================
// PATIENT REMINDERS
// ===============================
export const getPatientReminders = async (req, res) => {

    try {

        const userId = Number(req.headers.userid);

        const patient = await prisma.patient.findUnique({
            where: {
                userId,
            },
        });

        if (!patient) {

            return res.status(404).json({
                error: "Patient not found",
            });
        }

        const reminders = await prisma.reminder.findMany({

            where: {

                receiverType: "patient",

                receiverId: patient.id,
            },

            select: {
                id: true,
                message: true,
                createdAt: true,
                appointment: {
                    select: {
                        id: true,
                        date: true,
                        time: true,
                        doctor: {
                            select: {
                                id: true,
                                name: true,
                            },
                        },
                    },
                },
            },

            orderBy: {
                createdAt: "desc",
            },
        });

        res.json(reminders);

    } catch (error) {

        console.log(error);

        res.status(500).json({
            error: "Failed to fetch patient reminders",
        });
    }
};


// ===============================
// DOCTOR REMINDERS
// ===============================
export const getDoctorReminders = async (req, res) => {

    try {

        const userId = Number(req.headers.userid);

        const doctor = await prisma.doctor.findUnique({
            where: {
                userId,
            },
        });

        if (!doctor) {

            return res.status(404).json({
                error: "Doctor not found",
            });
        }

        const reminders = await prisma.reminder.findMany({

            where: {

                receiverType: "doctor",

                receiverId: doctor.id,
            },

            select: {
                id: true,
                message: true,
                createdAt: true,
                appointment: {
                    select: {
                        id: true,
                        date: true,
                        time: true,
                        patient: {
                            select: {
                                id: true,
                                name: true,
                            },
                        },
                    },
                },
            },

            orderBy: {
                createdAt: "desc",
            },
        });

        res.json(reminders);

    } catch (error) {
        console.log("Error in getDoctorReminders:", error);
        res.status(500).json({
            error: "Failed to fetch doctor reminders",
        });
    }
};

// ===============================
// DELETE REMINDER
// ===============================
export const deleteReminder = async (req, res) => {
    try {
        const { id } = req.params;
        const whereClause = idOrUuidWhere(id);
        if (!whereClause) {
            return res.status(400).json({ error: "Invalid reminder ID or UUID" });
        }
        await prisma.reminder.delete({
            where: whereClause,
        });
        res.json({ message: "Reminder deleted successfully" });
    } catch (error) {
        console.error("Delete reminder error:", error);
        res.status(500).json({ error: "Failed to delete reminder" });
    }
};