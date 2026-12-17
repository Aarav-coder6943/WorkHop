import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { rateLimit, sweepRateLimits } from "@/lib/ratelimit";

describe("rateLimit", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("allows requests up to the limit and blocks the next one", () => {
    const key = "test-allow-block";
    expect(rateLimit(key, 3, 60_000).ok).toBe(true);
    expect(rateLimit(key, 3, 60_000).ok).toBe(true);
    const third = rateLimit(key, 3, 60_000);
    expect(third.ok).toBe(true);
    expect(third.remaining).toBe(0);
    const fourth = rateLimit(key, 3, 60_000);
    expect(fourth.ok).toBe(false);
    expect(fourth.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("slides the window: old hits expire", () => {
    const key = "test-slide";
    rateLimit(key, 2, 60_000);
    rateLimit(key, 2, 60_000);
    expect(rateLimit(key, 2, 60_000).ok).toBe(false);

    // Advance past the window — the bucket drains.
    vi.advanceTimersByTime(61_000);
    expect(rateLimit(key, 2, 60_000).ok).toBe(true);
  });

  it("keeps buckets independent per key", () => {
    rateLimit("key-a", 1, 60_000);
    expect(rateLimit("key-a", 1, 60_000).ok).toBe(false);
    expect(rateLimit("key-b", 1, 60_000).ok).toBe(true);
  });

  it("reports a sensible retry-after when blocked", () => {
    const key = "test-retry";
    rateLimit(key, 1, 60_000);
    const blocked = rateLimit(key, 1, 60_000);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(1);
    expect(blocked.retryAfterSeconds).toBeLessThanOrEqual(60);
  });
});

describe("sweepRateLimits", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("drops stale buckets without touching fresh ones", () => {
    rateLimit("sweep-old", 5, 1_000);
    vi.advanceTimersByTime(5_000);
    rateLimit("sweep-fresh", 5, 60_000);

    expect(() => sweepRateLimits()).not.toThrow();
    // Fresh bucket still counts its hit.
    expect(rateLimit("sweep-fresh", 1, 60_000).ok).toBe(false);
  });
});
