import cors from "cors";
import express from "express";
import { errorHandler } from "./middleware/error-handler";
import { apiRouter } from "./routes";

export const app = express();

app.use(cors());
app.use(express.json({ limit: "5mb" }));

app.use("/api", apiRouter);

app.use(errorHandler);
