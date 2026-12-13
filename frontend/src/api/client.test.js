import { api, ApiError, setToken, setUnauthorizedHandler } from "./client";

const reply = (status, body = null) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});

beforeEach(() => {
  setToken(null);
  setUnauthorizedHandler(null);
  globalThis.fetch = vi.fn();
});

describe("api client", () => {
  it("sends the bearer token once one is set", async () => {
    fetch.mockResolvedValue(reply(200, { id: "1" }));
    setToken("abc123");

    await api.me();

    expect(fetch.mock.calls[0][1].headers.Authorization).toBe("Bearer abc123");
  });

  it("sends no Authorization header without a token", async () => {
    fetch.mockResolvedValue(reply(200, []));

    await api.listEvents();

    expect(fetch.mock.calls[0][1].headers.Authorization).toBeUndefined();
  });

  it("sends JSON bodies with the right method and content type", async () => {
    fetch.mockResolvedValue(reply(201, { id: "b1" }));

    await api.bookEvent("e1", 2);

    const [url, options] = fetch.mock.calls[0];
    expect(url).toBe("/api/events/e1/book");
    expect(options.method).toBe("POST");
    expect(options.headers["Content-Type"]).toBe("application/json");
    expect(JSON.parse(options.body)).toEqual({ tickets: 2 });
  });

  it("builds a query string and skips empty values", async () => {
    fetch.mockResolvedValue(reply(200, []));

    await api.searchEvents({ name: "rock", venue: "", min_price: 10, category: undefined, max_price: null });

    expect(fetch.mock.calls[0][0]).toBe("/api/events/search?name=rock&min_price=10");
  });

  it("returns null for 204 responses", async () => {
    fetch.mockResolvedValue(reply(204));

    await expect(api.deleteEvent("e1")).resolves.toBeNull();
  });

  it("throws an ApiError carrying the server's message and status", async () => {
    fetch.mockResolvedValue(reply(409, { detail: "Only 3 seats available" }));

    const error = await api.bookEvent("e1", 5).catch((e) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.message).toBe("Only 3 seats available");
    expect(error.status).toBe(409);
  });

  it("turns FastAPI validation errors into a readable message", async () => {
    fetch.mockResolvedValue(
      reply(422, {
        detail: [
          { loc: ["body", "price"], msg: "Input should be greater than or equal to 0" },
          { loc: ["body", "name"], msg: "Value error, must not be blank" },
        ],
      }),
    );

    const error = await api.createEvent({}).catch((e) => e);

    expect(error.message).toBe("price: Input should be greater than or equal to 0; name: must not be blank");
  });

  it("falls back to a generic message when the body has no detail", async () => {
    fetch.mockResolvedValue(reply(500, null));

    const error = await api.listEvents().catch((e) => e);

    expect(error.message).toBe("Request failed (500)");
  });

  it("reports an unreachable server clearly", async () => {
    fetch.mockRejectedValue(new TypeError("Failed to fetch"));

    const error = await api.listEvents().catch((e) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(0);
    expect(error.message).toMatch(/cannot reach the server/i);
  });

  it("calls the unauthorized handler on 401 when a token was set", async () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    setToken("expired");
    fetch.mockResolvedValue(reply(401, { detail: "Invalid or expired token" }));

    await api.me().catch(() => {});

    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("does not call the handler for a failed login (no token yet)", async () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    fetch.mockResolvedValue(reply(401, { detail: "Invalid email or password" }));

    await api.login({ email: "a@b.co", password: "x" }).catch(() => {});

    expect(handler).not.toHaveBeenCalled();
  });
});
