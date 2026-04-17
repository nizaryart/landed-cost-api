import { app } from "../../src/app.js";

/** Make a request to the app using Hono's built-in fetch */
export async function request(
  method: string,
  path: string,
  options: {
    headers?: Record<string, string>;
    body?: unknown;
  } = {}
): Promise<Response> {
  const url = `http://localhost${path}`;
  const init: RequestInit = {
    method,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  };
  if (options.body !== undefined) {
    init.body = JSON.stringify(options.body);
  }
  return app.fetch(new Request(url, init));
}

export const MOCK_SECRET = "test_rapidapi_secret";

// Inject secret for tests
process.env.RAPIDAPI_PROXY_SECRET = MOCK_SECRET;

/** Helper to make an authenticated GET */
export function get(
  path: string,
  secret = MOCK_SECRET,
  extraHeaders: Record<string, string> = {}
): Promise<Response> {
  return request("GET", path, { headers: { "X-RapidAPI-Proxy-Secret": secret, ...extraHeaders } });
}

/** Helper to make an authenticated POST */
export function post(
  path: string,
  body: unknown,
  secret = MOCK_SECRET,
  extraHeaders: Record<string, string> = {}
): Promise<Response> {
  return request("POST", path, {
    headers: { "X-RapidAPI-Proxy-Secret": secret, ...extraHeaders },
    body,
  });
}

