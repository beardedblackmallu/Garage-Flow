import { Router } from "express";
import { adminRouter } from "../modules/admin/routes";
import { appointmentsRouter } from "../modules/appointments/routes";
import { authRouter } from "../modules/auth/routes";
import { customerAccountRouter } from "../modules/customer-account/routes";
import { dashboardRouter } from "../modules/dashboard/routes";
import { estimatesRouter } from "../modules/estimates/routes";
import { garagesRouter } from "../modules/garages/routes";
import { invoicesRouter } from "../modules/invoices/routes";
import { jobCardsRouter } from "../modules/job-cards/routes";
import { maintenanceRouter } from "../modules/maintenance/routes";
import { mechanicAnalyticsRouter } from "../modules/mechanic-analytics/routes";
import { mediaRouter } from "../modules/media/routes";
import { opsRouter } from "../modules/ops/routes";
import { packagesRouter } from "../modules/packages/routes";
import { reportsRouter } from "../modules/reports/routes";
import { usersRouter } from "../modules/users/routes";
import { vehiclesRouter } from "../modules/vehicles/routes";

export const apiRouter = Router();

apiRouter.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

apiRouter.use("/auth", authRouter);
apiRouter.use("/garages", garagesRouter);
apiRouter.use("/users", usersRouter);
apiRouter.use("/vehicles", vehiclesRouter);
apiRouter.use("/job-cards", jobCardsRouter);
apiRouter.use("/appointments", appointmentsRouter);
apiRouter.use("/maintenance", maintenanceRouter);
apiRouter.use("/customer-account", customerAccountRouter);
apiRouter.use("/packages", packagesRouter);
apiRouter.use("/mechanic-analytics", mechanicAnalyticsRouter);
apiRouter.use("/estimates", estimatesRouter);
apiRouter.use("/invoices", invoicesRouter);
apiRouter.use("/dashboard", dashboardRouter);
apiRouter.use("/reports", reportsRouter);
apiRouter.use("/admin", adminRouter);
apiRouter.use("/media", mediaRouter);
apiRouter.use("/ops", opsRouter);
