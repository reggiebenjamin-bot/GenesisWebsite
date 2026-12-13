/*
 * The short objection FAQ that closes each funnel page: setup, users, third
 * party costs, whether a person approves what goes out, and whether Genesis
 * replaces the phone or CRM. The answers use the one approved price line and
 * the one approval line the rest of the site uses, so nothing drifts.
 *
 * No path aliases in this file: the test imports it directly under Node.
 */

/** Mirrors components/ui/FaqList FaqItem. Kept local so Node can import this file without JSX. */
export type FaqItem = { question: string; answer: string };

const SETUP: FaqItem = {
  question: "What does it cost to get started?",
  answer:
    "Levels are $750, $1,750 and $4,500 a month, each with a one time setup fee of $500, $1,500 and $10,000. The setup fee is charged once with the first month. See the pricing page for what each Level covers.",
};

const USERS: FaqItem = {
  question: "How many people can use it?",
  answer:
    "Level 01 covers 1 user, Level 02 covers up to 5, and Level 03 covers up to 25. More than 25 people is Genesis Enterprise, scoped on a call.",
};

const THIRD_PARTY: FaqItem = {
  question: "Are there third party costs on top?",
  answer:
    "Plan prices cover Genesis. Third party licenses and usage, such as outside software or messaging charges, are separate unless stated.",
};

const APPROVAL: FaqItem = {
  question: "Does a person approve what goes out?",
  answer:
    "New outreach, like a first message to a customer, is drafted and waits for a person on your team to approve it under your name. Routine replies, such as answering a common question from information you approve or confirming a booked time, follow rules you set. You decide where that line sits.",
};

const REPLACE: FaqItem = {
  question: "Do I have to replace my phone or CRM?",
  answer:
    "Usually not. Genesis reviews your current setup first and keeps the systems that work. Whether it connects to your current phone or CRM depends on the tools you run, and compatibility is confirmed during the free business check so you know before you commit.",
};

const AFTER_PAYMENT: FaqItem = {
  question: "What happens right after I pay?",
  answer:
    "You get a welcome email with a short intake form, and you pick a time for a kickoff call where we confirm your goals and the tools you use. Within one business day we put the first pieces of your setup in place, and we check in with you at the end of the first week.",
};

const SETUP_PROCESS: FaqItem = {
  question: "How does setup work?",
  answer:
    "After the kickoff we connect your phone, messages, and calendar, load the facts Genesis may answer from, and set the rules for what replies automatically and what waits for your approval. You review it before it goes live, and we adjust from there.",
};

const CANCELLATION: FaqItem = {
  question: "Can I cancel?",
  answer:
    "Yes. The monthly plan runs month to month, so you can cancel the subscription. The one time setup fee is charged once and does not recur. We confirm the exact terms with you in writing before you start.",
};

/**
 * The objection answers every funnel page carries, in order. The lead in
 * question is tuned to the vertical so the first question reads naturally.
 * Setup cost comes first, then the material questions before a substantial
 * setup payment: what happens right after payment, how setup proceeds, who
 * can use it, third party costs, who approves what goes out, whether you can
 * cancel, and whether Genesis replaces the phone or CRM.
 */
export function funnelFaqs(opening?: FaqItem): readonly FaqItem[] {
  return [
    ...(opening ? [opening] : []),
    SETUP,
    AFTER_PAYMENT,
    SETUP_PROCESS,
    USERS,
    THIRD_PARTY,
    APPROVAL,
    CANCELLATION,
    REPLACE,
  ];
}
