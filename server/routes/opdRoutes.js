import express from "express";
import { checkRole } from "../middleware/roleMiddleware.js";
import {
  getOpdSchedules,
  createOpdSchedule,
  updateOpdSchedule,
  deleteOpdSchedule,
} from "../controllers/opdController.js";

const router = express.Router();

router.get("/schedules", checkRole(["doctor", "admin"]), getOpdSchedules);
router.post("/schedules", checkRole(["doctor", "admin"]), createOpdSchedule);
router.put("/schedules/:id", checkRole(["doctor", "admin"]), updateOpdSchedule);
router.delete("/schedules/:id", checkRole(["doctor", "admin"]), deleteOpdSchedule);

export default router;

