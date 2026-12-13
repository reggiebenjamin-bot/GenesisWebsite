import { ogCard, ogSize } from "@/components/seo/ogCard";

export const alt = "Capital Desk, inside the Lending Edition";
export const size = ogSize;
export const contentType = "image/png";

export default async function Image() {
  return ogCard({
    eyebrow: "Capital Desk",
    title: "The capital desk inside the Lending Edition.",
    subtitle: "Guided intake, document follow up, and file status in one view.",
    footer: "Genesis is software",
  });
}
