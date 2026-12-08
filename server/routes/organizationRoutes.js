import express from "express";
import { checkRole } from "../middleware/roleMiddleware.js";
import {
  getPublicOrganizations,
  getMyOrganization,
  createDepartment,
  deleteDepartment,
  updateMember,
} from "../controllers/organizationController.js";

const router = express.Router();

router.get("/public", getPublicOrganizations);
router.get("/my", checkRole(["doctor", "admin"]), getMyOrganization);
router.post("/departments", checkRole(["doctor", "admin"]), createDepartment);
router.delete("/departments/:id", checkRole(["doctor", "admin"]), deleteDepartment);
router.patch("/members/:memberId", checkRole(["doctor", "admin"]), updateMember);

export default router;

