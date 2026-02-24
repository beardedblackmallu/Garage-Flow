import { NextFunction, Request, Response } from "express";
import { verifyAccessToken } from "../lib/auth";

export interface AuthedRequest extends Request {
  user?: {
    id: string;
    role: "OWNER" | "ADVISOR" | "MECHANIC" | "PLATFORM_ADMIN";
    garageId: string | null;
    phone: string;
  };
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  try {
    const token = header.slice("Bearer ".length);
    req.user = verifyAccessToken(token);
    return next();
  } catch {
    return res.status(401).json({ message: "Invalid token" });
  }
}

export function requireRoles(...roles: Array<"OWNER" | "ADVISOR" | "MECHANIC" | "PLATFORM_ADMIN">) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: "Forbidden" });
    }
    return next();
  };
}
