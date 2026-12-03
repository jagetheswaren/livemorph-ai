import type { NextFunction, Request, Response } from "express";

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  console.error("[server error]", err);
  const status =
    typeof err === "object" && err !== null && "status" in err
      ? Number((err as { status: number }).status) || 500
      : 500;
  const message =
    err instanceof Error ? err.message : "Internal server error";

  res.status(status).json({ message });
}
