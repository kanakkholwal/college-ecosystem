import {
  ArrowUpRight,
  CalendarDays,
  Check,
  Clock,
  Gift,
  GraduationCap,
  Megaphone,
  Search,
} from "lucide-react";
import type React from "react";
import { CampusGate } from "@/components/illustrations/campus-gate";
import { CourseBooks } from "@/components/illustrations/course-books";
import { RoomFloor } from "@/components/illustrations/room-floor";
import { SignalTower } from "@/components/illustrations/signal-tower";
import { cn } from "@/lib/utils";
import { Link } from "~/lib/router";
import { orgConfig } from "~/project.config";

export const raisedTile =
  "bg-background shadow-(--surface-shadow) dark:bg-popover";

const cardLink =
  "group flex h-full flex-col overflow-hidden rounded-2xl bg-card outline-none transition-shadow duration-150 hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 md:rounded-3xl";

type Module = {
  title: string;
  body: string;
  /** Omitted for modules that live behind a role dashboard. */
  href?: string;
  note?: string;
  visual: React.ReactNode;
  className?: string;
};

function ResultsVisual() {
  return (
    <div aria-hidden="true" className="flex w-full max-w-xs flex-col gap-2">
      <div
        className={cn(
          "flex h-11 items-center gap-2 rounded-full pr-1 pl-4",
          raisedTile
        )}
      >
        <span className="flex-1 truncate text-body text-muted-foreground">
          Roll number
        </span>
        <span className="grid size-9 place-items-center rounded-full bg-primary text-primary-foreground">
          <Search className="size-4" />
        </span>
      </div>
      <div className={cn("flex items-center gap-3 rounded-xl p-3", raisedTile)}>
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-foreground">
          <GraduationCap className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-body font-medium text-foreground">
            Semester result
          </span>
          <span className="block truncate text-caption text-muted-foreground">
            Grades, CGPI and rank
          </span>
        </span>
        <Check className="size-4 shrink-0 text-primary" />
      </div>
    </div>
  );
}

const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri"];

function TimetableVisual() {
  return (
    <div
      aria-hidden="true"
      className={cn("w-full max-w-xs rounded-xl p-3", raisedTile)}
    >
      <div className="grid grid-cols-5 gap-1">
        {WEEK.map((day, i) => (
          <span
            key={day}
            className={cn(
              "rounded-md py-1 text-center text-caption font-medium",
              i === 1
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground"
            )}
          >
            {day}
          </span>
        ))}
      </div>
      <div className="mt-3 flex flex-col gap-2">
        {["Lecture", "Lab"].map((slot) => (
          <span
            key={slot}
            className="flex items-center gap-2 rounded-lg bg-muted px-3 py-2 text-caption font-medium text-foreground"
          >
            <Clock className="size-3.5 text-muted-foreground" />
            {slot}
          </span>
        ))}
      </div>
    </div>
  );
}

function PollVisual() {
  return (
    <div
      aria-hidden="true"
      className={cn("w-full max-w-xs rounded-xl p-3", raisedTile)}
    >
      <span className="block text-body font-medium text-foreground">
        Pick a slot for the review
      </span>
      <div className="mt-3 flex flex-col gap-2">
        {["Morning", "Afternoon", "Evening"].map((option, i) => (
          <span
            key={option}
            className={cn(
              "flex items-center justify-between rounded-lg px-3 py-2 text-caption font-medium",
              i === 1
                ? "bg-primary/10 text-foreground"
                : "bg-muted text-muted-foreground"
            )}
          >
            {option}
            {i === 1 && <Check className="size-3.5 text-primary" />}
          </span>
        ))}
      </div>
    </div>
  );
}

const modules: Module[] = [
  {
    title: "Results",
    body: "Look up any semester result with a roll number. Rankings and CGPI included.",
    href: "/results",
    visual: <ResultsVisual />,
    className: "lg:col-span-3",
  },
  {
    title: "Syllabus",
    body: "Read what each course covers before the semester starts.",
    href: "/syllabus",
    visual: <CourseBooks className="max-h-44 max-w-52" />,
    className: "lg:col-span-3",
  },
  {
    title: "Classroom finder",
    body: "See which lecture halls are free before you walk over.",
    href: "/classroom-availability",
    visual: <RoomFloor className="max-h-40 max-w-60" />,
    className: "lg:col-span-2",
  },
  {
    title: "Timetables",
    body: "Check your class schedule for the day.",
    href: "/schedules",
    visual: <TimetableVisual />,
    className: "lg:col-span-2",
  },
  {
    title: "Hostel outpass",
    body: "Hostel residents request an outpass online and track its approval and gate times.",
    note: "From your dashboard after sign-in",
    visual: <CampusGate className="max-h-44 max-w-44" />,
    className: "sm:col-span-2 lg:col-span-2",
  },
  {
    title: "Spaces",
    body: `Posts, polls and anonymous confessions for students at ${orgConfig.shortName}. Sign in with college mail to join in.`,
    href: "/spaces",
    visual: <SignalTower className="max-h-40 max-w-40" />,
    className: "lg:col-span-3",
  },
  {
    title: "Polls",
    body: "Ask your batch a question inside any space and see where everyone stands.",
    href: "/spaces",
    visual: <PollVisual />,
    className: "lg:col-span-3",
  },
];

const extras = [
  {
    title: "Academic calendar",
    body: "Exam dates and holidays for the year.",
    href: "/academic-calendar",
    icon: <CalendarDays className="size-5" aria-hidden="true" />,
  },
  {
    title: "Notice board",
    body: "Notices for your department, year and hostel, from faculty, wardens and CRs.",
    href: "/notice-board",
    icon: <Megaphone className="size-5" aria-hidden="true" />,
  },
  {
    title: "Student benefits",
    body: "Deals you can claim with your student ID.",
    href: "/benefits",
    icon: <Gift className="size-5" aria-hidden="true" />,
  },
];

function ModuleBody({ title, body, href, note }: Module) {
  return (
    <div className="p-5 md:px-6 md:pb-6">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-body-lg font-medium text-foreground">{title}</h3>
        {href && (
          <ArrowUpRight
            className="size-4 shrink-0 text-muted-foreground transition-colors duration-150 group-hover:text-primary"
            aria-hidden="true"
          />
        )}
      </div>
      <p className="mt-1 text-pretty text-body text-muted-foreground">{body}</p>
      {note && (
        <span
          className={cn(
            "mt-3 inline-flex rounded-full px-2.5 py-1 text-caption font-medium text-foreground",
            raisedTile
          )}
        >
          {note}
        </span>
      )}
    </div>
  );
}

export function ModulesBento() {
  return (
    <div className="flex flex-col gap-3 md:gap-4">
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:gap-4 lg:grid-cols-6">
        {modules.map((m) => {
          const content = (
            <>
              <div className="flex min-h-48 flex-1 items-center justify-center p-6">
                {m.visual}
              </div>
              <ModuleBody {...m} />
            </>
          );
          return (
            <li key={m.title} className={cn("min-w-0", m.className)}>
              {m.href ? (
                <Link href={m.href} className={cardLink}>
                  {content}
                </Link>
              ) : (
                <article className="flex h-full flex-col overflow-hidden rounded-2xl bg-card md:rounded-3xl">
                  {content}
                </article>
              )}
            </li>
          );
        })}
      </ul>

      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-3 md:gap-4">
        {extras.map((e) => (
          <li key={e.href} className="min-w-0">
            <Link
              href={e.href}
              className="group flex h-full items-start gap-4 rounded-2xl bg-card p-5 outline-none transition-shadow duration-150 hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <span
                className={cn(
                  "grid size-10 shrink-0 place-items-center rounded-lg text-foreground transition-colors duration-150 group-hover:text-primary",
                  raisedTile
                )}
              >
                {e.icon}
              </span>
              <span className="min-w-0">
                <span className="block text-body-lg font-medium text-foreground">
                  {e.title}
                </span>
                <span className="mt-1 block text-pretty text-body text-muted-foreground">
                  {e.body}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
