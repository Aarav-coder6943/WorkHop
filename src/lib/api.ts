import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";

import { getSessionUser } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";
import type { Role, User } from "@/lib/types";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export async function readBody<T>(request: Request, schema: z.ZodType<T>): Promise<T> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new ApiError(400, "Request body must be valid JSON");
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ApiError(
      400,
      first ? `${first.path.join(".") || "value"}: ${first.message}` : "Invalid input",
      result.error.issues,
    );
  }
  return result.data;
}

export function ok<T>(data: T, init?: ResponseInit): NextResponse {
  return NextResponse.json(data as object, { status: 200, ...init });
}

export function created<T>(data: T): NextResponse {
  return NextResponse.json(data as object, { status: 201 });
}

/** Reads the authenticated user for an API route; 401 when missing. */
export async function apiUser(): Promise<User> {
  const user = await getSessionUser();
  if (!user) throw new ApiError(401, "Not signed in");
  return user;
}

export async function apiRole(role: Role): Promise<User> {
  const user = await apiUser();
  if (user.role !== role) {
    throw new ApiError(403, `This action requires a ${role} account`);
  }
  return user;
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return request.headers.get("x-real-ip") ?? "local";
}

/** Applies a rate limit; throws 429 when exceeded. */
export function enforceRateLimit(
  request: Request,
  bucket: string,
  limit: number,
  windowMs: number,
): void {
  const key = `${bucket}:${clientIp(request)}`;
  const result = rateLimit(key, limit, windowMs);
  if (!result.ok) {
    throw new ApiError(
      429,
      `Too many requests. Try again in ${result.retryAfterSeconds}s.`,
    );
  }
}

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof ApiError) {
    return NextResponse.json(
      { error: error.message, details: error.details ?? undefined },
      { status: error.status },
    );
  }
  if (error instanceof Error && error.message.startsWith("NEXT_REDIRECT")) {
    // Re-throw redirects (e.g. from requireUser) untouched.
    throw error;
  }
  console.error("[workhop] API error:", error);
  return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
}

/**
 * Wraps a route handler with uniform error handling.
 * Usage: `export const POST = handler(async (req, { params }) => …)`
 */
export function handler<T extends unknown[]>(
  fn: (request: NextRequest, ...args: T) => Promise<Response>,
): (request: NextRequest, ...args: T) => Promise<Response> {
  return async (request: NextRequest, ...args: T): Promise<Response> => {
    try {
      return await fn(request, ...args);
    } catch (error) {
      try {
        return handleApiError(error);
      } catch (rethrown) {
        throw rethrown;
      }
    }
  };
}
