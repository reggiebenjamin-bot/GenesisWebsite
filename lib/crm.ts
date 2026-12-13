/*
 * Optional, vendor-neutral current-systems discovery, asked at managed checkout
 * and in the free business check. Genesis records the buyer's answer so the
 * team understands what the operation already uses. It is optional, names no
 * single vendor, and makes no provisioning assumption: Genesis reviews the
 * current setup on the call rather than planning to replace it.
 *
 * No path aliases in this file: tests import it directly under Node.
 */

export type SystemsChoice = "crm" | "spreadsheets" | "none";

export const SYSTEMS_QUESTION = "How do you manage leads and customers today?";

/** The answers, in the order they are offered. `label` is what a person reads. */
export const systemsOptions: readonly { value: SystemsChoice; label: string }[] = [
  { value: "crm", label: "A CRM" },
  { value: "spreadsheets", label: "Spreadsheets or email" },
  { value: "none", label: "Nothing formal yet" },
];

/** A systems choice from a stored key or a label. Empty when the answer is unknown. */
export function systemsChoice(value: unknown): SystemsChoice | "" {
  if (typeof value !== "string") return "";
  const raw = value.trim().toLowerCase();
  const hit = systemsOptions.find(
    (option) => option.value === raw || option.label.toLowerCase() === raw,
  );
  return hit ? hit.value : "";
}

/** A form may send a label or a stored key. Return the label either way. */
export function systemsAnswer(value: unknown): string {
  return systemsLabel(systemsChoice(value));
}

export function systemsLabel(choice: SystemsChoice | ""): string {
  return systemsOptions.find((option) => option.value === choice)?.label ?? "";
}

/** The systems answer on a Stripe Checkout Session, read from its custom fields. */
export function systemsFromSession(session: Record<string, unknown>): SystemsChoice | "" {
  const fields = Array.isArray(session.custom_fields) ? session.custom_fields : [];
  for (const field of fields) {
    if (!field || typeof field !== "object") continue;
    const entry = field as Record<string, unknown>;
    if (entry.key !== "systems") continue;
    const dropdown = entry.dropdown as Record<string, unknown> | undefined;
    const choice = systemsChoice(dropdown?.value);
    if (choice) return choice;
  }
  return "";
}

/** The Stripe Checkout dropdown. Optional, so a buyer can leave it blank. */
export function systemsCheckoutField() {
  return {
    key: "systems",
    label: { type: "custom" as const, custom: SYSTEMS_QUESTION },
    type: "dropdown" as const,
    optional: true,
    dropdown: {
      options: systemsOptions.map((option) => ({ label: option.label, value: option.value })),
    },
  };
}
