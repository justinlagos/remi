"use client";

import { useEffect, useRef } from "react";
import { TransferTimeline } from "@/components/pay";
import type { TransferDetail } from "@/lib/api";
import { useThread } from "../thread-state";

const ENDED: TransferDetail["status"][] = ["COMPLETED", "FAILED", "REFUNDED"];

/**
 * The live status of a transfer (the shared `TransferTimeline`, subscribed to the platform). When
 * the transfer ends, the thread is loaded again so the backend's receipt, or its plain
 * explanation of what went wrong, appears under it.
 */
export function StatusTimelineCard({ transferId }: { transferId: string }) {
  const thread = useThread();
  const box = useRef<HTMLDivElement>(null);
  const followed = useRef(false);
  const seen = useRef(false);
  const focus = thread.focusTransferId === transferId;
  const { focusTransfer } = thread;

  // Just confirmed with the PIN: the timeline takes focus, as the next step of the payment.
  useEffect(() => {
    if (!focus) return;
    box.current?.focus();
    focusTransfer(null);
  }, [focus, focusTransfer]);

  function onChange(transfer: TransferDetail) {
    const first = !seen.current;
    seen.current = true;
    if (followed.current || !ENDED.includes(transfer.status)) return;
    followed.current = true;
    // Already over when the thread was read: the backend's follow-up came with the thread.
    if (first) return;
    const index = (thread.thread?.messages ?? []).findIndex((message) => message.parts.some((part) => part.type === "CARD" && part.card.kind === "STATUS_TIMELINE" && part.card.transferId === transferId));
    void thread.reload({
      announce: true,
      // Something new after the timeline: the receipt or the explanation.
      until: (detail) => detail.messages.length > Math.max(index + 1, thread.thread?.messages.length ?? 0),
    });
  }

  return (
    <div className="remi-timeline" ref={box} tabIndex={-1}>
      <TransferTimeline id={transferId} headingLevel={3} onChange={onChange} />
    </div>
  );
}
