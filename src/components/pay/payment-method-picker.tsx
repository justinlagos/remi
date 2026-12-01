"use client";

import { useEffect, useEffectEvent, useId, useState } from "react";
import { RowsSkeleton } from "@/components/page";
import { ErrorState, Icon } from "@/components/ui";
import { api, type PaymentMethod } from "@/lib/api";
import { useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";

const ADD_BANK = "__bank_transfer";

/**
 * Chooses how to pay for one transfer: the saved methods as a radio group, the default first
 * chosen, with Bank transfer always on offer (added on the spot if it is not saved yet).
 */
export function PaymentMethodPicker({ value, onChange, legend = t("pay.method.legend") }: {
  value: string | null; onChange: (method: PaymentMethod) => void; legend?: string;
}) {
  const name = useId();
  const query = useQuery(() => api.getPaymentMethods(), []);
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<Error | null>(null);
  const methods = query.data;
  const choose = useEffectEvent(onChange);

  // Nothing chosen yet: start on the default.
  useEffect(() => {
    if (value || !methods?.length) return;
    choose(methods.find((method) => method.isDefault) ?? methods[0]!);
  }, [value, methods]);

  if (query.error) return <ErrorState error={query.error} onRetry={query.reload} />;
  if (!methods) return <RowsSkeleton count={2} figure={false} />;

  async function addBankTransfer() {
    setAdding(true);
    setAddError(null);
    try {
      const created = await api.addPaymentMethod({ type: "BANK_TRANSFER" });
      onChange(created);
      query.reload();
    } catch (reason) {
      setAddError(reason instanceof Error ? reason : new Error(t("error.generic")));
    } finally {
      setAdding(false);
    }
  }

  const hasBank = methods.some((method) => method.type === "BANK_TRANSFER");
  return (
    <fieldset className="pay-methods" aria-busy={adding || undefined}>
      <legend className="pay-methods__legend">{legend}</legend>
      {methods.length === 0 && <p className="text-secondary">{t("pay.method.empty")}</p>}
      {methods.map((method) => (
        <label key={method.id} className="pay-method" data-checked={method.id === value || undefined}>
          <input type="radio" name={name} value={method.id} checked={method.id === value} onChange={() => onChange(method)} />
          <span className="pay-method__mark" aria-hidden="true"><Icon name={method.type === "CARD" ? "card" : "bank"} /></span>
          <span className="pay-method__body">
            <span className="pay-method__title">
              {method.label}
              {method.isDefault && <span className="pay-method__tag">{t("pay.method.default")}</span>}
            </span>
            <span className="pay-method__meta">
              {method.type === "CARD"
                ? [method.expires && t("pay.method.expires", { date: method.expires }), t("pay.method.cardHelp")].filter(Boolean).join(" · ")
                : t("pay.method.bankHelp")}
            </span>
          </span>
        </label>
      ))}
      {!hasBank && (
        <label className="pay-method">
          <input type="radio" name={name} value={ADD_BANK} checked={false} disabled={adding} onChange={() => void addBankTransfer()} />
          <span className="pay-method__mark" aria-hidden="true"><Icon name="bank" /></span>
          <span className="pay-method__body">
            <span className="pay-method__title">{t("pay.method.bankTransfer")}</span>
            <span className="pay-method__meta">{t("pay.method.bankHelp")}</span>
          </span>
        </label>
      )}
      {addError && <ErrorState title={t("pay.method.addFailed")} error={addError} />}
    </fieldset>
  );
}
