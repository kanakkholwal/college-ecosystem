import { Image } from "@unpic/react";
import {
  ArrowUpRight,
  Building2,
  Code2,
  HandHeart,
  KeyRound,
  Layers,
  MessageSquare,
  Users,
  Wallet,
} from "lucide-react";
import type React from "react";
import { LuGithub } from "react-icons/lu";
import { StackedSlabs } from "@/components/illustrations/stacked-slabs";
import { FaqList } from "@/components/site/faq-list";
import { RailRow } from "@/components/site/rail";
import { CtaPanel, PageHero, SplitSection } from "@/components/site/sections";
import { ButtonLink } from "@/components/utils/link";
import { cn } from "@/lib/utils";
import { appConfig, orgConfig } from "~/project.config";
import { ModulesBento, raisedTile } from "./modules-bento";

type Contributor = {
  name: string;
  username: string;
  avatar: string;
  contributions: number;
};

type AboutContentProps = {
  contributors: Contributor[];
  stats: { stars: number; forks: number } | null;
};

const CONTRIBUTING_URL = `${appConfig.githubRepo}/blob/main/CONTRIBUTING.md`;
// GitHub's contributors endpoint returns 30 people per page by default.
const CONTRIBUTORS_PAGE_SIZE = 30;
const SHOWN_CONTRIBUTORS = 12;
const maintainer = appConfig.authors[0];

const sectionPad = "relative w-full py-6 sm:py-8 lg:py-10";
const tileLink =
  "outline-none transition-shadow duration-150 hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card";

const values = [
  {
    icon: <Layers className="size-5" aria-hidden="true" />,
    title: "One place for campus life",
    body: "Results, the syllabus, timetables and campus news used to live on different sites. Here they sit together.",
  },
  {
    icon: <Wallet className="size-5" aria-hidden="true" />,
    title: "Free for everyone",
    body: "There is nothing to pay and nothing to install. It works in the browser on your phone or laptop.",
  },
  {
    icon: <Users className="size-5" aria-hidden="true" />,
    title: "Made by students",
    body: "Students build it to fix the problems they run into on campus every day.",
  },
];

const principles = [
  {
    icon: <Code2 className="size-5" aria-hidden="true" />,
    title: "Open for anyone to check",
    body: "All of the code is public on GitHub under the Mozilla Public License 2.0, so anyone can see how it works and suggest a change.",
  },
  {
    icon: <Building2 className="size-5" aria-hidden="true" />,
    title: "Independent of the college",
    body: `A student-run project that sits alongside the college's own systems. It is not affiliated with or endorsed by ${orgConfig.shortName}.`,
  },
  {
    icon: <KeyRound className="size-5" aria-hidden="true" />,
    title: "Most of it needs no account",
    body: `Results, the syllabus, timetables and classroom availability open without signing in. Community features ask for your ${orgConfig.mailSuffix} account.`,
  },
];

const stack = [
  "TanStack Start",
  "React",
  "TypeScript",
  "Tailwind CSS",
  "PostgreSQL",
];

const faqs = [
  {
    q: "Why was this built?",
    a: `To put the things ${orgConfig.shortName} students look up every day in one free place, instead of spread across many sites.`,
  },
  {
    q: "Is this an official college website?",
    a: "No. It is a student-run project built to sit alongside the college's own systems. It works independently of the administration.",
  },
  {
    q: "What happens to my data?",
    a: `Checking results, the syllabus and timetables needs no sign-in. Community features ask you to sign in with your ${orgConfig.mailSuffix} account. The code is public, so anyone can read exactly what is stored and how it is used.`,
  },
  {
    q: "How can I ask for a new feature?",
    a: "Open an issue on GitHub and describe what you need. Anyone can join the discussion there.",
  },
  {
    q: "Do I need to know how to code to help?",
    a: "No. Reporting a bug or suggesting an idea on GitHub helps just as much. If you do code, the contributing guide explains how to send a change.",
  },
];

function PointTile({
  icon,
  title,
  body,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
}) {
  return (
    <li
      className={cn("flex items-start gap-4 rounded-xl p-4 sm:p-5", raisedTile)}
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-card text-foreground">
        {icon}
      </span>
      <div className="min-w-0">
        <h3 className="text-body-lg font-medium text-foreground">{title}</h3>
        <p className="mt-1 max-w-prose text-pretty text-body leading-relaxed text-muted-foreground">
          {body}
        </p>
      </div>
    </li>
  );
}

export default function AboutContent({
  contributors,
  stats,
}: AboutContentProps) {
  const shown = contributors.slice(0, SHOWN_CONTRIBUTORS);
  const numbers = [
    // An empty list means GitHub was unreachable, not that nobody contributed.
    ...(contributors.length > 0
      ? [
          {
            label: "People who contributed",
            value: `${contributors.length}${contributors.length >= CONTRIBUTORS_PAGE_SIZE ? "+" : ""}`,
          },
        ]
      : []),
    // Never a placeholder: without live GitHub numbers these two are left out.
    ...(stats
      ? [
          {
            label: "Stars on GitHub",
            value: stats.stars.toLocaleString("en-IN"),
          },
          {
            label: "Forks (copies to build on)",
            value: stats.forks.toLocaleString("en-IN"),
          },
        ]
      : []),
  ];

  return (
    <>
      <RailRow label="About">
        <PageHero
          badge={
            <>
              <span className="text-primary">Built by</span> students at{" "}
              {orgConfig.shortName}
            </>
          }
          title="Your campus tools,"
          accent="made by students"
          lede={`${appConfig.name} brings results, the syllabus, timetables, free classrooms and campus news together for ${orgConfig.shortName}. It is free, open source and run by students.`}
          actions={
            <>
              <ButtonLink variant="default" href="/#modules">
                Explore modules
              </ButtonLink>
              <ButtonLink
                variant="dark"
                href={appConfig.githubRepo}
                target="_blank"
                rel="noopener noreferrer"
              >
                See the code
                <LuGithub aria-hidden="true" />
              </ButtonLink>
            </>
          }
          aside={
            <div className="flex items-center justify-center">
              <StackedSlabs className="max-h-96 max-w-64" />
            </div>
          }
        />
      </RailRow>

      <RailRow label="What this is">
        <SplitSection
          title="Why this"
          accent="exists"
          description="Campus information was spread across many different sites. We wanted one simple place to find it."
          sticky
        >
          <div className="rounded-2xl bg-card p-3 sm:p-4">
            <p className="text-pretty px-2 pt-2 pb-5 text-body-lg text-foreground sm:px-3 sm:pt-3">
              {appConfig.name} is a student-built web app for the{" "}
              {orgConfig.name}. It gathers the things students check every day
              into one place, and anyone can read the code behind it.
            </p>
            <ul className="flex flex-col gap-2">
              {values.map((v) => (
                <PointTile key={v.title} {...v} />
              ))}
            </ul>
          </div>
        </SplitSection>
      </RailRow>

      <RailRow id="modules" label="What you can do">
        <div className={sectionPad}>
          <div className="mb-10 flex max-w-xl flex-col gap-2">
            <h2 className="text-balance text-heading-lg font-medium text-foreground">
              What you
              <br />
              <span className="text-primary">can do here</span>
            </h2>
            <p className="text-pretty text-body text-muted-foreground">
              Most modules are open to every student without an account. Pick
              one to jump straight in.
            </p>
          </div>
          <ModulesBento />
        </div>
      </RailRow>

      <RailRow label="How it is built">
        <SplitSection
          title="Built in the open,"
          accent="run by students"
          description="Every change to the platform is public, and anyone can propose the next one."
          sticky
        >
          <div className="rounded-2xl bg-card p-3 sm:p-4">
            <a
              href={appConfig.githubRepo}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                "group flex items-center gap-4 rounded-xl p-4",
                raisedTile,
                tileLink
              )}
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-card text-foreground">
                <LuGithub className="size-5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-caption text-muted-foreground">
                  github.com
                </span>
                <span className="block truncate text-body font-medium text-foreground">
                  {appConfig.githubUri}
                </span>
              </span>
              <ArrowUpRight
                className="size-4 shrink-0 text-muted-foreground transition-colors duration-150 group-hover:text-primary"
                aria-hidden="true"
              />
            </a>
            <ul className="mt-3 flex flex-col gap-2">
              {principles.map((p) => (
                <PointTile key={p.title} {...p} />
              ))}
            </ul>
            <div className="flex flex-wrap items-center gap-2 px-2 pt-5 pb-2 sm:px-3">
              <span className="text-caption text-muted-foreground">
                Built with
              </span>
              {stack.map((s) => (
                <span
                  key={s}
                  className={cn(
                    "rounded-full px-2.5 py-1 text-caption font-medium text-foreground",
                    raisedTile
                  )}
                >
                  {s}
                </span>
              ))}
            </div>
          </div>
        </SplitSection>
      </RailRow>

      <RailRow label="Contributors">
        <SplitSection
          title="The people"
          accent="behind it"
          description={`${maintainer.name} started the project and maintains it. Everyone listed here has added code on GitHub.`}
          aside={
            <ButtonLink
              variant="outline"
              href={`${appConfig.githubRepo}/graphs/contributors`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-fit"
            >
              View all contributors
              <ArrowUpRight aria-hidden="true" />
            </ButtonLink>
          }
        >
          <div className="rounded-2xl bg-card p-3 sm:p-4">
            <a
              href={maintainer.url}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                "flex items-center gap-4 rounded-xl p-4",
                raisedTile,
                tileLink
              )}
            >
              {maintainer.image && (
                <Image
                  src={maintainer.image}
                  alt=""
                  width={48}
                  height={48}
                  className="size-12 shrink-0 rounded-xl bg-card object-cover"
                />
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-body-lg font-medium text-foreground">
                  {maintainer.name}
                </span>
                <span className="block text-caption text-muted-foreground">
                  Creator and maintainer
                </span>
              </span>
              <ArrowUpRight
                className="size-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
            </a>

            <dl
              className={cn(
                "mt-3 grid grid-cols-1 gap-3",
                numbers.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"
              )}
            >
              {numbers.map((n) => (
                <div
                  key={n.label}
                  className={cn(
                    "flex flex-col-reverse gap-1 rounded-xl p-4",
                    raisedTile
                  )}
                >
                  <dt className="text-caption text-muted-foreground">
                    {n.label}
                  </dt>
                  <dd className="text-heading-sm font-medium tabular-nums text-foreground">
                    {n.value}
                  </dd>
                </div>
              ))}
            </dl>

            {shown.length > 0 && (
              <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {shown.map((c) => (
                  <li key={c.username} className="min-w-0">
                    <a
                      href={`https://github.com/${c.username}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cn(
                        "flex h-full items-center gap-3 rounded-xl p-3",
                        raisedTile,
                        tileLink
                      )}
                    >
                      <Image
                        src={c.avatar}
                        alt=""
                        width={40}
                        height={40}
                        className="size-10 shrink-0 rounded-lg bg-card object-cover"
                      />
                      <span className="min-w-0">
                        <span className="block truncate text-body font-medium text-foreground">
                          {c.name}
                        </span>
                        <span className="block text-caption text-muted-foreground">
                          {c.contributions.toLocaleString()}{" "}
                          {c.contributions === 1
                            ? "contribution"
                            : "contributions"}
                        </span>
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </SplitSection>
      </RailRow>

      <RailRow id="faq" label="Frequently asked questions">
        <SplitSection
          title="Frequently asked"
          accent="questions"
          description="Can't find what you're looking for? We're here to help."
          aside={
            <ButtonLink variant="dark" href="/contact" className="w-fit">
              Contact us
              <MessageSquare aria-hidden="true" />
            </ButtonLink>
          }
        >
          <FaqList items={faqs} variant="cards" />
        </SplitSection>
      </RailRow>

      <RailRow label="Contribute">
        <CtaPanel
          title="Help build it"
          body="Report a bug, suggest an idea or send a fix. Every change is public on GitHub."
          actions={
            <>
              <ButtonLink
                size="lg"
                className="w-full @xl/cta:w-auto"
                variant="default"
                href={CONTRIBUTING_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                Read the contributing guide
                <HandHeart aria-hidden="true" />
              </ButtonLink>
              <ButtonLink
                variant="light"
                href={appConfig.githubRepo}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open on GitHub
                <LuGithub aria-hidden="true" />
              </ButtonLink>
            </>
          }
        />
      </RailRow>
    </>
  );
}
