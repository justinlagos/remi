import { z } from "zod";
import {
  AdminChallenge, AdminConversation, AdminConversationDetail, AdminSession, AdminTransaction, AdminTransactionDetail, AdminUser,
  OutboxMessage, ProviderControls, type AdminApi, type AdminTransactionQuery,
} from "./admin";
import { ApiError, AuthApiError, AuthErrorBody } from "./types";

/**
 * HTTP implementation of the admin contract. Every path is under `/admin` and listed in the
 * README. Every response is validated against its schema. The admin session is the backend's,
 * in its own HTTP-only cookie: requests send cookies and nothing here stores a token.
 */
const base = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(/\/$/, "");
const id = encodeURIComponent;

async function send(path: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(base + path, {
      credentials: "include", ...init,
      headers: { accept: "application/json", "content-type": "application/json", ...init?.headers },
    });
  } catch {
    throw new ApiError("The server could not be reached.");
  }
}

function parse<S extends z.ZodType>(schema: S, path: string, data: unknown): z.infer<S> {
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    console.error(`[remi admin] ${path} did not match the contract`, parsed.error.issues);
    throw new ApiError("The server sent data this app does not understand.");
  }
  return parsed.data;
}

/** A failed response's `message`, when the body has one. */
async function failure(response: Response): Promise<ApiError> {
  const data: unknown = await response.json().catch(() => null);
  const message = typeof (data as { message?: unknown } | null)?.message === "string" ? (data as { message: string }).message : `Request failed (${response.status}).`;
  return new ApiError(message, response.status);
}

async function request<S extends z.ZodType>(schema: S, path: string, init?: RequestInit): Promise<z.infer<S>> {
  const response = await send(path, init);
  if (!response.ok) throw await failure(response);
  return parse(schema, path, await response.json());
}

async function requestEmpty(path: string, init?: RequestInit): Promise<void> {
  const response = await send(path, init);
  if (!response.ok) throw await failure(response);
}

/** Sign-in failures carry the optional AuthErrorBody (attempts left, locked until). */
async function authRequest<S extends z.ZodType>(schema: S, path: string, body: unknown): Promise<z.infer<S>> {
  const response = await send(path, { method: "POST", body: JSON.stringify(body) });
  if (!response.ok) {
    const info = AuthErrorBody.safeParse(await response.json().catch(() => null));
    throw new AuthApiError(`Request failed (${response.status}).`, response.status, info.success ? info.data : {});
  }
  return parse(schema, path, await response.json());
}

const qs = (params: Record<string, string | undefined>) => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) search.set(key, value);
  const text = search.toString();
  return text ? `?${text}` : "";
};

const post = (body?: unknown): RequestInit => ({ method: "POST", body: body === undefined ? undefined : JSON.stringify(body) });

export const adminHttpApi: AdminApi = {
  adminLogin: (body) => authRequest(AdminChallenge, "/admin/auth/login", body),
  completeAdminLogin: (body) => authRequest(AdminSession, "/admin/auth/challenge", body),
  getAdminSession: () => request(AdminSession, "/admin/session"),
  adminLogout: () => requestEmpty("/admin/auth/logout", post()),

  getAdminUsers: (search) => request(z.array(AdminUser), "/admin/users" + qs({ search })),
  getAdminTransactions: (query: AdminTransactionQuery = {}) => request(z.array(AdminTransaction), "/admin/transactions" + qs({
    search: query.search, statuses: query.statuses?.join(","), aml: query.aml?.join(","),
  })),
  getAdminTransaction: (transferId) => request(AdminTransactionDetail, `/admin/transactions/${id(transferId)}`),
  decideReview: (transferId, decision) => request(AdminTransactionDetail, `/admin/transactions/${id(transferId)}/review`, post({ decision })),

  getConversations: (search) => request(z.array(AdminConversation), "/admin/conversations" + qs({ search })),
  getConversation: (threadId) => request(AdminConversationDetail, `/admin/conversations/${id(threadId)}`),

  getOutbox: () => request(z.array(OutboxMessage), "/admin/outbox"),

  getProviderControls: () => request(ProviderControls, "/admin/provider-controls"),
  setProviderControls: (controls) => request(ProviderControls, "/admin/provider-controls", { method: "PATCH", body: JSON.stringify(controls) }),

  replayWebhook: (transferId) => request(AdminTransactionDetail, `/admin/transactions/${id(transferId)}/webhook-replay`, post()),
};
