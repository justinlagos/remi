"use client";

import type { ReactNode } from "react";
import { useSession } from "@/components/session";
import { firstName, partOfDay } from "@/lib/format";
import { Icon } from "@/components/ui";
import { t } from "@/messages/en";
import { RemiMark } from "./remi-mark";

/**
 * An empty conversation opens the way a person would: Remi says hello by name, says what it can
 * do in one line, and asks who to pay. The home answers it straight under the question: the people
 * this person pays, then what is still on its way, then other things to ask. The one promise that
 * matters (nothing is paid without the PIN) closes the thought.
 */
export function RemiHello({ suggestions, home }: { suggestions: ReactNode; home?: ReactNode }) {
  const { state } = useSession();
  const name = state.status === "authenticated" ? firstName(state.session.user.name) : "";
  const hello = name ? t(`remi.greet.${partOfDay(new Date().getHours())}`, { name }) : t("remi.greet.anonymous");
  return (
    <section className="remi-hello" aria-labelledby="remi-hello-title">
      <h2 className="sr-only" id="remi-hello-title">{t("remi.greet.heading")}</h2>
      <div className="remi-msg remi-msg--remi">
        <RemiMark />
        <div className="remi-msg__body">
          <span className="sr-only">{t("remi.speakerRemi")} </span>
          <div className="remi-bubble"><p>{hello}</p><p>{t("remi.greet.body")}</p></div>
        </div>
      </div>
      {home}
      {suggestions && <div className="remi-hello__suggestions">{suggestions}</div>}
      <p className="remi-hello__trust"><Icon name="lock" size={16} />{t("remi.greet.trust")}</p>
    </section>
  );
}
