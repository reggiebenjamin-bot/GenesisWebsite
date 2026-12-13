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

/**
 * The five objection answers every funnel page carries, in order. The lead in
 * question is tuned to the vertical so the first question reads naturally.
 */
export function funnelFaqs(opening?: FaqItem): readonly FaqItem[] {
  return [...(opening ? [opening] : []), SETUP, USERS, THIRD_PARTY, APPROVAL, REPLACE];
}
