import { Reveal } from "@/components/ui/Reveal";
import { SectionIntro, Sheet } from "@/components/ui/Blocks";
import { HawkInActionPlayer } from "@/components/home/HawkInActionPlayer";
import { FUNDING_LINE } from "@/lib/legal";

const beats = [
  { label: "Routine replies", body: "Answering a common question or confirming a booked time follows rules you set, so a caller hears back right away." },
  { label: "New outreach", body: "A first message to a customer is drafted and held. It does not send until a person approves it." },
  { label: "You approve", body: "You read the draft, change what is wrong, and approve it. Then it sends in your name." },
];

/**
 * "See Genesis at work": a muted, looping story film (the 9:41 PM story) and a
 * click to play full film with sound. It sits directly under the Hawk hero, which is left
 * exactly as it is. The film is real footage of the Genesis workspace with
 * sample data, with its captions burned in, so it needs no sound to follow.
 */
export function HawkInAction() {
  return (
    <Sheet surface="ink" aria-labelledby="hawk-in-action-title" className={[
        "site-section pt-[clamp(40px,5vw,72px)]!",
        /* Phones only: the hero keeps a tall empty margin below its buttons, so pull this section up
           into it by about half the screen height, and let its top 72px fade in from transparent so
           no edge shows. Wider screens are not affected. */
        "max-sm:-mt-[calc(50svh-200px)]!",
        "max-sm:bg-transparent! max-sm:bg-[linear-gradient(to_bottom,transparent,var(--color-ink)_72px)]!",
      ].join(" ")}>
      <SectionIntro
        layout="center"
        eyebrow="See Genesis at work"
        title="New outreach waits for you. Routine replies follow your rules."
        titleId="hawk-in-action-title"
      />

      <Reveal>
        <HawkInActionPlayer />
      </Reveal>

      <ol className="mx-auto mt-10 grid max-w-[64rem] gap-4 md:grid-cols-3">
        {beats.map((b, i) => (
          <li key={b.label} className="rounded-[6px] border border-line-dark bg-ink-soft p-5">
            <p className="font-display text-[0.75rem] leading-[1.4] font-semibold tracking-[0.18em] text-gold uppercase">
              {String(i + 1).padStart(2, "0")} {b.label}
            </p>
            <p className="mt-3 text-[0.95rem] leading-relaxed text-muted-light">{b.body}</p>
          </li>
        ))}
      </ol>

      <div className="mx-auto mt-8 max-w-[56ch] text-center text-[0.875rem] leading-relaxed text-muted-light/80">
        <p>Sample data shown.</p>
        <p className="mt-1">{FUNDING_LINE}</p>
      </div>
    </Sheet>
  );
}
