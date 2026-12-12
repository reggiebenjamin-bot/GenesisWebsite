/**
 * Text message (SMS) consent wording for the Genesis AI website.
 *
 * Carriers review this wording when the texting number is registered
 * (A2P 10DLC), so every form and the privacy policy read from here.
 *
 * SMS_LEGAL_NAME is the legal business that sends the texts. It must match
 * the business registered with the carriers. Change it here only, for
 * example once a Genesis entity of its own is formed and registered.
 */
export const SMS_BRAND = "Genesis AI";
export const SMS_LEGAL_NAME = "Power Land Group Inc";

export const SMS_CONSENT_TEXT =
  `I agree to receive text messages from ${SMS_BRAND}, a brand of ${SMS_LEGAL_NAME}, ` +
  "at the mobile number I provided about my request, including replies to my questions, " +
  "scheduling, and follow-up on my assessment or consultation. Message frequency varies. " +
  "Msg & data rates may apply. Reply STOP to opt out, HELP for help. " +
  "Consent is not a condition of purchase.";

export const SMS_PRIVACY_PARAGRAPHS: readonly string[] = [
  `If you check the text message box on one of our forms, ${SMS_BRAND}, a brand of ${SMS_LEGAL_NAME}, may text the mobile number you gave us about your request: replies to your questions, scheduling, and follow-up on your assessment or consultation. We do not send marketing or promotional text messages.`,
  "Checking the box is optional and is not a condition of any purchase. Message frequency varies. Message and data rates may apply. Reply STOP at any time to stop receiving texts, or HELP for help.",
  "No mobile information will be shared with third parties or affiliates for marketing or promotional purposes. Text messaging originator opt-in data and consent will not be shared with any third parties.",
];
