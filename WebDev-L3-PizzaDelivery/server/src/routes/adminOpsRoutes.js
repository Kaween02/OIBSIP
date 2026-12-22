import { Router } from "express";
import { requireAdmin, requireAuth } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import {
  getAlertSettings,
  getAnalytics,
  listAlerts,
  runAlertsNow,
  runAlertsNowSchema,
  updateAlertSettings,
  updateAlertSettingsSchema,
} from "../controllers/adminOpsController.js";

const router = Router();

// Every admin ops route requires a logged-in admin.
router.use(requireAuth, requireAdmin);

router.get("/analytics", getAnalytics);
router.get("/alert-settings", getAlertSettings);
router.patch(
  "/alert-settings",
  validateBody(updateAlertSettingsSchema),
  updateAlertSettings
);
router.get("/alerts", listAlerts);
router.post("/alerts/run", validateBody(runAlertsNowSchema), runAlertsNow);

export default router;
