import ShareButton from "@/components/common/share-button";
import { PerksBox } from "@/components/illustrations/perks-box";
import { BaseHeroSection } from "@/components/application/base-hero";
import { TiltedChip } from "@/components/site/sections";
import { ButtonLink } from "@/components/utils/link";
import { ArrowDown, Share2 } from "lucide-react";
import { appConfig } from "~/project.config";

export default function HeroSection({ total }: { total: number }) {
  return (
    <BaseHeroSection
      badge={
        <TiltedChip>
          <span className="text-primary">{total} perks</span> in one list
        </TiltedChip>
      }
      title="Free stuff and discounts"
      accent="for college students"
      description="Tools, software credits, student discounts and fellowships in one place. Each provider sets its own eligibility, often a student ID or a college email."
    >
      <div className="flex flex-wrap justify-center gap-2">
        <ButtonLink variant="default" href="#benefits">
          Browse perks
          <ArrowDown aria-hidden="true" />
        </ButtonLink>
        <ShareButton
          variant="secondary"
          data={{
            title: "Student Perks Directory",
            text: "Check out this list of free stuff for students!",
            url: `${appConfig.url}/benefits`,
          }}
        >
          <Share2 aria-hidden="true" />
          Share
        </ShareButton>
      </div>
    </BaseHeroSection>
  );
}
