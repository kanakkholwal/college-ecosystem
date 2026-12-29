import type { IconType } from "react-icons";
import {
  PiBellDuotone,
  PiBookOpenTextDuotone,
  PiBooksDuotone,
  PiCalculatorDuotone,
  PiCalendarCheckDuotone,
  PiCalendarDuotone,
  PiCalendarStarDuotone,
  PiCertificateDuotone,
  PiChalkboardTeacherDuotone,
  PiChartBarDuotone,
  PiChartLineUpDuotone,
  PiChatsCircleDuotone,
  PiChatTeardropTextDuotone,
  PiClockDuotone,
  PiCodeDuotone,
  PiCoffeeDuotone,
  PiCompassDuotone,
  PiConfettiDuotone,
  PiCrownDuotone,
  PiDoorDuotone,
  PiExamDuotone,
  PiGiftDuotone,
  PiGithubLogoDuotone,
  PiGlobeDuotone,
  PiGraduationCapDuotone,
  PiHandsClappingDuotone,
  PiHeartDuotone,
  PiInfoDuotone,
  PiLaptopDuotone,
  PiLightbulbDuotone,
  PiLightningDuotone,
  PiMedalDuotone,
  PiMegaphoneDuotone,
  PiNewspaperDuotone,
  PiNotebookDuotone,
  PiPulseDuotone,
  PiRocketDuotone,
  PiShareNetworkDuotone,
  PiSmileyDuotone,
  PiSparkleDuotone,
  PiStarDuotone,
  PiStudentDuotone,
  PiTagDuotone,
  PiTargetDuotone,
  PiThumbsUpDuotone,
  PiTicketDuotone,
  PiUserCircleDuotone,
  PiUsersThreeDuotone,
} from "react-icons/pi";
import {
  OrbitHero,
  OrbitHeroAction,
  OrbitHeroActions,
  OrbitHeroContent,
  OrbitHeroDescription,
  OrbitHeroSubheading,
  OrbitHeroTitle,
} from "@/components/blocks/orbit-hero";
import { appConfig } from "~/project.config";

// Each module's own icon leads its ring; the rest are scenery. `count` is the real module count.
const GROUPS = [
  {
    label: "Academics",
    count: 5,
    outer: [
      PiChartLineUpDuotone,
      PiBooksDuotone,
      PiDoorDuotone,
      PiCalendarCheckDuotone,
      PiCalendarDuotone,
      PiExamDuotone,
      PiGraduationCapDuotone,
      PiStudentDuotone,
      PiCalculatorDuotone,
      PiNotebookDuotone,
    ],
    inner: [
      PiMedalDuotone,
      PiClockDuotone,
      PiChalkboardTeacherDuotone,
      PiCertificateDuotone,
      PiBookOpenTextDuotone,
      PiTargetDuotone,
    ],
  },
  {
    label: "Community",
    count: 3,
    outer: [
      PiUsersThreeDuotone,
      PiMegaphoneDuotone,
      PiChartBarDuotone,
      PiChatsCircleDuotone,
      PiHandsClappingDuotone,
      PiHeartDuotone,
      PiThumbsUpDuotone,
      PiShareNetworkDuotone,
      PiBellDuotone,
      PiConfettiDuotone,
    ],
    inner: [
      PiChatTeardropTextDuotone,
      PiSmileyDuotone,
      PiUserCircleDuotone,
      PiCalendarStarDuotone,
      PiLightningDuotone,
      PiStarDuotone,
    ],
  },
  {
    label: "Explore",
    count: 4,
    outer: [
      PiGiftDuotone,
      PiNewspaperDuotone,
      PiPulseDuotone,
      PiInfoDuotone,
      PiTicketDuotone,
      PiLaptopDuotone,
      PiCodeDuotone,
      PiGithubLogoDuotone,
      PiCoffeeDuotone,
      PiRocketDuotone,
    ],
    inner: [
      PiSparkleDuotone,
      PiTagDuotone,
      PiCrownDuotone,
      PiCompassDuotone,
      PiGlobeDuotone,
      PiLightbulbDuotone,
    ],
  },
] satisfies {
  label: string;
  count: number;
  outer: IconType[];
  inner: IconType[];
}[];

export function ClosingCta({
  signedIn,
  dashboardHref,
}: {
  signedIn: boolean;
  dashboardHref: string;
}) {
  return (
    <OrbitHero
      groups={GROUPS}
      renderItem={(Icon) => <Icon aria-hidden />}
      labels={{ group: "Show modules", tone: "Change colour" }}
      size="section"
      data-readouts="off"
      className="h-[46rem] px-0 md:h-[54rem] [&_[data-slot=orbit-hero-content]]:pt-14 md:[&_[data-slot=orbit-hero-content]]:pt-24"
    >
      <OrbitHeroContent>
        <OrbitHeroTitle as="h2">
          By students. For students.
          <OrbitHeroSubheading>Free forever</OrbitHeroSubheading>
        </OrbitHeroTitle>
        <OrbitHeroDescription>
          No fees, nothing to install, and open source so anyone can check how
          it works.
        </OrbitHeroDescription>
        <OrbitHeroActions>
          <OrbitHeroAction href={signedIn ? dashboardHref : "/auth/sign-in"}>
            {signedIn ? "Go to dashboard" : "Sign in with college mail"}
          </OrbitHeroAction>
          <OrbitHeroAction
            variant="outline"
            href={appConfig.githubRepo}
            target="_blank"
          >
            Star on GitHub
          </OrbitHeroAction>
        </OrbitHeroActions>
      </OrbitHeroContent>
    </OrbitHero>
  );
}
