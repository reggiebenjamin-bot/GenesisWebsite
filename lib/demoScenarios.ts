/*
 * The scenario data behind the interactive Genesis demo (components/demo).
 *
 * One scenario per vertical. Each runs the same honest flow the product runs:
 * Ava answers from approved information and offers a time, Hawk sets the next
 * step and its owner, Darius drafts the first contact, a person approves what
 * goes out, and Susan lines up the follow up. Every scenario therefore carries
 * the four AI employees and the one human approval, and every scenario ends at
 * the free business check.
 *
 * Everything here is clearly labeled sample data. No real customers, no
 * invented results, no metrics, no prices, no promises. Visitor copy avoids em
 * and en dashes and the banned funding words, and makes no universal claim.
 *
 * No path aliases in this file: the test imports it directly under Node.
 */

export type DemoPersonaId = "ava" | "hawk" | "darius" | "susan";

/** The acting party on a step: one of the four AI employees, or the human who approves. */
export type DemoActor = DemoPersonaId | "you";

export type DemoPersona = { id: DemoPersonaId; name: string; role: string };

/** The four AI employees, in the order they appear on the rail. */
export const demoPersonas: readonly DemoPersona[] = [
  { id: "ava", name: "Ava", role: "Front desk" },
  { id: "hawk", name: "Hawk", role: "Lead and ops" },
  { id: "darius", name: "Darius", role: "Sales" },
  { id: "susan", name: "Susan", role: "Marketing" },
];

/* ── the UI artifacts each step shows ─────────────────────────────────── */

export type DemoMessage = { from: "them" | "ava"; name: string; text: string; time?: string };

export type DemoArtifact =
  /** A text thread, optionally with a set of times Ava offers. */
  | {
      kind: "thread";
      channel: string;
      messages: readonly DemoMessage[];
      offer?: { label: string; times: readonly string[] };
    }
  /** A task card: the next step, who owns it, and when. */
  | {
      kind: "task";
      title: string;
      owner: string;
      due: string;
      status: string;
      checklist?: readonly string[];
    }
  /** A draft message prepared for a person to approve. */
  | {
      kind: "draft";
      channel: string;
      to: string;
      subject?: string;
      body: string;
      /** A note shown under the draft; the approve step adds the Approve control itself. */
      note?: string;
    }
  /** A pipeline card and its stages, for follow up that is lined up. */
  | {
      kind: "pipeline";
      card: { title: string; meta: readonly string[] };
      stages: readonly { label: string; state: "done" | "current" | "todo" }[];
      next?: string;
    }
  /** A deal board with lanes, for the real estate Level 03 view. */
  | {
      kind: "board";
      lanes: readonly { name: string; cards: readonly { title: string; tag?: string }[] }[];
      note?: string;
    };

export type DemoStep = {
  actor: DemoActor;
  /** A short label of what happens on this step. */
  action: string;
  /** One plain sentence describing the step for the reader and for screen readers. */
  caption: string;
  artifact: DemoArtifact;
  /** The one human approval. The component renders an Approve button the visitor clicks. */
  approve?: boolean;
};

export type DemoCta = { label: string; href: string };

export type DemoScenario = {
  id: string;
  /** The vertical label shown on the demo frame. */
  label: string;
  /** The concrete problem, in plain words. */
  hook: string;
  /** The outcome this scenario moves toward, in one line. */
  outcome: string;
  steps: readonly DemoStep[];
  /** The primary call to action. Always the free business check. */
  primaryCta: DemoCta;
  /** The secondary call to action: where pricing for this vertical lives. */
  secondaryCta: DemoCta;
  /** Real estate Level 03 shows a live deal board; its badge marks that. */
  level03?: boolean;
};

/** The end of every demo: the free business check, then pricing. */
export const DEMO_PRIMARY_CTA: DemoCta = { label: "Get your free business check", href: "/check" };
export const DEMO_SECONDARY_CTA: DemoCta = { label: "See pricing", href: "/pricing" };

const approveNote = "Nothing sends on its own. A person on your team reads it first and approves it.";

/* ── scenarios ────────────────────────────────────────────────────────── */

const home: DemoScenario = {
  id: "home",
  label: "Texas service business, missed call at 7 PM",
  hook: "The phone rings at 7 PM while the crew is finishing a job, and no one can pick it up.",
  outcome: "A missed call turns into a booked visit by the morning, with a person approving every message.",
  steps: [
    {
      actor: "ava",
      action: "Texts the missed call back",
      caption: "Ava texts the missed caller back, answers from information you approved, and offers two times.",
      artifact: {
        kind: "thread",
        channel: "Text message",
        messages: [
          { from: "them", name: "Sample caller", text: "Called about a water heater that quit. Are you open?", time: "7:02 PM" },
          {
            from: "ava",
            name: "Ava",
            text: "This is the front desk at Sample Plumbing Co. Sorry we missed you. We can take a look tomorrow. Would morning or afternoon suit you better?",
            time: "7:02 PM",
          },
          { from: "them", name: "Sample caller", text: "Morning works.", time: "7:05 PM" },
        ],
        offer: { label: "Times Ava offered", times: ["Tue 9:00 AM", "Tue 10:30 AM"] },
      },
    },
    {
      actor: "hawk",
      action: "Sets the next step and owner",
      caption: "Hawk puts the lead on the board with a next step and the person who owns it.",
      artifact: {
        kind: "task",
        title: "Confirm Tuesday 9:00 AM visit for the water heater call",
        owner: "Marcus, lead tech",
        due: "Today",
        status: "Open",
        checklist: ["Hold Tuesday 9:00 AM", "Confirm the address", "Send what to expect"],
      },
    },
    {
      actor: "darius",
      action: "Drafts the first contact",
      caption: "Darius drafts the confirmation text, in your voice, ready for a person to read.",
      artifact: {
        kind: "draft",
        channel: "Text message",
        to: "Sample caller",
        body: "You are set for Tuesday at 9:00 AM. A tech will text when they are on the way. If anything changes, reply here and we will move it.",
        note: "Draft prepared from the approved template.",
      },
    },
    {
      actor: "you",
      approve: true,
      action: "A person approves it",
      caption: "You read the draft and approve it. This is the one click the visitor makes.",
      artifact: {
        kind: "draft",
        channel: "Text message",
        to: "Sample caller",
        body: "You are set for Tuesday at 9:00 AM. A tech will text when they are on the way. If anything changes, reply here and we will move it.",
        note: approveNote,
      },
    },
    {
      actor: "susan",
      action: "Lines up the follow up",
      caption: "Susan lines up a reminder before the visit and a review request to send after the job.",
      artifact: {
        kind: "pipeline",
        card: { title: "Water heater visit", meta: ["Sample caller", "Tuesday 9:00 AM", "Owner: Marcus"] },
        stages: [
          { label: "Missed call", state: "done" },
          { label: "Texted back", state: "done" },
          { label: "Visit booked", state: "done" },
          { label: "Reminder set", state: "current" },
          { label: "Review request", state: "todo" },
        ],
        next: "Reminder goes out Monday evening. A review request is lined up for after the visit.",
      },
    },
  ],
  primaryCta: DEMO_PRIMARY_CTA,
  secondaryCta: DEMO_SECONDARY_CTA,
};

const business: DemoScenario = {
  id: "business",
  label: "Service business, quote follow up",
  hook: "A customer asks for a quote, gets it, and then both sides go quiet because no one owns the next message.",
  outcome: "The quote gets followed up, the appointment gets confirmed, and a review request goes out after the job.",
  steps: [
    {
      actor: "ava",
      action: "Answers and offers a time",
      caption: "Ava answers the question from approved information and offers a time to walk the quote.",
      artifact: {
        kind: "thread",
        channel: "Text message",
        messages: [
          { from: "them", name: "Sample customer", text: "Got the quote for the roof repair. Can someone explain the two options?", time: "11:14 AM" },
          {
            from: "ava",
            name: "Ava",
            text: "Happy to walk you through both options from Sample Roofing. Would a quick call tomorrow morning or Thursday afternoon be easier?",
            time: "11:15 AM",
          },
        ],
        offer: { label: "Times Ava offered", times: ["Wed 9:30 AM", "Thu 2:00 PM"] },
      },
    },
    {
      actor: "hawk",
      action: "Sets the next step and owner",
      caption: "Hawk opens a follow up task on the quote and assigns it to the estimator.",
      artifact: {
        kind: "task",
        title: "Follow up on the roof repair quote, options A and B",
        owner: "Priya, estimator",
        due: "Tomorrow",
        status: "Open",
        checklist: ["Confirm the Wednesday call", "Resend the quote PDF", "Note the chosen option"],
      },
    },
    {
      actor: "darius",
      action: "Drafts the follow up",
      caption: "Darius drafts the follow up message that keeps the quote moving.",
      artifact: {
        kind: "draft",
        channel: "Email",
        to: "Sample customer",
        subject: "Your roof repair quote, two options",
        body: "Thanks again for the chance to quote the roof repair. I attached both options so they are easy to compare. We have Wednesday at 9:30 AM open for a quick call if that helps.",
        note: "Draft prepared from the approved template.",
      },
    },
    {
      actor: "you",
      approve: true,
      action: "A person approves it",
      caption: "You read the draft and approve it before anything goes to the customer.",
      artifact: {
        kind: "draft",
        channel: "Email",
        to: "Sample customer",
        subject: "Your roof repair quote, two options",
        body: "Thanks again for the chance to quote the roof repair. I attached both options so they are easy to compare. We have Wednesday at 9:30 AM open for a quick call if that helps.",
        note: approveNote,
      },
    },
    {
      actor: "susan",
      action: "Confirms and lines up a review",
      caption: "Susan confirms the appointment and lines up a Google review request for after the job.",
      artifact: {
        kind: "pipeline",
        card: { title: "Roof repair quote", meta: ["Sample customer", "Call Wed 9:30 AM", "Owner: Priya"] },
        stages: [
          { label: "Quote sent", state: "done" },
          { label: "Followed up", state: "done" },
          { label: "Appointment confirmed", state: "current" },
          { label: "Review request", state: "todo" },
        ],
        next: "A Google review request is lined up to send after the job is complete.",
      },
    },
  ],
  primaryCta: DEMO_PRIMARY_CTA,
  secondaryCta: DEMO_SECONDARY_CTA,
};

const realEstate: DemoScenario = {
  id: "real-estate",
  label: "Real estate, a new seller lead",
  hook: "A seller inquiry comes in through a portal, and the first agent to answer well usually wins the listing.",
  outcome: "The seller gets a guided first touch, lands in the right lane, and shows up booked on the live deal board.",
  level03: true,
  steps: [
    {
      actor: "ava",
      action: "Answers and offers a time",
      caption: "Ava replies to the seller from approved information and offers a time to talk.",
      artifact: {
        kind: "thread",
        channel: "Text message",
        messages: [
          { from: "them", name: "Sample seller", text: "Thinking about selling the house on Maple. What is it worth now?", time: "4:48 PM" },
          {
            from: "ava",
            name: "Ava",
            text: "Great to hear from you about the Maple Street home. The team can pull recent sales nearby and talk it through. Would tomorrow morning or evening work for a call?",
            time: "4:49 PM",
          },
        ],
        offer: { label: "Times Ava offered", times: ["Tue 10:00 AM", "Tue 6:00 PM"] },
      },
    },
    {
      actor: "hawk",
      action: "Routes to the seller lane",
      caption: "Hawk routes the lead into the seller lane with a next step and an owner.",
      artifact: {
        kind: "task",
        title: "Guided first touch for the Maple Street seller lead",
        owner: "Dana, listing agent",
        due: "Today",
        status: "Open",
        checklist: ["Lane: Seller", "Pull nearby recent sales", "Hold Tuesday 10:00 AM call"],
      },
    },
    {
      actor: "darius",
      action: "Drafts the first touch",
      caption: "Darius drafts the guided first touch for the seller, ready for the agent to read.",
      artifact: {
        kind: "draft",
        channel: "Email",
        to: "Sample seller",
        subject: "Your Maple Street home",
        body: "Thanks for reaching out about selling on Maple Street. Before our call I can gather recent sales nearby so we look at real numbers together. Tuesday at 10:00 AM is open on my side if that works.",
        note: "Draft prepared from the approved template.",
      },
    },
    {
      actor: "you",
      approve: true,
      action: "A person approves it",
      caption: "You read the first touch and approve it before it reaches the seller.",
      artifact: {
        kind: "draft",
        channel: "Email",
        to: "Sample seller",
        subject: "Your Maple Street home",
        body: "Thanks for reaching out about selling on Maple Street. Before our call I can gather recent sales nearby so we look at real numbers together. Tuesday at 10:00 AM is open on my side if that works.",
        note: approveNote,
      },
    },
    {
      actor: "susan",
      action: "Books it on the deal board",
      caption: "Susan lines up the follow up and the seller shows up booked on the live deal board.",
      artifact: {
        kind: "board",
        lanes: [
          {
            name: "Seller lane",
            cards: [
              { title: "Maple Street seller", tag: "Call booked Tue 10:00 AM" },
              { title: "Oak Avenue seller", tag: "Follow up Thu" },
            ],
          },
          {
            name: "Buyer lane",
            cards: [{ title: "Sample buyer, first home", tag: "Showing Sat" }],
          },
        ],
        note: "The live deal board comes with Level 03. Sample data shown.",
      },
    },
  ],
  primaryCta: DEMO_PRIMARY_CTA,
  secondaryCta: { label: "See Real Estate Edition pricing", href: "/packs/real_estate/pricing" },
};

const lending: DemoScenario = {
  id: "lending",
  label: "Funding office, a borrower inquiry",
  hook: "A borrower inquiry arrives, the file needs documents, and status gets scattered across inboxes and notes.",
  outcome: "Intake is guided, documents are followed up, and file status sits in one view with an owner and a next step.",
  steps: [
    {
      actor: "ava",
      action: "Takes the intake",
      caption: "Ava answers the borrower from approved information, starts intake, and offers a time to talk.",
      artifact: {
        kind: "thread",
        channel: "Text message",
        messages: [
          { from: "them", name: "Sample borrower", text: "Looking into financing for a small purchase. What do you need from me?", time: "9:21 AM" },
          {
            from: "ava",
            name: "Ava",
            text: "Thanks for reaching out to Sample Funding Office. To get started we usually need a few basics and two recent statements. Would a short call this morning or afternoon be easier?",
            time: "9:22 AM",
          },
        ],
        offer: { label: "Times Ava offered", times: ["Today 11:00 AM", "Today 3:30 PM"] },
      },
    },
    {
      actor: "hawk",
      action: "Sets the next step and owner",
      caption: "Hawk opens the file with a next step and the person who owns it.",
      artifact: {
        kind: "task",
        title: "Collect intake documents for the Sample borrower file",
        owner: "Renee, processor",
        due: "Today",
        status: "Open",
        checklist: ["Request two recent statements", "Confirm the amount", "Book the 11:00 AM call"],
      },
    },
    {
      actor: "darius",
      action: "Drafts the document request",
      caption: "Darius drafts the document follow up so the file does not stall quietly.",
      artifact: {
        kind: "draft",
        channel: "Email",
        to: "Sample borrower",
        subject: "A couple of documents to get started",
        body: "Thanks for the call interest. To move forward we need two recent statements and a photo ID. You can reply with them here whenever it is convenient, and we will take it from there.",
        note: "Draft prepared from the approved template.",
      },
    },
    {
      actor: "you",
      approve: true,
      action: "A person approves it",
      caption: "You read the request and approve it before it reaches the borrower.",
      artifact: {
        kind: "draft",
        channel: "Email",
        to: "Sample borrower",
        subject: "A couple of documents to get started",
        body: "Thanks for the call interest. To move forward we need two recent statements and a photo ID. You can reply with them here whenever it is convenient, and we will take it from there.",
        note: approveNote,
      },
    },
    {
      actor: "susan",
      action: "Shows file status in one view",
      caption: "Susan keeps the follow up moving so file status stays in one view with its owner and next step.",
      artifact: {
        kind: "pipeline",
        card: { title: "Sample borrower file", meta: ["Owner: Renee", "Next: documents", "Call 11:00 AM"] },
        stages: [
          { label: "Inquiry", state: "done" },
          { label: "Intake", state: "done" },
          { label: "Documents requested", state: "current" },
          { label: "Review", state: "todo" },
        ],
        next: "Document reminders are lined up so the file keeps moving. Genesis is software and does not lend, place or arrange funding.",
      },
    },
  ],
  primaryCta: DEMO_PRIMARY_CTA,
  secondaryCta: { label: "See Lending Edition pricing", href: "/packs/lending/pricing" },
};

const leadscout: DemoScenario = {
  id: "leadscout",
  label: "Leadscout, a prospect list you provide",
  hook: "You hand over a prospect list, and then it sits there because first contact and follow up take time no one has.",
  outcome: "Hawk sets next steps, Darius drafts first contact, a person approves, and contacted people stay in the pipeline.",
  steps: [
    {
      actor: "hawk",
      action: "Works the prospect list",
      caption: "Hawk takes the prospect list you provide and sets a next step for each name.",
      artifact: {
        kind: "task",
        title: "Prepare first contact for the provided prospect list",
        owner: "Hawk, with your approval",
        due: "This week",
        status: "In progress",
        checklist: ["12 prospects on the list", "Group by first contact ready", "Flag anyone who replies for a person"],
      },
    },
    {
      actor: "darius",
      action: "Drafts first contact",
      caption: "Darius drafts first contact for a prospect, in your voice, ready to approve.",
      artifact: {
        kind: "draft",
        channel: "Email",
        to: "Sample prospect",
        subject: "A quick hello from Sample Co",
        body: "I came across your work and thought there might be a fit with what we do. No pitch here, just wanted to open the door. If it is worth a short chat, I am glad to find a time that works for you.",
        note: "Draft prepared from the approved template.",
      },
    },
    {
      actor: "you",
      approve: true,
      action: "A person approves it",
      caption: "You read the first contact and approve it before it goes out under your name.",
      artifact: {
        kind: "draft",
        channel: "Email",
        to: "Sample prospect",
        subject: "A quick hello from Sample Co",
        body: "I came across your work and thought there might be a fit with what we do. No pitch here, just wanted to open the door. If it is worth a short chat, I am glad to find a time that works for you.",
        note: approveNote,
      },
    },
    {
      actor: "ava",
      action: "Answers the reply",
      caption: "When a prospect replies, Ava answers from approved information and offers a time.",
      artifact: {
        kind: "thread",
        channel: "Email",
        messages: [
          { from: "them", name: "Sample prospect", text: "Thanks for reaching out. What would a chat cover?", time: "Tue" },
          {
            from: "ava",
            name: "Ava",
            text: "Good question. A short call would cover how your team works today and whether we are a fit, with no pressure either way. Would later this week suit you?",
            time: "Tue",
          },
        ],
        offer: { label: "Times Ava offered", times: ["Thu 1:00 PM", "Fri 10:00 AM"] },
      },
    },
    {
      actor: "susan",
      action: "Keeps the pipeline moving",
      caption: "Susan keeps contacted people in the pipeline with follow up lined up on a steady rhythm.",
      artifact: {
        kind: "pipeline",
        card: { title: "Sample prospect", meta: ["Source: your list", "Replied Tue", "Owner: you"] },
        stages: [
          { label: "On the list", state: "done" },
          { label: "First contact", state: "done" },
          { label: "Replied", state: "current" },
          { label: "Follow up", state: "todo" },
        ],
        next: "Prospects who do not reply stay in the pipeline for a later follow up, not dropped.",
      },
    },
  ],
  primaryCta: DEMO_PRIMARY_CTA,
  secondaryCta: DEMO_SECONDARY_CTA,
};

const howItWorks: DemoScenario = {
  id: "how-it-works",
  label: "One lead, end to end",
  hook: "You want to see the whole flow before you decide, not a list of features.",
  outcome: "Watch one lead move from first contact to follow up, with a person approving what goes out.",
  steps: [
    {
      actor: "ava",
      action: "Answers and offers a time",
      caption: "Ava answers a new lead from approved information and offers a time.",
      artifact: {
        kind: "thread",
        channel: "Text message",
        messages: [
          { from: "them", name: "Sample lead", text: "Saw your site. Do you handle jobs in my area?", time: "2:31 PM" },
          {
            from: "ava",
            name: "Ava",
            text: "We do. Thanks for reaching out to Sample Co. I can have someone take a look and talk it through. Would tomorrow morning or afternoon be better?",
            time: "2:31 PM",
          },
        ],
        offer: { label: "Times Ava offered", times: ["Wed 9:00 AM", "Wed 1:00 PM"] },
      },
    },
    {
      actor: "hawk",
      action: "Sets the next step and owner",
      caption: "Hawk puts the lead on the board with a clear next step and an owner.",
      artifact: {
        kind: "task",
        title: "First call with the new website lead",
        owner: "Sam, operations",
        due: "Tomorrow",
        status: "Open",
        checklist: ["Confirm the area", "Hold Wednesday 9:00 AM", "Prepare the first call"],
      },
    },
    {
      actor: "darius",
      action: "Drafts the first contact",
      caption: "Darius drafts the first contact so the lead hears back quickly and clearly.",
      artifact: {
        kind: "draft",
        channel: "Email",
        to: "Sample lead",
        subject: "Thanks for reaching out",
        body: "Thanks for reaching out through the site. We do work in your area and would be glad to take a look. Wednesday at 9:00 AM is open if that suits you, and we can adjust from there.",
        note: "Draft prepared from the approved template.",
      },
    },
    {
      actor: "you",
      approve: true,
      action: "A person approves it",
      caption: "You read the draft and approve it. Nothing reaches the lead until you do.",
      artifact: {
        kind: "draft",
        channel: "Email",
        to: "Sample lead",
        subject: "Thanks for reaching out",
        body: "Thanks for reaching out through the site. We do work in your area and would be glad to take a look. Wednesday at 9:00 AM is open if that suits you, and we can adjust from there.",
        note: approveNote,
      },
    },
    {
      actor: "susan",
      action: "Lines up the follow up",
      caption: "Susan lines up the follow up so the lead does not go quiet while the team is busy.",
      artifact: {
        kind: "pipeline",
        card: { title: "New website lead", meta: ["Owner: Sam", "Call Wed 9:00 AM", "Source: website"] },
        stages: [
          { label: "New lead", state: "done" },
          { label: "Answered", state: "done" },
          { label: "Call booked", state: "current" },
          { label: "Follow up", state: "todo" },
        ],
        next: "A reminder is lined up before the call and a check in after it.",
      },
    },
  ],
  primaryCta: DEMO_PRIMARY_CTA,
  secondaryCta: DEMO_SECONDARY_CTA,
};

const capitalDesk: DemoScenario = {
  id: "capital-desk",
  label: "Capital desk, a new funding inquiry",
  hook: "A funding inquiry comes in, the file needs documents, and no one is sure who owns the next step.",
  outcome: "The inquiry is taken in, documents are reviewed and followed up, and the file sits in one view with an owner and a next step.",
  steps: [
    {
      actor: "ava",
      action: "Takes the inquiry",
      caption: "Ava answers the inquiry from approved information, starts intake, and offers a time to talk.",
      artifact: {
        kind: "thread",
        channel: "Text message",
        messages: [
          { from: "them", name: "Sample inquiry", text: "Reaching out about a funding request for a small project. Where do we start?", time: "10:04 AM" },
          {
            from: "ava",
            name: "Ava",
            text: "Thanks for reaching out to Sample Capital Desk. To open the file we usually start with a few basics and two recent statements. Would a short call this morning or afternoon be easier?",
            time: "10:05 AM",
          },
        ],
        offer: { label: "Times Ava offered", times: ["Today 11:30 AM", "Today 2:00 PM"] },
      },
    },
    {
      actor: "hawk",
      action: "Opens the file and sets the owner",
      caption: "Hawk opens the deal file with a next step and the person who owns it.",
      artifact: {
        kind: "task",
        title: "Open the Sample deal file and gather intake documents",
        owner: "Renee, processor",
        due: "Today",
        status: "Open",
        checklist: ["Confirm the amount and use", "Request two recent statements", "Book the 11:30 AM call"],
      },
    },
    {
      actor: "darius",
      action: "Drafts the document request",
      caption: "Darius drafts the document request so the file does not stall quietly during review.",
      artifact: {
        kind: "draft",
        channel: "Email",
        to: "Sample inquiry",
        subject: "A couple of documents to open your file",
        body: "Thanks for the call. To start the review we need two recent statements and a photo ID. You can reply with them here whenever it is convenient, and we will take it from there.",
        note: "Draft prepared from the approved template.",
      },
    },
    {
      actor: "you",
      approve: true,
      action: "A person approves it",
      caption: "You read the request and approve it before it goes out on the file.",
      artifact: {
        kind: "draft",
        channel: "Email",
        to: "Sample inquiry",
        subject: "A couple of documents to open your file",
        body: "Thanks for the call. To start the review we need two recent statements and a photo ID. You can reply with them here whenever it is convenient, and we will take it from there.",
        note: approveNote,
      },
    },
    {
      actor: "susan",
      action: "Shows the file in one view",
      caption: "Susan keeps the review moving so the file stays in one view with its owner and next step.",
      artifact: {
        kind: "pipeline",
        card: { title: "Sample deal file", meta: ["Owner: Renee", "Next: document review", "Call 11:30 AM"] },
        stages: [
          { label: "Inquiry", state: "done" },
          { label: "Intake", state: "done" },
          { label: "Documents requested", state: "current" },
          { label: "Review", state: "todo" },
          { label: "Decision with a person", state: "todo" },
        ],
        next: "Document reminders are lined up so the file keeps moving. Genesis is software and does not lend, place or arrange funding.",
      },
    },
  ],
  primaryCta: DEMO_PRIMARY_CTA,
  secondaryCta: { label: "See the Lending Edition", href: "/lending" },
};

export const demoScenarios: readonly DemoScenario[] = [
  home,
  business,
  realEstate,
  lending,
  capitalDesk,
  leadscout,
  howItWorks,
];

export type DemoScenarioId = (typeof demoScenarios)[number]["id"];

export function demoScenario(id: string): DemoScenario {
  const scenario = demoScenarios.find((candidate) => candidate.id === id);
  if (!scenario) throw new Error(`No demo scenario for "${id}". Add it to lib/demoScenarios.ts.`);
  return scenario;
}

/** The AI employees that appear in a scenario, in persona order. */
export function scenarioPersonas(scenario: DemoScenario): readonly DemoPersonaId[] {
  const present = new Set(scenario.steps.map((step) => step.actor).filter((actor): actor is DemoPersonaId => actor !== "you"));
  return demoPersonas.map((persona) => persona.id).filter((id) => present.has(id));
}
