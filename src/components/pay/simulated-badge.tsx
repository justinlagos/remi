"use client";

import { useEffect, useState } from "react";
import { api, type Environment } from "@/lib/api";
import { t } from "@/messages/en";

/** One request per page load, shared by every badge on the page. */
let environment: Promise<Environment> | null = null;
function loadEnvironment(): Promise<Environment> {
  environment ??= api.getEnvironment().catch((reason: unknown) => { environment = null; throw reason; });
  return environment;
}

/**
 * "Simulated", wherever the backend says the money rails are simulated (`GET /environment`).
 * Nothing is shown until it has answered, or if it cannot be reached.
 */
export function SimulatedBadge({ className }: { className?: string }) {
  const [simulated, setSimulated] = useState(false);
  useEffect(() => {
    let current = true;
    loadEnvironment().then((value) => { if (current) setSimulated(value.simulated); }, () => undefined);
    return () => { current = false; };
  }, []);
  if (!simulated) return null;
  return <span className={["demo-flag", className].filter(Boolean).join(" ")}>{t("common.simulated")}</span>;
}
