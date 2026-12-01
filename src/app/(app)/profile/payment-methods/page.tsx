"use client";

import { useEffect, useRef, useState } from "react";
import { EmptyState, PageHeader, RowsSkeleton } from "@/components/page";
import { AddCardDialog, MethodRow, RemoveMethodDialog } from "@/components/profile/payment-methods";
import { useToast } from "@/components/primitives/toast";
import { Button, ErrorState, Icon } from "@/components/ui";
import { api, type PaymentMethod } from "@/lib/api";
import { useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";

/**
 * The saved ways to pay (`GET /payment-methods`): make one the default, remove one after a
 * confirmation, add a card through the simulated provider, or add bank transfer.
 */
export default function PaymentMethodsPage() {
  const methods = useQuery(() => api.getPaymentMethods(), []);
  const { toast } = useToast();
  const [removing, setRemoving] = useState<PaymentMethod | null>(null);
  const [defaulting, setDefaulting] = useState<string | null>(null);
  const [addingBank, setAddingBank] = useState(false);
  const [failure, setFailure] = useState<Error | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const list = methods.data;
  const hasBank = list?.some((method) => method.type === "BANK_TRANSFER") ?? true;

  // After the list reloads, focus goes to the named method's label, or to the list heading
  // when the method has gone, so keyboard and screen reader users stay in the list.
  const focusAfterReload = useRef<string | null>(null);
  function reloadAndFocus(id = "") {
    focusAfterReload.current = id;
    methods.reload();
  }
  useEffect(() => {
    const id = focusAfterReload.current;
    if (id === null || methods.loading || !methods.data) return;
    focusAfterReload.current = null;
    (document.getElementById(`method-${id}`) ?? heading.current)?.focus();
  }, [methods.loading, methods.data]);

  async function makeDefault(method: PaymentMethod) {
    setDefaulting(method.id);
    setFailure(null);
    try {
      await api.setDefaultPaymentMethod(method.id);
      toast({ title: t("profile.methods.defaultSet", { label: method.label }) });
      reloadAndFocus(method.id);
    } catch (reason) {
      setFailure(reason instanceof Error ? reason : new Error(t("error.generic")));
    } finally {
      setDefaulting(null);
    }
  }

  async function addBank() {
    setAddingBank(true);
    setFailure(null);
    try {
      const method = await api.addPaymentMethod({ type: "BANK_TRANSFER" });
      toast({ title: t("profile.methods.bankAdded") });
      reloadAndFocus(method.id);
    } catch (reason) {
      setFailure(reason instanceof Error ? reason : new Error(t("error.generic")));
    } finally {
      setAddingBank(false);
    }
  }

  return (
    <div className="stack stack--lg">
      <PageHeader back="/profile" title={t("profile.methods.title")} lead={t("profile.methods.lead")} />
      <section className="section" aria-labelledby="methods-saved">
        <h2 id="methods-saved" ref={heading} tabIndex={-1}>{t("profile.methods.saved")}</h2>
        {failure && <ErrorState title={t("profile.methods.failed")} error={failure} />}
        {methods.error ? <ErrorState error={methods.error} onRetry={methods.reload} />
          : !list ? <div className="card card--list"><RowsSkeleton count={2} figure={false} label={t("profile.methods.loading")} /></div>
          : list.length === 0 ? <EmptyState icon="card" title={t("profile.methods.empty")} body={t("profile.methods.emptyBody")} />
          : (
            <ul className="card card--list profile-methods">
              {list.map((method) => (
                <MethodRow key={method.id} method={method} busy={defaulting === method.id}
                  onMakeDefault={() => void makeDefault(method)} onRemove={() => setRemoving(method)} />
              ))}
            </ul>
          )}
      </section>
      <section className="section" aria-labelledby="methods-add">
        <h2 id="methods-add">{t("profile.methods.add")}</h2>
        <div className="cluster profile-add">
          <AddCardDialog onAdded={(method) => { toast({ title: t("profile.methods.cardAdded", { label: method.label }) }); reloadAndFocus(method.id); }} />
          {list && !hasBank && (
            <Button variant="secondary" loading={addingBank} onClick={addBank}><Icon name="bank" />{t("profile.methods.addBank")}</Button>
          )}
        </div>
      </section>
      <RemoveMethodDialog method={removing} onClose={() => setRemoving(null)}
        onRemoved={(method) => { setRemoving(null); toast({ title: t("profile.methods.removed", { label: method.label }) }); reloadAndFocus(); }} />
    </div>
  );
}
