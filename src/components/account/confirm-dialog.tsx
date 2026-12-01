"use client";

import { useRef, type ReactElement } from "react";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/primitives/dialog";
import { SheetContent } from "@/components/primitives/sheet";
import { Button, ErrorState } from "@/components/ui";
import { useMediaQuery } from "@/lib/use-media-query";

/**
 * A choice that cannot be undone (cancel a transfer, delete a recipient): a dialog on wider
 * screens, a bottom sheet on phones. Focus starts on the choice that changes nothing, and the
 * dialog stays open while the action is in flight, so a failure can be read in it.
 */
export function ConfirmDialog({ open, onOpenChange, trigger, title, body, confirmLabel, keepLabel, busy, error, errorTitle, onConfirm }: {
  open: boolean; onOpenChange: (open: boolean) => void; trigger: ReactElement;
  title: string; body: string; confirmLabel: string; keepLabel: string;
  busy: boolean; error: Error | null; errorTitle: string; onConfirm: () => void;
}) {
  const narrow = useMediaQuery("(max-width: 599.98px)");
  const keep = useRef<HTMLButtonElement>(null);
  const focusKeep = (event: Event) => { event.preventDefault(); keep.current?.focus(); };
  const content = (
    <>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{body}</DialogDescription>
      </DialogHeader>
      {error && <ErrorState title={errorTitle} error={error} />}
      <DialogFooter>
        <Button variant="negative" block loading={busy} onClick={onConfirm}>{confirmLabel}</Button>
        <DialogClose asChild><Button ref={keep} variant="neutral" block disabled={busy}>{keepLabel}</Button></DialogClose>
      </DialogFooter>
    </>
  );
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!busy) onOpenChange(next); }}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      {narrow
        ? <SheetContent side="bottom" onOpenAutoFocus={focusKeep}>{content}</SheetContent>
        : <DialogContent onOpenAutoFocus={focusKeep}>{content}</DialogContent>}
    </Dialog>
  );
}
