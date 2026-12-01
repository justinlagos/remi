import { create } from "qrcode";
import { describe, expect, it } from "vitest";
import type { Onboarding, OnboardingStep } from "@/lib/api/types";
import { QR_QUIET_ZONE, qrDrawing } from "./qr";
import {
  AFTER_ONBOARDING, afterSignInPath, backPathFor, digitsOnly, firstUnfinished, groupSecret, kycView, needsOnboarding, onboardingPath,
  photoProblem, PHOTO_MAX_MB, pinOutcome, recoveryCodesText, returnPathFrom, stepIndexFor, withReturn,
} from "./steps";

const steps = (done: OnboardingStep[], required: OnboardingStep[] = ["SET_PIN"]): Onboarding => ({
  steps: (["SET_PIN", "ENABLE_MFA", "KYC_INTRO", "MEET_REMI"] as const).map((step) => ({ step, done: done.includes(step), required: required.includes(step) })),
});

describe("onboarding routing", () => {
  it("goes to the first unfinished step, in the backend's order", () => {
    expect(onboardingPath(steps([]))).toBe("/onboarding/pin");
    expect(onboardingPath(steps(["SET_PIN"]))).toBe("/onboarding/mfa");
    expect(onboardingPath(steps(["SET_PIN", "ENABLE_MFA"]))).toBe("/onboarding/kyc");
    expect(onboardingPath(steps(["SET_PIN", "ENABLE_MFA", "KYC_INTRO"]))).toBe("/onboarding/meet-remi");
    // A later step done out of order does not hide an earlier one.
    expect(onboardingPath(steps(["SET_PIN", "KYC_INTRO"]))).toBe("/onboarding/mfa");
    expect(firstUnfinished({ steps: [{ step: "MEET_REMI", done: false, required: false }, { step: "SET_PIN", done: false, required: true }] })).toBe("MEET_REMI");
  });

  it("goes to Remi when every step is done", () => {
    expect(firstUnfinished(steps(["SET_PIN", "ENABLE_MFA", "KYC_INTRO", "MEET_REMI"]))).toBeNull();
    expect(onboardingPath(steps(["SET_PIN", "ENABLE_MFA", "KYC_INTRO", "MEET_REMI"]))).toBe(AFTER_ONBOARDING);
    expect(onboardingPath({ steps: [] })).toBe("/remi");
  });

  it("needs onboarding only while a required step is unfinished", () => {
    expect(needsOnboarding(steps([]))).toBe(true);
    expect(needsOnboarding(steps(["SET_PIN"]))).toBe(false);
    expect(needsOnboarding(steps(["SET_PIN"], ["SET_PIN", "KYC_INTRO"]))).toBe(true);
    expect(needsOnboarding(steps([], []))).toBe(false);
  });

  it("after signing in: onboarding first, then the safe next path, then Remi", () => {
    expect(afterSignInPath(steps([]), "/recipients")).toBe("/onboarding");
    expect(afterSignInPath(steps(["SET_PIN"]), null)).toBe("/remi");
    expect(afterSignInPath(steps(["SET_PIN"]), "/recipients")).toBe("/recipients");
    expect(afterSignInPath(steps(["SET_PIN"]), "https://evil.example")).toBe("/remi");
    expect(afterSignInPath(steps(["SET_PIN"]), "//evil.example")).toBe("/remi");
    // The onboarding state could not be loaded: carry on, the backend still asks for a PIN at confirmation.
    expect(afterSignInPath(null, "/send?recipient=rcp_1")).toBe("/send?recipient=rcp_1");
    expect(afterSignInPath(null, null)).toBe("/remi");
  });

  it("maps each screen to its place in the step indicator", () => {
    expect(stepIndexFor("/onboarding")).toBe(-1);
    expect(stepIndexFor("/onboarding/pin")).toBe(0);
    expect(stepIndexFor("/onboarding/mfa")).toBe(1);
    expect(stepIndexFor("/onboarding/kyc")).toBe(2);
    expect(stepIndexFor("/onboarding/kyc/document")).toBe(2);
    expect(stepIndexFor("/onboarding/kyc/result")).toBe(2);
    expect(stepIndexFor("/onboarding/meet-remi")).toBe(3);
    expect(stepIndexFor("/onboarding/kycx")).toBe(-1);
  });
});

describe("return paths", () => {
  it("accepts only same-site paths", () => {
    expect(returnPathFrom("/profile/security")).toBe("/profile/security");
    expect(returnPathFrom("https://evil.example")).toBeNull();
    expect(returnPathFrom("//evil.example")).toBeNull();
    expect(returnPathFrom(null)).toBeNull();
  });

  it("carries the return path to sub-steps", () => {
    expect(withReturn("/onboarding/kyc/document", null)).toBe("/onboarding/kyc/document");
    expect(withReturn("/onboarding/kyc/document", "/profile/limits")).toBe("/onboarding/kyc/document?return=%2Fprofile%2Flimits");
    expect(withReturn("/onboarding/kyc?x=1", "/send")).toBe("/onboarding/kyc?x=1&return=%2Fsend");
  });

  it("gives each screen its way back", () => {
    expect(backPathFor("/onboarding/pin", null)).toBeNull();
    expect(backPathFor("/onboarding/pin", "/profile/security")).toBe("/profile/security");
    expect(backPathFor("/onboarding/mfa", null)).toBe("/onboarding/pin");
    expect(backPathFor("/onboarding/mfa", "/profile/security")).toBe("/profile/security");
    expect(backPathFor("/onboarding/kyc", null)).toBe("/onboarding/mfa");
    expect(backPathFor("/onboarding/kyc/document", null)).toBe("/onboarding/kyc");
    expect(backPathFor("/onboarding/kyc/selfie", "/send")).toBe("/onboarding/kyc/document?return=%2Fsend");
    expect(backPathFor("/onboarding/kyc/result", null)).toBeNull();
    expect(backPathFor("/onboarding/meet-remi", null)).toBe("/onboarding/kyc");
    expect(backPathFor("/onboarding", null)).toBeNull();
  });
});

describe("authenticator and recovery codes", () => {
  it("groups the set-up key in fours for typing", () => {
    expect(groupSecret("REMI4DEMO7KQ2M5XB3WZ")).toBe("REMI 4DEM O7KQ 2M5X B3WZ");
    expect(groupSecret("ABCDEF")).toBe("ABCD EF");
    expect(groupSecret(" AB CD ")).toBe("ABCD");
    expect(groupSecret("")).toBe("");
  });

  it("keeps the digits of a code", () => {
    expect(digitsOnly("123 456", 6)).toBe("123456");
    expect(digitsOnly("Your code is 1234567", 6)).toBe("123456");
    expect(digitsOnly("ab", 6)).toBe("");
  });

  it("writes the recovery codes file: a heading, one code per line, a note", () => {
    expect(recoveryCodesText(["AAAA-1111", "BBBB-2222"], "Remi recovery codes", "Each code works once."))
      .toBe("Remi recovery codes\n\nAAAA-1111\nBBBB-2222\n\nEach code works once.\n");
  });
});

describe("photo checks", () => {
  it("accepts images, and camera photos without a type", () => {
    expect(photoProblem({ size: 2_000_000, type: "image/jpeg" })).toBeNull();
    expect(photoProblem({ size: 2_000_000, type: "image/heic" })).toBeNull();
    expect(photoProblem({ size: 2_000_000, type: "" })).toBeNull();
  });
  it("refuses empty files, other file types and very large photos", () => {
    expect(photoProblem({ size: 0, type: "image/png" })).toBe("empty");
    expect(photoProblem({ size: 1000, type: "application/pdf" })).toBe("notImage");
    expect(photoProblem({ size: PHOTO_MAX_MB * 1024 * 1024 + 1, type: "image/png" })).toBe("tooLarge");
    expect(photoProblem({ size: PHOTO_MAX_MB * 1024 * 1024, type: "image/png" })).toBeNull();
  });
});

describe("QR code drawing", () => {
  const uri = "otpauth://totp/Remi:sample.user%40example.com?secret=REMI4DEMO7KQ2M5XB3WZ&issuer=Remi&digits=6&period=30";

  it("draws every dark module once, inside a quiet zone", () => {
    const { modules } = create(uri, { errorCorrectionLevel: "M" });
    const drawing = qrDrawing(uri);
    expect(drawing.size).toBe(modules.size + QR_QUIET_ZONE * 2);
    // Fill a grid from the path's runs and compare it with the matrix.
    const grid = Array.from({ length: modules.size }, () => Array<number>(modules.size).fill(0));
    for (const [, x, y, width] of drawing.path.matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)) {
      for (let column = Number(x) - QR_QUIET_ZONE; column < Number(x) - QR_QUIET_ZONE + Number(width); column += 1) {
        grid[Number(y) - QR_QUIET_ZONE]![column]! += 1;
      }
    }
    for (let row = 0; row < modules.size; row += 1) {
      for (let column = 0; column < modules.size; column += 1) expect(grid[row]![column], `${row},${column}`).toBe(modules.get(row, column) ? 1 : 0);
    }
  });

  it("starts with the top left finder pattern: a full row of seven", () => {
    expect(qrDrawing(uri).path.startsWith(`M${QR_QUIET_ZONE} ${QR_QUIET_ZONE}h7v1h-7z`)).toBe(true);
  });

  it("gives the same drawing for the same value", () => {
    expect(qrDrawing(uri)).toEqual(qrDrawing(uri));
    expect(qrDrawing(uri).path).not.toBe(qrDrawing(`${uri}x`).path);
  });
});

describe("the PIN step", () => {
  it("asks for 4 to 6 digits", () => {
    for (const pin of ["", "1", "123", "1234567", "12a4", " 1234"]) expect(pinOutcome("create", pin, ""), pin).toBe("short");
    expect(pinOutcome("confirm", "12", "1234")).toBe("short");
  });
  it("takes the first entry, then needs the same digits again", () => {
    expect(pinOutcome("create", "1234", "")).toBe("confirm");
    expect(pinOutcome("create", "123456", "")).toBe("confirm");
    expect(pinOutcome("confirm", "1234", "1234")).toBe("submit");
    expect(pinOutcome("confirm", "123456", "123456")).toBe("submit");
    expect(pinOutcome("confirm", "1235", "1234")).toBe("mismatch");
    expect(pinOutcome("confirm", "12345", "1234")).toBe("mismatch");
  });
});

describe("the identity check result", () => {
  it("waits, then shows the backend's status", () => {
    expect(kycView(undefined, false, false)).toBe("loading");
    expect(kycView(undefined, true, false)).toBe("error");
    expect(kycView({ status: "IN_REVIEW" }, false, false)).toBe("checking");
    expect(kycView({ status: "IN_REVIEW" }, false, true)).toBe("review");
    // A failed poll keeps the last answer on screen.
    expect(kycView({ status: "IN_REVIEW" }, true, false)).toBe("checking");
    expect(kycView({ status: "APPROVED" }, false, false)).toBe("approved");
    expect(kycView({ status: "REJECTED" }, false, true)).toBe("rejected");
    expect(kycView({ status: "NOT_STARTED" }, false, false)).toBe("none");
  });
});
