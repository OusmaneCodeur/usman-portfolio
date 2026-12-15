jest.mock("../lib/supabase", () => ({
  supabase: {
    functions: {
      invoke: jest.fn(),
    },
  },
}));

import { supabase } from "../lib/supabase";
import { reportAdminAccessAttempt } from "./portfolioAdminService";

describe("Admin access attempt reporting", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    Object.defineProperty(window, "crypto", {
      configurable: true,
      value: { randomUUID: jest.fn(() => "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa") },
    });
    supabase.functions.invoke.mockReset().mockResolvedValue({
      data: { ok: true, recorded: true },
      error: null,
    });
  });

  test("sends only an allowed Admin route and a short-lived idempotency key", async () => {
    await reportAdminAccessAttempt("/admin");
    await reportAdminAccessAttempt("/admin");

    expect(supabase.functions.invoke).toHaveBeenCalledTimes(2);
    const firstBody = supabase.functions.invoke.mock.calls[0][1].body;
    const secondBody = supabase.functions.invoke.mock.calls[1][1].body;
    expect(supabase.functions.invoke.mock.calls[0][0]).toBe("log-admin-access-attempt");
    expect(Object.keys(firstBody).sort()).toEqual(["requestId", "route"]);
    expect(firstBody).toEqual({ route: "/admin", requestId: expect.any(String) });
    expect(secondBody.requestId).toBe(firstBody.requestId);
  });

  test("rejects non-Admin routes without sending a report", async () => {
    await expect(reportAdminAccessAttempt("/contact")).rejects.toThrow("route de tentative Admin");
    expect(supabase.functions.invoke).not.toHaveBeenCalled();
  });

  test("surfaces Edge Function failures", async () => {
    supabase.functions.invoke.mockResolvedValue({
      data: null,
      error: new Error("Edge Function unavailable"),
    });

    await expect(reportAdminAccessAttempt("/usmangeek866"))
      .rejects.toThrow("Edge Function unavailable");
  });
});
