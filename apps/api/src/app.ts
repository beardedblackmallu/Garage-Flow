import cors from "cors";
import express from "express";
import { errorHandler } from "./middleware/error-handler";
import { requestLogger } from "./middleware/request-logger";
import { apiRateLimiter, securityHeaders } from "./middleware/security";
import { apiRouter } from "./routes";

export const app = express();

app.use(securityHeaders);
app.use(cors());
app.use(express.json({ limit: "5mb" }));
app.use(requestLogger);
app.use("/api", apiRateLimiter);

app.use("/api", apiRouter);

app.use(errorHandler);
