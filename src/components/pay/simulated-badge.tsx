"use client";

import { useEffect, useState } from "react";
import { api, apiMode, type Environment } from "@/lib/api";
import { t } from "@/messages/en";

/** One request per page load, shared by every badge on the page. */
let environment: Promise<Environment> | null = null;
function loadEnvironment(): Promise<Environment> {
  environment ??= api.getEnvironment().catch((reason: unknown) => { environment = null; throw reason; });
  return environment;
}

/**
 * "Simulated", wherever the backend says the money rails are simulated (`GET /environment`).
 * The mock backend is always simulated, so in mock mode the badge is drawn from the first paint
 * (it never moves the page as it loads); with a real backend it shows once the answer arrives,
 * and not at all if the backend cannot be reached.
 */
export function SimulatedBadge({ className }: { className?: string }) {
  const [simulated, setSimulated] = useState(apiMode === "mock");
  useEffect(() => {
    let current = true;
    loadEnvironment().then((value) => { if (current) setSimulated(value.simulated); }, () => undefined);
    return () => { current = false; };
  }, []);
  if (!simulated) return null;
  return <span className={["demo-flag", className].filter(Boolean).join(" ")}>{t("common.simulated")}</span>;
}
