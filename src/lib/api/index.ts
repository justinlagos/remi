import type { AdminApi } from "./admin";
import { adminHttpApi } from "./admin-http";
import { adminMockApi } from "./admin-mock";
import { httpApi } from "./http";
import { mockApi } from "./mock";
import type { RemiApi } from "./types";

export const apiMode = process.env.NEXT_PUBLIC_API_MODE === "http" ? "http" : "mock";

/** The one object every screen uses to reach the backend. */
export const api: RemiApi = apiMode === "http" ? httpApi : mockApi;
/** The same for the admin screens (`src/app/(admin)`), on the admin contract in `admin.ts`. */
export const adminApi: AdminApi = apiMode === "http" ? adminHttpApi : adminMockApi;
export { adminMockDemo } from "./admin-mock";

export * from "./types";
/** Demo sign-in values for the mock backend. Show them only when `apiMode` is "mock". */
export { mockDemo } from "./mock";
