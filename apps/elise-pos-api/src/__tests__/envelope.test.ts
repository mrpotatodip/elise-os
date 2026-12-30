import { describe, expect, it } from "vitest";
import { buildApp } from "#/app";
import { AppError } from "#/lib/errors";

const appWithFailingRoutes = () => {
  const app = buildApp();
  app.get("/app-error", () => {
    throw new AppError("Bad input", 400, "VALIDATION_ERROR");
  });
  app.get("/crash", () => {
    throw new Error("connection string postgres://secret");
  });
  return app;
};

describe("every failure answers in the envelope", () => {
  it.each([
    ["/no-such-route", 404, { code: "NOT_FOUND", message: "Not found" }],
    ["/app-error", 400, { code: "VALIDATION_ERROR", message: "Bad input" }],
    ["/crash", 500, { code: "INTERNAL_ERROR", message: "Something went wrong" }],
  ])("%s answers %i", async (path, status, error) => {
    const res = await appWithFailingRoutes().request(path);
    expect({ status: res.status, body: await res.json() }).toEqual({ status, body: { data: null, error } });
  });
});
