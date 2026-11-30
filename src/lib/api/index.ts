import { httpApi } from "./http";
import { mockApi } from "./mock";
import type { RemiApi } from "./types";

export const apiMode = process.env.NEXT_PUBLIC_API_MODE === "http" ? "http" : "mock";

/** The one object every screen uses to reach the backend. */
export const api: RemiApi = apiMode === "http" ? httpApi : mockApi;

export * from "./types";
/** Demo sign-in values for the mock backend. Show them only when `apiMode` is "mock". */
export { mockDemo } from "./mock";
