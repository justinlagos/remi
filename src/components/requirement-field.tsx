"use client";

import type { RecipientField } from "@/lib/api/types";
import { t } from "@/messages/en";
import { SelectField, TextField } from "./fields";

/** Renders one backend-described field. The backend supplies the label, help text and options. */
export function RequirementField({ id, field, value, error, onValue }: {
  id: string; field: RecipientField; value: string; error?: string; onValue: (value: string) => void;
}) {
  const help = [field.helpText, field.example && t("field.example", { example: field.example })].filter(Boolean).join(" ") || undefined;
  const shared = { id, label: field.label, help, error, required: field.required, value, onValue };
  return field.type === "select"
    ? <SelectField {...shared} options={field.options ?? []} />
    : <TextField {...shared} inputMode={field.inputMode} />;
}
