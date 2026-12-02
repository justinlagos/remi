import type { ActivityStatus } from "@/lib/api";

/**
 * Transfer states grouped the way people ask about them. Activity's filters use these, and Remi's
 * home lists what is not finished yet (in progress, and what needs the person). Cancelled
 * transfers show under All only.
 */
export const TRANSFER_GROUPS = {
  ALL: [],
  IN_PROGRESS: ["CREATED", "PAID_IN", "CONVERTING", "SETTLING", "PAYING_OUT"],
  COMPLETED: ["COMPLETED"],
  REFUNDED: ["REFUNDED"],
  ATTENTION: ["AWAITING_PAYMENT", "UNDER_REVIEW", "FAILED"],
} satisfies Record<string, ActivityStatus[]>;

/** Not finished: still moving, or waiting on the person or on a review. */
export const UNFINISHED: ActivityStatus[] = [...TRANSFER_GROUPS.IN_PROGRESS, "AWAITING_PAYMENT", "UNDER_REVIEW"];
