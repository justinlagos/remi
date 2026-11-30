import { t } from "@/messages/en";
import type { RecipientField } from "./api/types";

/**
 * Validation for forms described by the backend (see `RecipientField` in the contract).
 * The rules come from the field definition; nothing here is specific to one currency.
 */
export type FieldRules = Pick<RecipientField, "key" | "label" | "type" | "required" | "minLength" | "maxLength" | "pattern" | "example" | "options" | "inputMode">;
export type FieldProblem = "required" | "tooShort" | "tooLong" | "format" | "option";

/** Values are compared and sent without surrounding spaces. */
export const normaliseValue = (value: string | undefined) => (value ?? "").trim();

/** A pattern must match the whole value. A pattern that is not a valid expression is skipped; the backend still validates on save. */
function matchesPattern(pattern: string, value: string): boolean {
  try {
    return new RegExp(`^(?:${pattern})$`).test(value);
  } catch {
    return true;
  }
}

/** Returns the first rule the value breaks, or null when it is acceptable. */
export function checkField(field: FieldRules, raw: string | undefined): FieldProblem | null {
  const value = normaliseValue(raw);
  if (value === "") return field.required ? "required" : null;
  if (field.type === "select") return field.options?.some((option) => option.value === value) ? null : "option";
  if (field.minLength != null && value.length < field.minLength) return "tooShort";
  if (field.maxLength != null && value.length > field.maxLength) return "tooLong";
  if (field.pattern && !matchesPattern(field.pattern, value)) return "format";
  return null;
}

export function fieldErrorMessage(field: FieldRules, problem: FieldProblem): string {
  const label = field.label;
  const unit = t(field.inputMode === "numeric" ? "field.unit.digits" : "field.unit.characters");
  switch (problem) {
    case "required": return t(field.type === "select" ? "field.error.choose" : "field.error.required", { label });
    case "option": return t("field.error.choose", { label });
    case "tooShort":
      return field.minLength === field.maxLength
        ? t("field.error.exactLength", { label, count: field.minLength ?? 0, unit })
        : t("field.error.tooShort", { label, count: field.minLength ?? 0, unit });
    case "tooLong":
      return field.minLength === field.maxLength
        ? t("field.error.exactLength", { label, count: field.maxLength ?? 0, unit })
        : t("field.error.tooLong", { label, count: field.maxLength ?? 0, unit });
    case "format":
      return field.example ? t("field.error.formatExample", { label, example: field.example }) : t("field.error.format", { label });
  }
}

/** Error message per field key. Fields without a problem are left out. */
export function validateFields(fields: FieldRules[], values: Record<string, string>): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const field of fields) {
    const problem = checkField(field, values[field.key]);
    if (problem) errors[field.key] = fieldErrorMessage(field, problem);
  }
  return errors;
}

/** What to show for a value: the option label for a select, the value itself otherwise. */
export function displayValue(field: FieldRules, value: string): string {
  return field.type === "select" ? field.options?.find((option) => option.value === value)?.label ?? value : value;
}

/** The values to send: only the described fields, trimmed, without empty optional ones. */
export function cleanValues(fields: FieldRules[], values: Record<string, string>): Record<string, string> {
  const clean: Record<string, string> = {};
  for (const field of fields) {
    const value = normaliseValue(values[field.key]);
    if (value !== "") clean[field.key] = value;
  }
  return clean;
}
