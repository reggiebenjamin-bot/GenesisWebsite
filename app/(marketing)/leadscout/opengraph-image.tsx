import { ogCard, ogSize } from "@/components/seo/ogCard";

export const alt = "Leadscout, the lead and next step side of Genesis";
export const size = ogSize;
export const contentType = "image/png";

export default async function Image() {
  return ogCard({
    eyebrow: "Leadscout",
    title: "The lead and next step side of Genesis.",
    subtitle: "Hawk shows captured leads and their next steps. Darius works the prospect list you provide.",
    footer: "Genesis is software",
  });
}
