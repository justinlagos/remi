import { z } from "zod";
import {
  Activity, ActivityPage, ApiError, Balance, HomeLayout, Quote, Recipient, Session, Transfer,
  type ActivityQuery, type QuoteRequest, type RemiApi, type TransferRequest,
} from "./types";
// Add recipient (feature/recipients)
import { NameCheck, RecipientRequirements, type RecipientRequest } from "./types";
// Brand app (feature/brand-app)
import { BalanceSummary } from "./types";

/**
 * HTTP implementation of the contract. Endpoint paths are listed in the README.
 * Auth: requests send cookies. To use a bearer token instead, set it in `headers()`.
 */
const base = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(/\/$/, "");

function headers(): HeadersInit {
  return { accept: "application/json", "content-type": "application/json" };
}

async function request<S extends z.ZodType>(schema: S, path: string, init?: RequestInit): Promise<z.infer<S>> {
  let response: Response;
  try {
    response = await fetch(base + path, { credentials: "include", ...init, headers: headers() });
  } catch {
    throw new ApiError("The server could not be reached.");
  }
  if (!response.ok) throw new ApiError(`Request failed (${response.status}).`, response.status);
  const parsed = schema.safeParse(await response.json());
  if (!parsed.success) {
    console.error(`[remi] ${path} did not match the contract`, parsed.error.issues);
    throw new ApiError("The server sent data this app does not understand.");
  }
  return parsed.data;
}

const qs = (params: Record<string, string | number | null | undefined>) => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value != null && value !== "") search.set(key, String(value));
  const text = search.toString();
  return text ? `?${text}` : "";
};

const post = (body?: unknown): RequestInit => ({ method: "POST", body: body ? JSON.stringify(body) : undefined });

export const httpApi: RemiApi = {
  getSession: () => request(Session, "/session"),
  getHomeLayout: () => request(HomeLayout, "/home/layout"),
  getCurrencies: () => request(z.array(z.string()), "/currencies"),
  getBalances: () => request(z.array(Balance), "/balances"),
  getBalance: (id) => request(Balance, `/balances/${encodeURIComponent(id)}`),
  getActivities: (query: ActivityQuery = {}) =>
    request(ActivityPage, "/activities" + qs({
      search: query.search, statuses: query.statuses?.join(","), currency: query.currency,
      cursor: query.cursor, size: query.size,
    })),
  getActivity: (id) => request(Activity, `/activities/${encodeURIComponent(id)}`),
  getRecipients: (search) => request(z.array(Recipient), "/recipients" + qs({ search })),
  getRecipient: (id) => request(Recipient, `/recipients/${encodeURIComponent(id)}`),
  createQuote: (body: QuoteRequest) => request(Quote, "/quotes", post(body)),
  createTransfer: (body: TransferRequest) => request(Transfer, "/transfers", post(body)),
  cancelTransfer: (id) => request(Activity, `/transfers/${encodeURIComponent(id)}/cancel`, post()),
  // Add recipient (feature/recipients)
  getRecipientRequirements: (currency) => request(RecipientRequirements, "/recipient-requirements" + qs({ currency })),
  checkRecipientName: (body: RecipientRequest) => request(NameCheck, "/recipients/check", post(body)),
  createRecipient: (body: RecipientRequest) => request(Recipient, "/recipients", post(body)),
  // Auth: implemented in the block at the end of this file.
  login: (body) => authRequest(AuthResult, "/auth/login", body),
  completeChallenge: (body) => authRequest(AuthAuthenticated, "/auth/challenge", body),
  resendChallenge: (body) => authRequest(AuthChallenge, "/auth/challenge/resend", body),
  register: (body) => authRequest(AuthResult, "/auth/register", body),
  logout: () => requestEmpty("/auth/logout", post()),
  // Brand app (feature/brand-app)
  getBalanceSummary: () => request(BalanceSummary, "/balances/summary"),
};

/* ------------------------------------------------------------------------------------
 * Auth
 *
 * The backend sets and clears an HTTP-only session cookie in its responses. Nothing here
 * reads or stores a token; every request keeps using `credentials: "include"`.
 * ---------------------------------------------------------------------------------- */
import { AuthApiError, AuthAuthenticated, AuthChallenge, AuthErrorBody, AuthResult } from "./types";

/**
 * Like `request`, but a failed response becomes an AuthApiError carrying the optional
 * error body (attempts left, locked until) so the screens can warn before a lock.
 */
async function authRequest<S extends z.ZodType>(schema: S, path: string, body: unknown): Promise<z.infer<S>> {
  let response: Response;
  try {
    response = await fetch(base + path, { credentials: "include", ...post(body), headers: headers() });
  } catch {
    throw new ApiError("The server could not be reached.");
  }
  if (!response.ok) {
    const info = AuthErrorBody.safeParse(await response.json().catch(() => null));
    throw new AuthApiError(`Request failed (${response.status}).`, response.status, info.success ? info.data : {});
  }
  const parsed = schema.safeParse(await response.json());
  if (!parsed.success) {
    console.error(`[remi] ${path} did not match the contract`, parsed.error.issues);
    throw new ApiError("The server sent data this app does not understand.");
  }
  return parsed.data;
}

/** For endpoints that answer with no body, such as 204 from POST /auth/logout. */
async function requestEmpty(path: string, init?: RequestInit): Promise<void> {
  let response: Response;
  try {
    response = await fetch(base + path, { credentials: "include", ...init, headers: headers() });
  } catch {
    throw new ApiError("The server could not be reached.");
  }
  if (!response.ok) throw new ApiError(`Request failed (${response.status}).`, response.status);
}
