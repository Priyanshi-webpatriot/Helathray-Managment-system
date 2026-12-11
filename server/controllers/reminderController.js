import prisma from "../prisma/client.js";
import { idOrUuidWhere } from "../utils/resolveId.js";
import { decrypt } from "../utils/cryptoUtil.js";

// ===============================
// PATIENT REMINDERS
// ===============================
export const getPatientReminders = async (req, res) => {

    try {

        const userId = Number(req.user?.id);
        if (!userId || isNaN(userId)) {
            return res.status(401).json({ error: "Unauthorized. Valid user session required." });
        }
        const role = (req.user?.role || "").toLowerCase();
        if (!["patient", "admin"].includes(role)) {
            return res.status(403).json({ error: "Access denied. Patient or admin role required." });
        }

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

        res.json(
            reminders.map((r) => ({
                ...r,
                message: decrypt(r.message),
            }))
        );

    } catch (error) {

        console.error("Error in getPatientReminders:", error?.message || "Unknown error");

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

        const userId = Number(req.user?.id);
        if (!userId || isNaN(userId)) {
            return res.status(401).json({ error: "Unauthorized. Valid user session required." });
        }
        const role = (req.user?.role || "").toLowerCase();
        if (!["doctor", "admin"].includes(role)) {
            return res.status(403).json({ error: "Access denied. Doctor or admin role required." });
        }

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

        res.json(
            reminders.map((r) => ({
                ...r,
                message: decrypt(r.message),
            }))
        );

    } catch (error) {
        console.error("Error in getDoctorReminders:", error?.message || "Unknown error");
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
        const userId = Number(req.user?.id);
        if (!userId || isNaN(userId)) {
            return res.status(401).json({ error: "Unauthorized. Valid user session required." });
        }
        const role = (req.user?.role || "").toLowerCase();

        const { id } = req.params;
        const whereClause = idOrUuidWhere(id);
        if (!whereClause) {
            return res.status(400).json({ error: "Invalid reminder ID or UUID" });
        }

        if (role !== "admin") {
            if (!["patient", "doctor"].includes(role)) {
                return res.status(403).json({ error: "Access denied." });
            }
            const owner = role === "patient"
                ? await prisma.patient.findUnique({ where: { userId }, select: { id: true } })
                : await prisma.doctor.findUnique({ where: { userId }, select: { id: true } });
            if (!owner) {
                return res.status(403).json({ error: "Access denied." });
            }
            const scopedReminder = await prisma.reminder.findFirst({
                where: {
                    ...whereClause,
                    receiverType: role,
                    receiverId: owner.id,
                },
            });
            if (!scopedReminder) {
                return res.status(403).json({ error: "Access denied. You can only delete your own reminders." });
            }
            await prisma.reminder.delete({ where: { id: scopedReminder.id } });
            return res.json({ message: "Reminder deleted successfully" });
        }

        const reminder = await prisma.reminder.findUnique({
            where: whereClause,
        });
        if (!reminder) {
            return res.status(404).json({ error: "Reminder not found" });
        }

        await prisma.reminder.delete({
            where: { id: reminder.id },
        });
        res.json({ message: "Reminder deleted successfully" });
    } catch (error) {
        console.error("Delete reminder error:", error?.message || "Unknown error");
        res.status(500).json({ error: "Failed to delete reminder" });
    }
};