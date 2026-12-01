"use client";

import { useId, useState, type FormEvent } from "react";
import { CheckboxField } from "@/components/form";
import { PageHeader } from "@/components/page";
import { useToast } from "@/components/primitives/toast";
import { Button, ErrorState, Icon, Skeleton } from "@/components/ui";
import { api, type Preferences } from "@/lib/api";
import { useQuery } from "@/lib/use-query";
import { t, type MessageKey } from "@/messages/en";

const NOTICES: Preferences["recipientNotice"][] = ["SMS", "EMAIL", "BOTH"];

/** Email receipts, how recipients hear about a transfer, and product news (`PATCH /profile/preferences`). */
export default function PreferencesPage() {
  const profile = useQuery(() => api.getProfile(), []);
  return (
    <div className="stack stack--lg">
      <PageHeader back="/profile" title={t("profile.prefs.title")} lead={t("profile.prefs.lead")} />
      {profile.error ? <ErrorState error={profile.error} onRetry={profile.reload} />
        : !profile.data ? <Skeleton height={320} label={t("profile.prefs.loading")} />
        : <PreferencesForm initial={profile.data.preferences} />}
    </div>
  );
}

function PreferencesForm({ initial }: { initial: Preferences }) {
  const [draft, setDraft] = useState<Preferences>(initial);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Error | null>(null);
  const [saved, setSaved] = useState(false);
  const { toast } = useToast();
  const name = useId();
  const change = (next: Partial<Preferences>) => { setDraft((current) => ({ ...current, ...next })); setSaved(false); };

  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setFailure(null);
    try {
      const profile = await api.updatePreferences(draft);
      setDraft(profile.preferences);
      setSaved(true);
      toast({ title: t("profile.prefs.saved") });
    } catch (reason) {
      setFailure(reason instanceof Error ? reason : new Error(t("error.generic")));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card form profile-prefs enter" onSubmit={save} noValidate>
      <fieldset className="profile-fieldset">
        <legend className="profile-fieldset__legend">{t("profile.prefs.you")}</legend>
        <CheckboxField id="pref-receipts" label={t("profile.prefs.emailReceipts")} checked={draft.emailReceipts} onChecked={(value) => change({ emailReceipts: value })} />
        <CheckboxField id="pref-news" label={t("profile.prefs.productNews")} checked={draft.productNews} onChecked={(value) => change({ productNews: value })} />
      </fieldset>
      <fieldset className="profile-fieldset">
        <legend className="profile-fieldset__legend">{t("profile.prefs.recipient")}</legend>
        <div className="profile-options">
          {NOTICES.map((notice) => (
            <label key={notice} className="profile-option" data-checked={draft.recipientNotice === notice || undefined}>
              <input type="radio" name={name} value={notice} checked={draft.recipientNotice === notice} onChange={() => change({ recipientNotice: notice })} />
              <span className="profile-option__title">{t(`profile.prefs.notice.${notice}` as MessageKey)}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {failure && <ErrorState title={t("profile.prefs.failed")} error={failure} />}
      <div className="profile-prefs__actions">
        <Button type="submit" loading={busy}>{t("profile.prefs.save")}</Button>
        {/* The toast announces the save; this line keeps it in view beside the button. */}
        {saved && <p className="profile-prefs__saved" aria-hidden="true"><Icon name="check" />{t("profile.prefs.saved")}</p>}
      </div>
    </form>
  );
}
