import Link from "next/link";
import { Card, ClosingBand, Points, SectionIntro, Sheet } from "@/components/ui/Blocks";
import { Button } from "@/components/ui/Button";
import { ConsultationButton } from "@/components/ui/ConsultationButton";
import { Eyebrow } from "@/components/ui/Section";
import { ProcessTimeline } from "@/components/home/ProcessTimeline";
import {
  aiEmployeePersonas,
} from "@/lib/aiEmployees";
import { editions, ministryEdition } from "@/lib/editions";
import { FUNDING_LINE } from "@/lib/legal";

const problems = [
  { title: "Missed calls", body: "The phone rings during a job or after hours, and the caller often tries the next name on the list." },
  { title: "Slow follow up", body: "When a reply waits until the next morning, the lead has often already moved on." },
  { title: "Scattered tools", body: "When your CRM, inbox, texts, spreadsheets and calendar are not connected, the next step can fall through." },
];

/** The four editions plus Ministry, so the church edition is in the selection. */
const editionCards = [...editions, ministryEdition];

const team = aiEmployeePersonas;

/** Chapters one to three: the problem, why Genesis exists, and Genesis OS with its editions. */
export function StoryOpening() {
  return (
    <>
      <Sheet surface="paper" rise aria-labelledby="story-problem-title">
        <SectionIntro
          layout="split"
          eyebrow="Chapter one. The problem"
          title="A missed call can be a job that goes to someone else."
          titleId="story-problem-title"
          aside={
            <p className="max-w-[42ch] text-[0.95rem] leading-relaxed text-muted-dark">
              When no one picks up, a caller often tries the next name on the list. A single booked visit can be worth a few hundred dollars, so a few missed calls a week can add up over a month.
            </p>
          }
        />
        <ul className="grid gap-4 md:grid-cols-3">
          {problems.map((p) => (
            <Card as="li" key={p.title}>
              <p className="text-[1.45rem] font-light tracking-[-0.03em]">{p.title}</p>
              <p className="mt-3 text-[0.95rem] leading-relaxed text-muted-dark">{p.body}</p>
            </Card>
          ))}
        </ul>
      </Sheet>

      <Sheet surface="ink" rise aria-labelledby="story-origin-title" className="site-section">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:items-end">
          <SectionIntro
            eyebrow="Chapter two. Why Genesis exists"
            title={<>I lived this problem before I <span className="text-gold-light">built the fix.</span></>}
            titleId="story-origin-title"
            className="mb-0"
          />
          <div className="grid gap-5 text-[1.05rem] leading-relaxed text-muted-light">
            <p>I spent years in lending and Texas real estate and watched good opportunities die in the gap between the first call and the follow up. More people cost too much. More apps made it worse.</p>
            <p>So I built AI employees that work like a team. They answer, follow up, prepare the work and hand a person the conversations that are ready. That team became Genesis.</p>
            <div className="mt-2 flex items-center gap-4">
              <div className="h-px w-10 bg-gold" />
              <p className="text-ivory">Reginald Benjamin <span className="text-muted-light">Founder of Genesis</span></p>
            </div>
          </div>
        </div>
      </Sheet>

      <Sheet surface="paper" rise aria-labelledby="story-os-title" className="site-section">
        <SectionIntro
          layout="split"
          eyebrow="Chapter three. Your AI team, your way of working"
          title="Genesis, your AI team. A chapter for every kind of business."
          titleId="story-os-title"
          aside={
            <p className="max-w-[44ch] text-[0.95rem] leading-relaxed text-muted-dark">
              The same team of AI employees works inside your calls, inbox, CRM, calendar and pipeline. Each edition below sets it up for how your kind of business runs. Choose the one built for you.
            </p>
          }
        />
        <ul className="grid gap-4 md:grid-cols-2">
          {editionCards.map((e) => (
            <Card as="li" key={e.name}>
              <Link href={e.href} className="group block">
                <Eyebrow className="text-gold-dark">Edition {e.no}</Eyebrow>
                <p className="mt-3 text-[1.7rem] font-light tracking-[-0.035em] group-hover:text-gold-dark">{e.name}</p>
                <p className="mt-3 text-[0.95rem] leading-relaxed text-muted-dark">{e.body}</p>
                <Points items={e.points} className="mt-5" />
                <p className="mt-5 border-t border-line-light pt-4 text-[0.875rem] text-muted-dark">{e.disclaimer}</p>
              </Link>
            </Card>
          ))}
        </ul>
      </Sheet>
    </>
  );
}

/** Chapter four: a day with the team, from the existing persona copy. */
export function StoryTeamDay() {
  return (
    <Sheet surface="paper" rise aria-labelledby="story-team-title" className="site-section">
      <SectionIntro
        layout="center"
        eyebrow="Chapter four. Meet the team"
        title="A day with your AI employees."
        titleId="story-team-title"
      />
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {team.map((p) => (
          <Card as="li" key={p.id}>
            <p className="text-[1.7rem] font-light tracking-[-0.035em]">{p.name}</p>
            <Eyebrow className="mt-2 text-gold-dark">{p.role}</Eyebrow>
            <p className="mt-4 text-[0.95rem] leading-relaxed text-muted-dark">{p.dailyWork}</p>
          </Card>
        ))}
      </ul>
    </Sheet>
  );
}

/** Chapter five: how it works (the existing timeline) and the proof standard. */
export function StoryHowItWorks() {
  return (
    <Sheet surface="ink" rise aria-labelledby="story-process-title" className="site-section">
      <ProcessTimeline titleId="story-process-title" />
      <p className="mx-auto mt-14 max-w-[60ch] text-center text-[0.95rem] leading-relaxed text-muted-light">
        Our proof standard: a result goes on this site only when the starting point, the change Genesis made, the source records and the client&apos;s permission are all confirmed. No invented numbers.
      </p>
    </Sheet>
  );
}

/** The close. The levels and checkout sit above it, in PlanCards. */
export function StoryClose() {
  return (
    <ClosingBand
      eyebrow="The close"
      title="The next call is coming. Who will answer it?"
      line="Give your business a team that answers the phone, follows up on leads, and keeps the work moving."
      actions={
        /* One width for both: stacked full width on phones, two equal
           columns from sm up. */
        <div className="grid w-full gap-3 sm:w-auto sm:grid-cols-2 sm:gap-4">
          <ConsultationButton href="/check" className="w-full">Get your free business check</ConsultationButton>
          <Button href="/ai-employees" variant="ghost" className="min-h-[53px] w-full">Meet the team</Button>
        </div>
      }
      footnote={<p>{FUNDING_LINE}</p>}
    />
  );
}
