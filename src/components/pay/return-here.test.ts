import { describe, expect, it } from "vitest";
import { handoffHref } from "@/components/remi/cards/handoff-card";
import { returnHerePath } from "./return-here";

describe("returnHerePath", () => {
  it("reopens the classic flow on the same slip", () => {
    expect(returnHerePath("/send", "pi_1")).toBe("/send?intent=pi_1");
    expect(returnHerePath("/send", "pi 2")).toBe("/send?intent=pi%202");
  });

  it("keeps a Remi thread's own path", () => {
    expect(returnHerePath("/remi/th_9", "pi_1")).toBe("/remi/th_9");
  });

  it("falls back to the path when there is no slip", () => {
    expect(returnHerePath("/send")).toBe("/send");
  });
});

describe("handoffHref", () => {
  it("brings onboarding detours back to the conversation", () => {
    expect(handoffHref({ kind: "HANDOFF", action: "SET_PIN", label: "Set a PIN", params: {} }, "/remi/th_9")).toBe("/onboarding/pin?return=%2Fremi%2Fth_9");
    expect(handoffHref({ kind: "HANDOFF", action: "KYC_UPGRADE", label: "Verify", params: {} }, "/remi/th_9")).toBe("/onboarding/kyc?return=%2Fremi%2Fth_9");
  });

  it("leaves other handoffs and their own params alone", () => {
    expect(handoffHref({ kind: "HANDOFF", action: "ADD_RECIPIENT", label: "Add", params: { name: "Ada" } }, "/remi/th_9")).toBe("/recipients/new?name=Ada");
    expect(handoffHref({ kind: "HANDOFF", action: "SET_PIN", label: "Set a PIN", params: {} })).toBe("/onboarding/pin");
  });
});
