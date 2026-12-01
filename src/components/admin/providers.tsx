"use client";

import { useState, type FormEvent } from "react";
import { CheckboxField, TextField, focusFirstInvalid } from "@/components/form";
import { PageHeader } from "@/components/page";
import { Button, ErrorState, Skeleton } from "@/components/ui";
import { adminApi } from "@/lib/api";
import type { ProviderControls } from "@/lib/api/admin";
import { useQuery } from "@/lib/use-query";
import { t, type MessageKey } from "@/messages/en";
import { CHOICE_CONTROLS, CONTROL_CHOICES, DEFAULT_PROVIDER_CONTROLS, NUMBER_LIMITS, type ChoiceControl } from "./controls";
import { formatClock } from "./parts";

type NumberControl = keyof typeof NUMBER_LIMITS;
const NUMBER_CONTROLS = Object.keys(NUMBER_LIMITS) as NumberControl[];
type Numbers = Record<NumberControl, string>;

const numbersOf = (controls: ProviderControls): Numbers => ({ kycDelaySeconds: String(controls.kycDelaySeconds), stepSeconds: String(controls.stepSeconds) });
const parseNumber = (text: string) => (text.trim() === "" ? Number.NaN : Number(text.trim().replace(",", ".")));

/** The error for a number control, or undefined when it is in range and on its step. */
function numberError(key: NumberControl, text: string): string | undefined {
  const { min, max, step } = NUMBER_LIMITS[key];
  const value = parseNumber(text);
  const onStep = Number.isFinite(value) && Math.abs(Math.round(value / step) * step - value) < 1e-9;
  return Number.isFinite(value) && value >= min && value <= max && onStep ? undefined : t("admin.providers.error.range", { min, max });
}

export function ProvidersScreen() {
  const query = useQuery(() => adminApi.getProviderControls(), []);
  return (
    <div className="stack stack--lg">
      <PageHeader title={t("admin.providers.title")} lead={t("admin.providers.lead")} />
      {query.error ? <ErrorState error={query.error} onRetry={query.reload} />
        : !query.data ? <Skeleton height={200} count={3} />
        : <ControlsForm initial={query.data} />}
    </div>
  );
}

/**
 * Every provider control, each with what it does in plain words. Save sends them all; Reset to
 * defaults sends the values a fresh demo starts with. Either way the result is said in a status
 * line, with the time, so it is clear what is in force.
 */
function ControlsForm({ initial }: { initial: ProviderControls }) {
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [numbers, setNumbers] = useState<Numbers>(() => numbersOf(initial));
  const [errors, setErrors] = useState<Partial<Record<NumberControl, string>>>({});
  const [busy, setBusy] = useState<"save" | "reset" | null>(null);
  const [message, setMessage] = useState("");
  const [failure, setFailure] = useState<Error | null>(null);

  const dirty = CHOICE_CONTROLS.some((key) => draft[key] !== saved[key]) || draft.agentAvailable !== saved.agentAvailable
    || NUMBER_CONTROLS.some((key) => parseNumber(numbers[key]) !== saved[key]);

  function change(next: Partial<ProviderControls>) {
    setDraft((previous) => ({ ...previous, ...next }));
    setMessage("");
  }

  async function send(controls: ProviderControls, kind: "save" | "reset") {
    setBusy(kind);
    setFailure(null);
    setMessage("");
    try {
      const result = await adminApi.setProviderControls(controls);
      setSaved(result);
      setDraft(result);
      setNumbers(numbersOf(result));
      setErrors({});
      const time = formatClock(new Date().toISOString());
      setMessage(t(kind === "save" ? "admin.providers.saved" : "admin.providers.resetDone", { time }));
    } catch (reason) {
      setFailure(reason instanceof Error ? reason : new Error(t("error.generic")));
    } finally {
      setBusy(null);
    }
  }

  function save(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const found = { kycDelaySeconds: numberError("kycDelaySeconds", numbers.kycDelaySeconds), stepSeconds: numberError("stepSeconds", numbers.stepSeconds) };
    setErrors(found);
    if (focusFirstInvalid(NUMBER_CONTROLS.map((key) => [`control-${key}`, found[key]]))) return;
    void send({ ...draft, kycDelaySeconds: parseNumber(numbers.kycDelaySeconds), stepSeconds: parseNumber(numbers.stepSeconds) }, "save");
  }

  return (
    <form className="admin-controls" noValidate onSubmit={save}>
      <div className="admin-grid admin-grid--controls">
        {CHOICE_CONTROLS.map((key) => <ChoiceGroup key={key} control={key} value={draft[key]} onValue={(value) => change({ [key]: value } as Partial<ProviderControls>)} />)}
        {NUMBER_CONTROLS.map((key) => (
          <div key={key} className="card admin-control">
            <TextField id={`control-${key}`} label={<span className="admin-control__label">{t(`admin.control.${key}` as MessageKey)}</span>}
              help={t(`admin.control.${key}.help` as MessageKey)} type="number" inputMode="decimal" required
              min={NUMBER_LIMITS[key].min} max={NUMBER_LIMITS[key].max} step={NUMBER_LIMITS[key].step}
              value={numbers[key]} error={errors[key]}
              onValue={(value) => { setNumbers((previous) => ({ ...previous, [key]: value })); setMessage(""); }} />
          </div>
        ))}
        <fieldset className="card admin-control" aria-describedby="control-agentAvailable-help">
          <legend className="admin-control__legend">{t("admin.control.agentAvailable")}</legend>
          <p id="control-agentAvailable-help" className="admin-control__help">{t("admin.control.agentAvailable.help")}</p>
          <CheckboxField id="control-agentAvailable" label={t("admin.control.agentAvailable.label")} checked={draft.agentAvailable}
            onChecked={(checked) => change({ agentAvailable: checked })} />
        </fieldset>
      </div>
      <div className="admin-actions">
        <div className="admin-actions__text">
          <p className="admin-actions__status" role="status">{message}</p>
          {!message && <p className="admin-actions__note">{t(dirty ? "admin.providers.unsaved" : "admin.providers.upToDate")}</p>}
        </div>
        <div className="admin-actions__buttons">
          <Button variant="neutral" loading={busy === "reset"} onClick={() => { if (!busy) void send(DEFAULT_PROVIDER_CONTROLS, "reset"); }}>{t("admin.providers.reset")}</Button>
          <Button type="submit" loading={busy === "save"}>{t(busy === "save" ? "admin.providers.saving" : "admin.providers.save")}</Button>
        </div>
        {failure && <div className="admin-actions__error"><ErrorState title={t("admin.providers.failed")} error={failure} /></div>}
      </div>
    </form>
  );
}

function ChoiceGroup({ control, value, onValue }: { control: ChoiceControl; value: string; onValue: (value: string) => void }) {
  const helpId = `control-${control}-help`;
  return (
    <fieldset className="card admin-control" aria-describedby={helpId}>
      <legend className="admin-control__legend">{t(`admin.control.${control}` as MessageKey)}</legend>
      <p id={helpId} className="admin-control__help">{t(`admin.control.${control}.help` as MessageKey)}</p>
      <div className="admin-options">
        {(CONTROL_CHOICES[control] as readonly string[]).map((choice) => {
          const id = `control-${control}-${choice}`;
          return (
            <label key={choice} className="admin-option" htmlFor={id}>
              <input id={id} type="radio" name={control} value={choice} checked={value === choice}
                aria-labelledby={`${id}-label`} aria-describedby={`${id}-hint`} onChange={() => onValue(choice)} />
              <span className="admin-option__text">
                <span id={`${id}-label`} className="admin-option__title">{t(`admin.control.${control}.${choice}` as MessageKey)}</span>
                <span id={`${id}-hint`} className="admin-option__hint">{t(`admin.control.${control}.${choice}.hint` as MessageKey)}</span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
