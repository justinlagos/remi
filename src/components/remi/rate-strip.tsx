"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { formatRate, formatTime } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";

/** Today's indicative rates from the platform, with the time they were set. */
export function RateStrip() {
  const query = useQuery(() => api.getCorridorRates(), []);
  const list = useRef<HTMLUListElement>(null);
  // True while more pairs sit off to the side; the end of the list then fades (remi.css).
  const [more, setMore] = useState(false);
  useEffect(() => {
    const element = list.current;
    if (!element) return;
    const update = () => setMore(element.scrollLeft + element.clientWidth < element.scrollWidth - 1);
    update();
    element.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => { element.removeEventListener("scroll", update); observer.disconnect(); };
  }, [query.data]);
  if (query.error) {
    return (
      <div className="remi-rates remi-rates--failed">
        <p>{t("remi.rates.failed")}</p>
        <button type="button" className="remi-link" onClick={query.reload}>{t("remi.rates.retry")}</button>
      </div>
    );
  }
  if (!query.data) {
    return <div className="remi-rates" role="status" aria-label={t("remi.rates.loading")}><span className="skeleton remi-rates__skeleton" /></div>;
  }
  if (!query.data.length) return <p className="remi-rates remi-rates--none">{t("remi.rates.none")}</p>;
  const asOf = query.data.reduce((latest, rate) => (rate.asOf > latest ? rate.asOf : latest), query.data[0]!.asOf);
  return (
    <section className="remi-rates" aria-label={t("remi.rates.label")}>
      <ul ref={list} className="remi-rates__list" tabIndex={0} aria-label={t("remi.rates.label")} data-more={more || undefined}>
        {query.data.map((rate) => (
          <li key={`${rate.sourceCurrency}-${rate.targetCurrency}`} className="remi-rates__pair">
            {t("remi.rates.pair", { source: rate.sourceCurrency, rate: formatRate(rate.rate), target: rate.targetCurrency })}
          </li>
        ))}
      </ul>
      <p className="remi-rates__time"><time dateTime={asOf}>{t("remi.rates.asOf", { time: formatTime(asOf) })}</time></p>
    </section>
  );
}
