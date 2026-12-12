import Link from "next/link";
import { SMS_CONSENT_TEXT } from "@/lib/sms-consent";

/** Optional, unchecked text message consent box for any form with a phone field. */
export function SmsConsentCheckbox() {
  return (
    <label className="flex items-start gap-3 text-[0.85rem] leading-snug">
      <input
        type="checkbox"
        name="sms_consent"
        value="yes"
        defaultChecked={false}
        className="mt-1 size-4 shrink-0 accent-[var(--color-gold-dark)]"
      />
      <span>
        {SMS_CONSENT_TEXT} See our{" "}
        <Link href="/privacy" className="border-b border-ink/30">
          Privacy Policy
        </Link>{" "}
        and{" "}
        <Link href="/terms" className="border-b border-ink/30">
          Terms
        </Link>
        .
      </span>
    </label>
  );
}
