"use client";

import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/primitives/sheet";
import { SimulatedBadge } from "@/components/pay";
import { Icon } from "@/components/ui";
import { api } from "@/lib/api";
import { useMediaQuery } from "@/lib/use-media-query";
import { useDebounced, useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";
import { Conversations } from "./conversations";
import { RateStrip } from "./rate-strip";
import { RemiMark } from "./remi-mark";
import { ThreadProvider } from "./thread-state";
import { ThreadView } from "./thread-view";

/**
 * The Remi home: the conversation with Remi, today's rates, and the list of conversations (a
 * column from 1024 px, a sheet below that). Mounted once by the /remi layout, so moving between
 * conversations keeps the rates and the list in place.
 *
 * Routes: /remi opens the latest conversation if it was used in the last half hour, otherwise a
 * new one, which shows Remi's home; /remi/new starts
 * a new one, /remi/[threadId] opens that one. A new conversation is created on its first message.
 */
export function RemiScreen() {
  const params = useParams<{ threadId?: string }>();
  const router = useRouter();
  const routeId = params.threadId && params.threadId !== "new" ? params.threadId : null;
  const atRoot = params.threadId === undefined;

  const status = useQuery(() => api.getAgentStatus(), []);
  const [search, setSearch] = useState("");
  const term = useDebounced(search);
  const threads = useQuery(() => api.getThreads(term.trim() || undefined), [term]);
  const wide = useMediaQuery("(min-width: 1024px)");
  const phone = useMediaQuery("(max-width: 599.98px)");
  const [sheetOpen, setSheetOpen] = useState(false);

  // A conversation created from a draft keeps its draft's key, so the reply streaming in is not lost.
  const [adopted, setAdopted] = useState<Record<string, string>>({});
  const [draftKey, setDraftKey] = useState(1);
  const providerKey = routeId ? adopted[routeId] ?? routeId : `draft-${draftKey}`;

  // /remi: pick up the latest conversation if it was in use in the last half hour (a slip may be
  // waiting); otherwise open on the home, with older conversations one tap away in the list.
  const recent = threads.data?.[0];
  const latest = atRoot && !term && recent && isRecent(recent.updatedAt) ? recent.id : undefined;
  useEffect(() => {
    if (latest) router.replace(`/remi/${latest}`, { scroll: false });
  }, [latest, router]);

  // The new conversation keeps its draft's key; its address changes once the first reply is in,
  // so nothing moves while the reply is streaming.
  const onCreated = useCallback((id: string) => {
    setAdopted((current) => ({ ...current, [id]: `draft-${draftKey}` }));
  }, [draftKey]);
  const reloadThreads = threads.reload;
  const onTurnDone = useCallback((id: string) => {
    reloadThreads();
    if (routeId !== id) router.replace(`/remi/${id}`, { scroll: false });
  }, [reloadThreads, routeId, router]);

  function startNew() {
    setSheetOpen(false);
    setDraftKey((key) => key + 1);
    router.push("/remi/new");
  }

  const waitingForLatest = atRoot && (!threads.data && !threads.error || !!latest);
  const list = (inSheet: boolean) => (
    <Conversations query={threads} search={search} onSearch={setSearch} currentId={routeId} onNew={startNew}
      onPick={inSheet ? () => setSheetOpen(false) : undefined} idPrefix={inSheet ? "sheet" : "panel"}
      title={inSheet ? <SheetTitle className="remi-threads__title">{t("remi.threads.title")}</SheetTitle> : undefined} />
  );

  return (
    <div className="remi">
      {wide && <aside className="remi__panel" aria-label={t("remi.threads.title")}>{list(false)}</aside>}
      <section className="remi__chat" aria-labelledby="remi-title">
        <header className="remi-head">
          <div className="remi-head__who">
            <RemiMark />
            <div className="remi-head__text">
              <h1 className="remi-head__title" id="remi-title">{t("remi.title")}</h1>
              {/* The dot is green while Remi can reply; when it cannot, the conversation says so. */}
              <p className="remi-head__meta" data-available={status.data?.available === false ? undefined : ""}>{t("remi.aiLabel")}</p>
            </div>
            <SimulatedBadge className="remi-head__badge" />
          </div>
          {!wide && (
            <div className="remi-head__actions">
              <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
                <SheetTrigger asChild>
                  <button type="button" className="icon-btn" aria-label={t("remi.threads.open")}><Icon name="list" /></button>
                </SheetTrigger>
                <SheetContent side={phone ? "bottom" : "right"} className="remi-sheet" aria-describedby={undefined}>
                  <div className="remi-sheet__close">
                    <SheetClose asChild>
                      <button type="button" className="icon-btn" aria-label={t("common.close")}><Icon name="close" /></button>
                    </SheetClose>
                  </div>
                  {list(true)}
                </SheetContent>
              </Sheet>
              <button type="button" className="icon-btn" aria-label={t("remi.threads.new")} onClick={startNew}><Icon name="plus" /></button>
            </div>
          )}
        </header>
        <RateStrip />
        {waitingForLatest ? (
          <div className="remi-thread">
            <div className="remi-thread__skeleton" role="status" aria-label={t("remi.loading")}>
              <span className="skeleton remi-skeleton__bubble remi-skeleton__bubble--user" />
              <span className="skeleton remi-skeleton__bubble" />
            </div>
          </div>
        ) : (
          <ThreadProvider key={providerKey} threadId={routeId} onCreated={onCreated} onTurnDone={onTurnDone}>
            <ThreadView status={status.data} statusError={status.error} onRetryStatus={status.reload} />
          </ThreadProvider>
        )}
      </section>
    </div>
  );
}

/** How long a conversation counts as current: opening Remi within this picks it up again. */
const RESUME_WITHIN_MS = 30 * 60_000;

function isRecent(updatedAt: string): boolean {
  return Date.now() - Date.parse(updatedAt) < RESUME_WITHIN_MS;
}
