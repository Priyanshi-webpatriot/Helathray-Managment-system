import cron from "node-cron";
import prisma from "../prisma/client.js";
import axios from "axios";
import { sendEmail } from "./sendEmail.js";
import { encrypt } from "./cryptoUtil.js";
import {
    getAppointmentDateTimes,
    buildIcsCalendarEvent,
    buildGoogleCalendarLink,
} from "./calendarInvite.js";

// Prevent overlapping executions
let isProcessing = false;
// Set to prevent duplicate concurrent processing for the exact same reminder
const activeProcessingKeys = new Set();

/**
 * Process pending reminders for all appointments
 */
export const processReminders = async () => {
    if (isProcessing) {
        console.log("⏳ [Reminder Processor] Already running, skipping concurrent run...");
        return;
    }

    isProcessing = true;

    try {
        console.log("[Reminder Processor] Checking appointments for reminders...");

        const appointments = await prisma.appointment.findMany({
            where: {
                status: { not: "CANCELLED" },
                OR: [
                    { patientReminderSent: false },
                    { doctorReminderSent: false },
                    { patientSameDayEmailSent: false },
                ],
            },
            include: {
                patient: {
                    include: {
                        user: true,
                    },
                },
                doctor: {
                    include: {
                        user: true,
                    },
                },
            },
        });

        const now = new Date();
        const todayDateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

        for (const appointment of appointments) {
            const appointmentDateStr = appointment.date instanceof Date
                ? appointment.date.toISOString().split("T")[0]
                : String(appointment.date || "Scheduled Date");

            // ====================================
            // 1. PATIENT REMINDER CHECK
            // ====================================
            const patientKey = `${appointment.id}-patient`;

            if (!appointment.patientReminderSent && !activeProcessingKeys.has(patientKey)) {
                activeProcessingKeys.add(patientKey);

                try {
                    // Mark as processed on Appointment so it will NEVER be re-created if deleted
                    await prisma.appointment.update({
                        where: { id: appointment.id },
                        data: { patientReminderSent: true },
                    });

                    const existingPatientReminder = await prisma.reminder.findFirst({
                        where: {
                            appointmentId: appointment.id,
                            receiverType: "patient",
                        },
                    });

                    if (!existingPatientReminder && appointment.patient) {
                        const patientName = appointment.patient?.name || "Patient";
                        const doctorName = appointment.doctor?.name || "Doctor";
                        const specialty = appointment.doctor?.specialty || "General Healthcare";
                        const time = appointment.time || "Scheduled Time";

                        let patientMessage = `Hi ${patientName}, reminder for your appointment with Dr. ${doctorName.replace(/^Dr\.\s*/i, "")} (${specialty}) on ${appointmentDateStr} at ${time}.`;

                        // Try generating customized AI reminder
                        if (process.env.GEMINI_API_KEY) {
                            try {
                                const aiResponse = await axios.post(
                                    "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
                                    {
                                        model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
                                        messages: [
                                            {
                                                role: "system",
                                                content: "You are a hospital reminder AI. Generate a concise, friendly appointment reminder for the patient. Maximum 25 words.",
                                            },
                                            {
                                                role: "user",
                                                content: `Patient: ${patientName}, Doctor: ${doctorName}, Specialty: ${specialty}, Date: ${appointmentDateStr}, Time: ${time}`,
                                            },
                                        ],
                                    },
                                    {
                                        headers: {
                                            Authorization: `Bearer ${process.env.GEMINI_API_KEY}`,
                                            "Content-Type": "application/json",
                                        },
                                        timeout: 4000,
                                    }
                                );
                                const aiText = aiResponse.data?.choices?.[0]?.message?.content?.trim();
                                if (aiText) patientMessage = aiText;
                            } catch (e) {
                                // Graceful fallback to default structured message
                            }
                        }

                        // Create the in-app reminder in DB first
                        const created = await prisma.reminder.create({
                            data: {
                                appointmentId: appointment.id,
                                message: encrypt(patientMessage),
                                receiverType: "patient",
                                receiverId: appointment.patient.id,
                                sent: false,
                            },
                        });

                        // Dispatch email notification if patient email is present
                        const patientEmail = appointment.patient?.user?.email;
                        if (patientEmail) {
                            // Generate Calendar Invite (.ics) and 1-Click Google Calendar Link (PATIENTS ONLY)
                            const clinicName = appointment.doctor?.clinicName || "CareScribe Clinic";
                            const clinicLocation = appointment.doctor?.address || appointment.doctor?.city || "Consultation Clinic";
                            const fullLocation = `${clinicName}, ${clinicLocation}`;

                            const { startDate, endDate } = getAppointmentDateTimes(
                                appointment.date,
                                time,
                                30
                            );

                            const icsContent = buildIcsCalendarEvent({
                                appointmentId: appointment.id,
                                title: `Medical Consultation with Dr. ${doctorName.replace(/^Dr\.\s*/i, "")} (${specialty})`,
                                description: `In-clinic doctor consultation.\nDoctor: Dr. ${doctorName.replace(/^Dr\.\s*/i, "")}\nSpecialty: ${specialty}\nClinic: ${fullLocation}\nTime: ${time}\nStatus: Confirmed.\nPlease arrive 10 minutes prior to scheduled time.`,
                                location: fullLocation,
                                startDate,
                                endDate,
                                organizerName: "CareScribe",
                                organizerEmail: process.env.EMAIL_USER,
                                attendeeName: patientName,
                                attendeeEmail: patientEmail,
                            });

                            const googleCalendarUrl = buildGoogleCalendarLink({
                                title: `Doctor Appointment - Dr. ${doctorName.replace(/^Dr\.\s*/i, "")} (${specialty})`,
                                description: `In-clinic doctor consultation scheduled via CareScribe.\nDoctor: Dr. ${doctorName.replace(/^Dr\.\s*/i, "")}\nSpecialty: ${specialty}\nClinic: ${fullLocation}\nTime: ${time}`,
                                location: fullLocation,
                                startDate,
                                endDate,
                            });

                            const isSent = await sendEmail({
                                to: patientEmail,
                                subject: "Appointment Reminder - CareScribe",
                                text: patientMessage,
                                recipientName: patientName,
                                role: "patient",
                                details: {
                                    "Patient Name": patientName,
                                    "Doctor": `Dr. ${doctorName.replace(/^Dr\.\s*/i, "")}`,
                                    "Specialty / Dept": specialty,
                                    "Appointment Date": appointmentDateStr,
                                    "Appointment Time": time,
                                    "Clinic / Hospital": clinicName,
                                    "Location": clinicLocation,
                                    "Status": "Confirmed",
                                },
                                googleCalendarUrl,
                                icsContent,
                            });

                            if (isSent) {
                                await prisma.reminder.update({
                                    where: { id: created.id },
                                    data: { sent: true },
                                });
                            }
                        }

                        console.log(`✅ [Reminder] Created patient reminder for appointment #${appointment.id}`);
                    }
                } catch (err) {
                    console.error(`❌ [Reminder] Patient error for appointment #${appointment.id}:`, err.message);
                } finally {
                    activeProcessingKeys.delete(patientKey);
                }
            }

            // ====================================
            // 2. DOCTOR REMINDER CHECK
            // ====================================
            const doctorKey = `${appointment.id}-doctor`;

            if (!appointment.doctorReminderSent && !activeProcessingKeys.has(doctorKey)) {
                activeProcessingKeys.add(doctorKey);

                try {
                    // Mark as processed on Appointment so it will NEVER be re-created if deleted
                    await prisma.appointment.update({
                        where: { id: appointment.id },
                        data: { doctorReminderSent: true },
                    });

                    const existingDoctorReminder = await prisma.reminder.findFirst({
                        where: {
                            appointmentId: appointment.id,
                            receiverType: "doctor",
                        },
                    });

                    if (!existingDoctorReminder && appointment.doctor) {
                        const patientName = appointment.patient?.name || "Patient";
                        const doctorName = appointment.doctor?.name || "Doctor";
                        const time = appointment.time || "Scheduled Time";

                        let doctorMessage = `Dr. ${doctorName.replace(/^Dr\.\s*/i, "")}, reminder: You have an appointment with patient ${patientName} on ${appointmentDateStr} at ${time}.`;

                        // Try generating customized AI reminder
                        if (process.env.GEMINI_API_KEY) {
                            try {
                                const aiResponse = await axios.post(
                                    "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
                                    {
                                        model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
                                        messages: [
                                            {
                                                role: "system",
                                                content: "You are a hospital assistant AI. Generate a short, professional appointment reminder for the doctor. Maximum 25 words.",
                                            },
                                            {
                                                role: "user",
                                                content: `Doctor: ${doctorName}, Patient: ${patientName}, Date: ${appointmentDateStr}, Time: ${time}`,
                                            },
                                        ],
                                    },
                                    {
                                        headers: {
                                            Authorization: `Bearer ${process.env.GEMINI_API_KEY}`,
                                            "Content-Type": "application/json",
                                        },
                                        timeout: 4000,
                                    }
                                );
                                const aiText = aiResponse.data?.choices?.[0]?.message?.content?.trim();
                                if (aiText) doctorMessage = aiText;
                            } catch (e) {
                                // Graceful fallback
                            }
                        }

                        // Create the in-app reminder in DB first
                        const created = await prisma.reminder.create({
                            data: {
                                appointmentId: appointment.id,
                                message: encrypt(doctorMessage),
                                receiverType: "doctor",
                                receiverId: appointment.doctor.id,
                                sent: false,
                            },
                        });

                        // Dispatch email notification if doctor email is present
                        const doctorEmail = appointment.doctor?.user?.email;
                        if (doctorEmail) {
                            const isSent = await sendEmail({
                                to: doctorEmail,
                                subject: "Patient Appointment Reminder - CareScribe",
                                text: doctorMessage,
                                recipientName: `Dr. ${doctorName.replace(/^Dr\.\s*/i, "")}`,
                                role: "doctor",
                                details: {
                                    "Doctor Name": `Dr. ${doctorName.replace(/^Dr\.\s*/i, "")}`,
                                    "Patient Name": patientName,
                                    "Specialty": appointment.doctor?.specialty || "General Healthcare",
                                    "Appointment Date": appointmentDateStr,
                                    "Appointment Time": time,
                                    "Status": "Scheduled",
                                },
                            });

                            if (isSent) {
                                await prisma.reminder.update({
                                    where: { id: created.id },
                                    data: { sent: true },
                                });
                            }
                        }

                        console.log(`✅ [Reminder] Created doctor reminder for appointment #${appointment.id}`);
                    }
                } catch (err) {
                    console.error(`❌ [Reminder] Doctor error for appointment #${appointment.id}:`, err.message);
                } finally {
                    activeProcessingKeys.delete(doctorKey);
                }
            }

            // ====================================
            // 3. PATIENT SAME-DAY MORNING EMAIL (8:00 AM+)
            // ====================================
            const sameDayKey = `${appointment.id}-patient-sameday`;

            if (
                !appointment.patientSameDayEmailSent &&
                appointmentDateStr === todayDateStr &&
                now.getHours() >= 8 &&
                !activeProcessingKeys.has(sameDayKey)
            ) {
                activeProcessingKeys.add(sameDayKey);

                try {
                    const patientName = appointment.patient?.name || "Patient";
                    const doctorName = appointment.doctor?.name || "Doctor";
                    const specialty = appointment.doctor?.specialty || "General Healthcare";
                    const time = appointment.time || "Scheduled Time";
                    const { startDate, endDate } = getAppointmentDateTimes(appointment.date, time, 30);
                    const msUntilAppointment = startDate.getTime() - now.getTime();
                    const isBookedWithinTwoHours = !appointment.patientReminderSent && msUntilAppointment <= 2 * 60 * 60 * 1000;

                    if (msUntilAppointment <= 0 || isBookedWithinTwoHours) {
                        // Appointment already passed or was just booked < 2 hours before the slot — skip duplicate email
                        await prisma.appointment.update({
                            where: { id: appointment.id },
                            data: { patientSameDayEmailSent: true },
                        });
                    } else if (appointment.patient?.user?.email) {
                        await prisma.appointment.update({
                            where: { id: appointment.id },
                            data: { patientSameDayEmailSent: true },
                        });

                        const patientEmail = appointment.patient.user.email;
                        const clinicName = appointment.doctor?.clinicName || "CareScribe Clinic";
                        const clinicLocation = appointment.doctor?.address || appointment.doctor?.city || "Consultation Clinic";
                        const fullLocation = `${clinicName}, ${clinicLocation}`;
                        const cleanDoctorName = doctorName.replace(/^Dr\.\s*/i, "");

                        const googleCalendarUrl = buildGoogleCalendarLink({
                            title: `Doctor Appointment - Dr. ${cleanDoctorName} (${specialty})`,
                            description: `In-clinic doctor consultation scheduled via CareScribe.\nDoctor: Dr. ${cleanDoctorName}\nSpecialty: ${specialty}\nClinic: ${fullLocation}\nTime: ${time}`,
                            location: fullLocation,
                            startDate,
                            endDate,
                        });

                        const sameDayMessage = `Good morning ${patientName}! Today is your appointment with Dr. ${cleanDoctorName} (${specialty}) at ${time} at ${fullLocation}. Please arrive 10 minutes early.`;

                        await sendEmail({
                            to: patientEmail,
                            subject: "Today is Your Appointment - CareScribe",
                            text: sameDayMessage,
                            recipientName: patientName,
                            role: "patient",
                            details: {
                                "Patient Name": patientName,
                                "Doctor": `Dr. ${cleanDoctorName}`,
                                "Specialty / Dept": specialty,
                                "Appointment Date": `${appointmentDateStr} (Today)`,
                                "Appointment Time": time,
                                "Clinic / Hospital": clinicName,
                                "Location": clinicLocation,
                                "Status": "Scheduled Today",
                            },
                            googleCalendarUrl,
                        });

                        console.log(`✅ [Reminder] Sent same-day morning email for appointment #${appointment.id}`);
                    }
                } catch (err) {
                    console.error(`❌ [Reminder] Same-day email error for appointment #${appointment.id}:`, err.message);
                } finally {
                    activeProcessingKeys.delete(sameDayKey);
                }
            }
        }
    } catch (error) {
        console.error("❌ [Reminder Processor Error]:", error.message);
    } finally {
        isProcessing = false;
    }
};

// Schedule recurring check every minute
cron.schedule("* * * * *", () => {
    processReminders();
});