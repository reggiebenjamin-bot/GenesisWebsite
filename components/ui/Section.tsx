import type { ReactNode } from "react";

/** The JetBrains Mono kicker that opens most blocks. */
export function Eyebrow({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <p
      className={`eyebrow font-display text-[0.75rem] leading-[1.4] font-semibold tracking-[0.18em] uppercase ${className}`}
    >
      {children}
    </p>
  );
}

type Tone = "ivory" | "dark" | "navy";

const tones: Record<Tone, string> = {
  ivory: "bg-ivory text-ink",
  dark: "bg-ink text-ivory",
  navy: "bg-navy text-ivory",
};

/** A full-width band with the site's standard vertical rhythm. */
export function Section({
  tone = "ivory",
  className = "",
  children,
  ...props
}: {
  tone?: Tone;
  className?: string;
  children: ReactNode;
} & React.ComponentProps<"section">) {
  return (
    <section
      className={`site-section relative py-[clamp(88px,11vw,168px)] ${tones[tone]} ${className}`}
      {...props}
    >
      <div className="shell">{children}</div>
    </section>
  );
}

/**
 * The dark masthead every page except the homepage opens with. The
 * description may run to more than one paragraph, and the page may add its
 * first action under it.
 */
export function PageIntro({
  eyebrow,
  title,
  description,
  actions,
  compact = false,
}: {
  eyebrow: string;
  title: string;
  description: string | readonly string[];
  actions?: ReactNode;
  /** A shorter masthead for low-friction pages (like the free check), so the
      first interactive element is not pushed far down the mobile screen. */
  compact?: boolean;
}) {
  const paragraphs = typeof description === "string" ? [description] : description;

  return (
    <section
      className={
        compact
          ? "flex min-h-[260px] items-end border-b border-line-dark bg-ink pt-[calc(var(--header-height)+36px)] pb-[40px] text-ivory md:min-h-[380px] md:pt-[calc(var(--header-height)+52px)] md:pb-[52px]"
          : "flex min-h-[620px] items-end border-b border-line-dark bg-ink pt-[calc(var(--header-height)+110px)] pb-[110px] text-ivory md:min-h-[720px]"
      }
    >
      <div className="shell max-w-[980px]">
        <Eyebrow>{eyebrow}</Eyebrow>
        <h1
          className={
            compact
              ? "mt-5 text-[clamp(2.2rem,4.5vw,3.8rem)] text-balance"
              : "mt-6 text-[clamp(2.8rem,6vw,5.5rem)] text-balance"
          }
        >
          {title}
        </h1>
        <div className={`${compact ? "mt-5" : "mt-7"} grid max-w-2xl gap-4 text-[1.08rem] text-ivory/72`}>
          {paragraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
        {actions ? <div className="mt-9 flex flex-wrap items-center gap-x-7 gap-y-3">{actions}</div> : null}
      </div>
    </section>
  );
}
