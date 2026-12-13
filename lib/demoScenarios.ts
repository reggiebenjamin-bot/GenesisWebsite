/*
 * The scenario data behind the interactive Genesis demo (components/demo).
 *
 * One scenario per vertical. Each runs the same honest flow the product runs:
 * the front desk answers a routine question from approved information and
 * offers a time (a routine reply that follows the rules you set), Hawk sets the
 * next step and its owner, Darius drafts genuinely new sales outreach for a
 * person to approve, a person approves it, and Susan prepares the marketing
 * follow up (a review request, a nurture note, or an invitation) that also
 * waits for approval. So the demo shows the one policy the rest of the site
 * states: routine replies follow approved rules, and new outreach waits for a
 * person. Every scenario carries the four AI employees and the one human
 * approval gate.
 *
 * Operational ownership (the next step and its owner) stays with Hawk, sales
 * outreach with Darius, and Susan does the visible marketing work (nurture,
 * check ins, review requests, invitations), so no AI employee does another's
 * job. The lending and capital desk flows also show the document workflow: a
 * file with the documents still needed, then the same file once one has
 * arrived and its status has moved.
 *
 * Interactive artifacts: where a scenario offers times, the visitor picks one
 * and the choice flows into the later cards through the %TIME% token, which the
 * demo component replaces with the picked time. Darius's pre approval draft and
 * Susan's prepared follow up are both editable. Nothing is sent; it is local
 * state only.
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
  /** A text thread, optionally with a set of times Ava offers for the visitor to pick. */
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
  /** A deal or borrower file: its documents, which have arrived and which are
      still needed, and the file status, for the lending and capital desk flows. */
  | {
      kind: "file";
      name: string;
      status: string;
      documents: readonly { label: string; state: "received" | "requested" }[];
      note?: string;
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
  /** The primary call to action. The free business check, or the church check on Ministry. */
  primaryCta: DemoCta;
  /** The secondary call to action: where pricing or the edition for this vertical lives. */
  secondaryCta: DemoCta;
  /** Real estate Level 03 shows a live deal board; its badge marks that. */
  level03?: boolean;
};

/** The end of a business demo: the free business check, then pricing. */
export const DEMO_PRIMARY_CTA: DemoCta = { label: "Get your free business check", href: "/check" };
export const DEMO_SECONDARY_CTA: DemoCta = { label: "See pricing", href: "/pricing" };

const approveNote = "This is new outreach, so it waits for a person. You read the draft and approve it before it goes out.";
/* Susan's prepared follow up is new outreach too, so it is drafted and held,
   not sent. It waits for the same approval the rest of the site describes. */
const followUpNote = "Prepared and lined up, not sent. Like the first message, it waits for a person to approve it. Edit it if you like.";
/* The funding disclaimer the lending and capital desk flows carry. */
const fundingLine = "Genesis is software and does not lend, place or arrange funding.";

/* ── scenarios ────────────────────────────────────────────────────────── */

const home: DemoScenario = {
  id: "home",
  label: "Texas service business, missed call at 7 PM",
  hook: "The phone rings at 7 PM while the crew is finishing a job, and no one can pick it up.",
  outcome: "A missed call turns into a booked visit, and a quote follow up goes out once a person approves it.",
  steps: [
    {
      actor: "ava",
      action: "Texts the missed call back",
      caption: "Ava texts the missed caller back and offers two times. This is a routine reply, answered from information you approved, under the rules you set.",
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
        offer: { label: "Pick a time Ava offered", times: ["Tuesday 9:00 AM", "Tuesday 10:30 AM"] },
      },
    },
    {
      actor: "hawk",
      action: "Sets the next step and owner",
      caption: "Hawk books the visit on the board and sets the sales next step: prepare a quote for the water heater.",
      artifact: {
        kind: "task",
        title: "Hold the %TIME% visit and prepare a water heater quote",
        owner: "Marcus, lead tech",
        due: "Today",
        status: "Open",
        checklist: ["Hold %TIME%", "Confirm the address", "Prepare replacement options and a quote"],
      },
    },
    {
      actor: "darius",
      action: "Drafts the quote follow up",
      caption: "Darius drafts a sales follow up that moves the water heater toward a quote, in your voice, ready for a person to read.",
      artifact: {
        kind: "draft",
        channel: "Text message",
        to: "Sample caller",
        body: "Thanks for calling Sample Plumbing Co. We will take a look %TIME% and bring a few replacement options with a written quote, so you can decide on the spot with no pressure. Any brand you prefer?",
        note: "Draft prepared from the approved template. Edit it if you like.",
      },
    },
    {
      actor: "you",
      approve: true,
      action: "A person approves it",
      caption: "You read the quote follow up and approve it before it goes to the caller.",
      artifact: {
        kind: "draft",
        channel: "Text message",
        to: "Sample caller",
        body: "Thanks for calling Sample Plumbing Co. We will take a look %TIME% and bring a few replacement options with a written quote, so you can decide on the spot with no pressure. Any brand you prefer?",
        note: approveNote,
      },
    },
    {
      actor: "susan",
      action: "Drafts the review and referral ask",
      caption: "Susan prepares a review request to send after the job, with a gentle referral ask.",
      artifact: {
        kind: "draft",
        channel: "Text message",
        to: "Sample caller",
        body: "Thanks for trusting Sample Plumbing Co with your water heater. If we did right by you, a quick Google review helps other neighbors find us. And if you know someone who needs work, we would be glad to help them too.",
        note: followUpNote,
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
  outcome: "The quote gets followed up, the appointment gets confirmed, and a review request is prepared for approval.",
  steps: [
    {
      actor: "ava",
      action: "Answers and offers a time",
      caption: "Ava answers the question from approved information and offers a time to walk the quote. This routine reply follows the rules you set.",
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
        offer: { label: "Pick a time Ava offered", times: ["Wednesday 9:30 AM", "Thursday 2:00 PM"] },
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
        checklist: ["Confirm the %TIME% call", "Resend the quote PDF", "Note the chosen option"],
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
        body: "Thanks again for the chance to quote the roof repair. I attached both options so they are easy to compare. We have %TIME% open for a quick call if that helps.",
        note: "Draft prepared from the approved template. Edit it if you like.",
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
        body: "Thanks again for the chance to quote the roof repair. I attached both options so they are easy to compare. We have %TIME% open for a quick call if that helps.",
        note: approveNote,
      },
    },
    {
      actor: "susan",
      action: "Drafts the review request",
      caption: "Susan prepares a Google review request to send after the job is complete.",
      artifact: {
        kind: "draft",
        channel: "Email",
        to: "Sample customer",
        subject: "How did the roof repair go?",
        body: "Thanks for choosing Sample Roofing for the repair. If you were happy with the work, a quick Google review would mean a lot and helps other homeowners find us. If anything fell short, tell us first so we can make it right.",
        note: followUpNote,
      },
    },
  ],
  primaryCta: DEMO_PRIMARY_CTA,
  secondaryCta: DEMO_SECONDARY_CTA,
};

const realEstate: DemoScenario = {
  id: "real-estate",
  label: "Real estate, a new seller lead",
  hook: "A seller inquiry comes in through a portal, and the reply that is fast and useful is the one that tends to get a call back.",
  outcome: "The seller gets a guided first touch, lands in the right lane, and shows up booked on the live deal board.",
  level03: true,
  steps: [
    {
      actor: "ava",
      action: "Answers and offers a time",
      caption: "Ava replies to the seller from approved information and offers a time to talk. This routine reply follows the rules you set.",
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
        offer: { label: "Pick a time Ava offered", times: ["Tuesday 10:00 AM", "Tuesday 6:00 PM"] },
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
        checklist: ["Lane: Seller", "Pull nearby recent sales", "Hold the %TIME% call"],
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
        body: "Thanks for reaching out about selling on Maple Street. Before our call I can gather recent sales nearby so we look at real numbers together. %TIME% is open on my side if that works.",
        note: "Draft prepared from the approved template. Edit it if you like.",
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
        body: "Thanks for reaching out about selling on Maple Street. Before our call I can gather recent sales nearby so we look at real numbers together. %TIME% is open on my side if that works.",
        note: approveNote,
      },
    },
    {
      actor: "susan",
      action: "Drafts the seller nurture",
      caption: "Susan prepares a stay in touch note for the seller, a short market update to keep them warm until they are ready to list.",
      artifact: {
        kind: "draft",
        channel: "Email",
        to: "Sample seller",
        subject: "A quick Maple Street market update",
        body: "Following up on your Maple Street home. A few comparable places nearby just sold, so I pulled a short update for you. No rush at all, I am glad to keep you posted until the timing feels right to list.",
        note: followUpNote,
      },
    },
    {
      actor: "hawk",
      action: "Shows the live deal board",
      caption: "Hawk keeps the deal board current, and the seller shows up booked on it.",
      artifact: {
        kind: "board",
        lanes: [
          {
            name: "Seller lane",
            cards: [
              { title: "Maple Street seller", tag: "Call booked %TIME%" },
              { title: "Oak Avenue seller", tag: "Follow up Thursday" },
            ],
          },
          {
            name: "Buyer lane",
            cards: [{ title: "Sample buyer, first home", tag: "Showing Saturday" }],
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
      caption: "Ava answers the borrower from approved information, starts intake, and offers a time to talk. This routine reply follows the rules you set.",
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
        offer: { label: "Pick a time Ava offered", times: ["Today 11:00 AM", "Today 3:30 PM"] },
      },
    },
    {
      actor: "hawk",
      action: "Opens the file in one view",
      caption: "Hawk opens the file and lists the documents it still needs, so its status sits in one view.",
      artifact: {
        kind: "file",
        name: "Sample borrower file",
        status: "Intake open",
        documents: [
          { label: "Photo ID", state: "requested" },
          { label: "Bank statement, most recent month", state: "requested" },
          { label: "Bank statement, prior month", state: "requested" },
        ],
        note: "Three documents are needed to start. None are in yet.",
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
        note: "Draft prepared from the approved template. Edit it if you like.",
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
      actor: "hawk",
      action: "Updates the file as documents arrive",
      caption: "The borrower sends a statement. It lands on the file, the needed list shortens, and the status moves to review.",
      artifact: {
        kind: "file",
        name: "Sample borrower file",
        status: "In review",
        documents: [
          { label: "Photo ID", state: "received" },
          { label: "Bank statement, most recent month", state: "received" },
          { label: "Bank statement, prior month", state: "requested" },
        ],
        note: "Two documents are in and the file moved to review. One statement is still needed.",
      },
    },
    {
      actor: "susan",
      action: "Drafts the check in",
      caption: "Susan prepares a steady check in so the borrower is not left waiting for the last document.",
      artifact: {
        kind: "draft",
        channel: "Email",
        to: "Sample borrower",
        subject: "One more document when you have a moment",
        body: "Thanks for sending those over. Your file is in review. When you get a chance, the prior month statement is the last piece we need, and then we can keep things moving. No rush, and reply here with any questions.",
        note: `${followUpNote} ${fundingLine}`,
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
        note: "Draft prepared from the approved template. Edit it if you like.",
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
      caption: "When a prospect replies, Ava answers from approved information and offers a time. This routine reply follows the rules you set.",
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
        offer: { label: "Pick a time Ava offered", times: ["Thursday 1:00 PM", "Friday 10:00 AM"] },
      },
    },
    {
      actor: "susan",
      action: "Drafts the follow up",
      caption: "For a prospect who has not replied, Susan prepares a light follow up so no one on the list is quietly dropped.",
      artifact: {
        kind: "draft",
        channel: "Email",
        to: "Sample prospect",
        subject: "Circling back",
        body: "Circling back on my note from last week. No pressure at all, I just did not want it to get lost. If a short chat would be useful I am glad to find a time, and if now is not right I will check back later in the quarter.",
        note: followUpNote,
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
  outcome: "Watch one lead move from first contact to follow up, with a person approving the new outreach.",
  steps: [
    {
      actor: "ava",
      action: "Answers and offers a time",
      caption: "Ava answers a new lead from approved information and offers a time. This routine reply follows the rules you set.",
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
        offer: { label: "Pick a time Ava offered", times: ["Wednesday 9:00 AM", "Wednesday 1:00 PM"] },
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
        checklist: ["Confirm the area", "Hold %TIME%", "Prepare the first call"],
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
        body: "Thanks for reaching out through the site. We do work in your area and would be glad to take a look. %TIME% is open if that suits you, and we can adjust from there.",
        note: "Draft prepared from the approved template. Edit it if you like.",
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
        body: "Thanks for reaching out through the site. We do work in your area and would be glad to take a look. %TIME% is open if that suits you, and we can adjust from there.",
        note: approveNote,
      },
    },
    {
      actor: "susan",
      action: "Drafts the follow up",
      caption: "Susan prepares a check in so the lead does not go quiet while the team is busy.",
      artifact: {
        kind: "draft",
        channel: "Email",
        to: "Sample lead",
        subject: "Looking forward to it",
        body: "Following up after our note. I wanted to make sure you have what you need before %TIME% and to say we are glad to help. Reply here anytime with questions, and we will see you then.",
        note: followUpNote,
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
      caption: "Ava answers the inquiry from approved information, starts intake, and offers a time to talk. This routine reply follows the rules you set.",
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
        offer: { label: "Pick a time Ava offered", times: ["Today 11:30 AM", "Today 2:00 PM"] },
      },
    },
    {
      actor: "hawk",
      action: "Opens the file in one view",
      caption: "Hawk opens the deal file and lists the documents it still needs, so its status sits in one view.",
      artifact: {
        kind: "file",
        name: "Sample deal file",
        status: "Intake open",
        documents: [
          { label: "Photo ID", state: "requested" },
          { label: "Bank statement, most recent month", state: "requested" },
          { label: "Use of funds summary", state: "requested" },
        ],
        note: "Three documents are needed to open the file. None are in yet.",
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
        note: "Draft prepared from the approved template. Edit it if you like.",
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
      actor: "hawk",
      action: "Updates the file as documents arrive",
      caption: "A statement arrives on the file. The needed list shortens and the status moves to review, all in one view.",
      artifact: {
        kind: "file",
        name: "Sample deal file",
        status: "In review",
        documents: [
          { label: "Photo ID", state: "received" },
          { label: "Bank statement, most recent month", state: "received" },
          { label: "Use of funds summary", state: "requested" },
        ],
        note: "Two documents are in and the file moved to review. The use of funds summary is still needed.",
      },
    },
    {
      actor: "susan",
      action: "Drafts the check in",
      caption: "Susan prepares a steady check in so the file does not go quiet while the last document is outstanding.",
      artifact: {
        kind: "draft",
        channel: "Email",
        to: "Sample inquiry",
        subject: "One more document to finish opening your file",
        body: "Thanks for sending those over. Your file is in review. When you have a moment, a short use of funds summary is the last piece we need to finish opening it. Reply here with any questions and we will take it from there.",
        note: `${followUpNote} ${fundingLine}`,
      },
    },
  ],
  primaryCta: DEMO_PRIMARY_CTA,
  secondaryCta: { label: "See the Lending Edition", href: "/lending" },
};

const ministry: DemoScenario = {
  id: "ministry",
  label: "Church, a first time guest on Sunday",
  hook: "A first time guest fills in a card on your website on Sunday, and by Monday the week fills up before anyone reaches out.",
  outcome: "The guest gets a warm welcome, lands with the right person on your team, and a follow up is lined up, with a person approving the note.",
  steps: [
    {
      actor: "ava",
      action: "Welcomes the guest",
      caption: "Hope, the church's name for Ava at your front desk, greets guests on your website and replies from the facts your church approved, offering a time to connect. This routine reply follows the rules you set.",
      artifact: {
        kind: "thread",
        channel: "Text message",
        messages: [
          { from: "them", name: "Sample guest", text: "Visited on Sunday with my kids and loved it. How do we get connected?", time: "Sun 12:10 PM" },
          {
            from: "ava",
            name: "Ava",
            text: "So glad you came to Sample Church. We would love to help you and your kids find your way around. Would a short chat this week or after the service on Sunday be easier?",
            time: "Sun 12:11 PM",
          },
        ],
        offer: { label: "Pick a time offered", times: ["Wednesday 6:30 PM", "Sunday 9:00 AM"] },
      },
    },
    {
      actor: "hawk",
      action: "Sets the next step and owner",
      caption: "Hawk puts the guest on the welcome list with a next step and the person who owns it.",
      artifact: {
        kind: "task",
        title: "Welcome the first time guest from Sunday",
        owner: "Pastor Lee, connections",
        due: "Today",
        status: "Open",
        checklist: ["Lane: First time guest", "Hold %TIME%", "Invite to the next step"],
      },
    },
    {
      actor: "darius",
      action: "Drafts the welcome note",
      caption: "Darius drafts the welcome note, in your church's voice, ready for a person to read.",
      artifact: {
        kind: "draft",
        channel: "Email",
        to: "Sample guest",
        subject: "So glad you visited",
        body: "Thank you for visiting Sample Church on Sunday. We would love to help you and your kids get connected and answer any questions. %TIME% works on our side if you would like a short chat.",
        note: "Draft prepared from the approved template. Edit it if you like.",
      },
    },
    {
      actor: "you",
      approve: true,
      action: "A person approves it",
      caption: "You read the welcome note and approve it before it reaches the guest.",
      artifact: {
        kind: "draft",
        channel: "Email",
        to: "Sample guest",
        subject: "So glad you visited",
        body: "Thank you for visiting Sample Church on Sunday. We would love to help you and your kids get connected and answer any questions. %TIME% works on our side if you would like a short chat.",
        note: approveNote,
      },
    },
    {
      actor: "susan",
      action: "Drafts the welcome invitation",
      caption: "Susan prepares an invite to the next newcomers gathering. Pastoral care itself stays with your pastors and staff.",
      artifact: {
        kind: "draft",
        channel: "Email",
        to: "Sample guest",
        subject: "An invite to our newcomers gathering",
        body: "So glad you and your kids visited Sample Church. We would love to have you at our next newcomers gathering, a relaxed hour to meet a few people and find where you might connect. No pressure to commit to anything, and we hope to see you there.",
        note: `${followUpNote} Pastoral care itself stays with your pastors and staff.`,
      },
    },
  ],
  primaryCta: { label: "Get your free church check", href: "/check?for=church" },
  secondaryCta: { label: "See the Ministry plans", href: "/ministry#levels" },
};

export const demoScenarios: readonly DemoScenario[] = [
  home,
  business,
  realEstate,
  lending,
  capitalDesk,
  leadscout,
  howItWorks,
  ministry,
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

/** The first set of times a scenario offers, used as the default picked time. */
export function scenarioDefaultTime(scenario: DemoScenario): string | null {
  for (const step of scenario.steps) {
    if (step.artifact.kind === "thread" && step.artifact.offer?.times.length) {
      return step.artifact.offer.times[0];
    }
  }
  return null;
}
