import { beforeEach, describe, expect, it } from "vitest";
import { mockApi } from "@/lib/api/mock";
import { resetMockStore } from "@/lib/api/mock-store";
import { countUnread, refreshUnreadNotifications, setUnreadNotificationCount, unreadLabel, unreadNotificationCount } from "./unread";

// The bell's count and name. The hook itself needs a browser; its store and helpers do not.

describe("unread notifications", () => {
  beforeEach(() => resetMockStore());

  it("counts only unread notifications", () => {
    const base = { kind: "TRANSFER" as const, title: "Transfer complete", body: "", createdAt: "2026-11-30T09:00:00Z", href: null };
    expect(countUnread([])).toBe(0);
    expect(countUnread([{ ...base, id: "a", read: false }, { ...base, id: "b", read: true }, { ...base, id: "c", read: false }])).toBe(2);
  });

  it("names the bell with the count, in words", () => {
    expect(unreadLabel(null)).toBe("Notifications");
    expect(unreadLabel(0)).toBe("Notifications");
    expect(unreadLabel(1)).toBe("Notifications, 1 unread");
    expect(unreadLabel(12)).toBe("Notifications, 12 unread");
  });

  it("follows the backend: the seeded unread notice, then none once all are marked read", async () => {
    setUnreadNotificationCount(5);
    expect(unreadNotificationCount()).toBe(5);
    await refreshUnreadNotifications();
    expect(unreadNotificationCount()).toBe(1);
    await mockApi.markNotificationsRead();
    await refreshUnreadNotifications();
    expect(unreadNotificationCount()).toBe(0);
  });
});
