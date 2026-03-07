import { Prisma } from "@prisma/client";
import { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { AppError } from "../lib/errors";

function asPath(path: (string | number)[]) {
  return path.length ? path.join(".") : "field";
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      message: err.message,
      ...(err.details?.length ? { details: err.details } : {}),
    });
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => `${asPath(issue.path)}: ${issue.message}`);
    return res.status(400).json({
      message: "Validation failed",
      details,
    });
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      const target = Array.isArray((err.meta as { target?: unknown } | undefined)?.target)
        ? ((err.meta as { target?: string[] }).target ?? []).join(", ")
        : "unique field";
      return res.status(409).json({
        message: `Duplicate value for ${target}`,
      });
    }

    return res.status(400).json({ message: "Database request failed" });
  }

  if (err instanceof SyntaxError && ((err as SyntaxError & { body?: unknown }).body !== undefined)) {
    return res.status(400).json({ message: "Invalid JSON payload" });
  }

  console.error(err);
  return res.status(500).json({ message: "Internal server error" });
}
