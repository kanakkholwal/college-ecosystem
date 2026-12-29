import { ArrowUpRight } from "lucide-react";
import { benefitsList, submitBenefitsLink } from "root/resources/benefits";
import { CtaPanel } from "@/components/site/sections";
import { ButtonLink } from "@/components/utils/link";
import { changeCase } from "~/utils/string";
import HeroSection from "./hero";
import BenefitsExplorer, { type Option, type Perk } from "./list";

const regionLabels: Record<string, string> = {
  worldwide: "Worldwide",
  india: "India",
  usa: "USA",
  uk: "United Kingdom",
};

const regionId = (country?: string) => {
  const c = (country ?? "worldwide").trim().toLowerCase();
  return c === "united kingdom" ? "uk" : c;
};

const perks: Perk[] = benefitsList.map((b, i) => {
  const region = regionId(b.country);
  // Imported UK entries use "Available in <country>" as the description and put the offer in `value`.
  const placeholder = /^available in /i.test(b.description.trim());
  return {
    key: `${b.id ?? "perk"}-${i}`,
    name: b.resource.trim(),
    logo: b.logo,
    value: placeholder ? undefined : b.value,
    description: placeholder ? (b.value ?? "") : b.description,
    href: b.href,
    category: b.category,
    region,
    regionLabel: regionLabels[region] ?? changeCase(region, "title"),
    tags: b.tags,
    isNew: b.isNew ?? false,
  };
});

const categories: Option[] = [
  { id: "all", label: "All perks" },
  ...[...new Set(perks.map((p) => p.category))].map((id) => ({
    id,
    label: changeCase(id, "title"),
  })),
];

const regions: Option[] = [
  { id: "all", label: "All regions" },
  ...[...new Set(perks.map((p) => p.region))].map((id) => ({
    id,
    label: regionLabels[id] ?? changeCase(id, "title"),
  })),
];

export default function BenefitsPage() {
  return (
    <div className="rail-column flex flex-col gap-10 pb-12">
      <HeroSection total={perks.length} />
      <BenefitsExplorer
        perks={perks}
        categories={categories}
        regions={regions}
      />
      <CtaPanel
        title="Know a perk we missed?"
        body="Send it through the form and it can be added to this list for every student."
        actions={
          <ButtonLink
            size="lg"
            className="w-full @xl/cta:w-auto"
            variant="outline"
            href={submitBenefitsLink}
            target="_blank"
            rel="noopener noreferrer"
          >
            Submit a perk
            <ArrowUpRight aria-hidden="true" />
          </ButtonLink>
        }
      />
    </div>
  );
}
