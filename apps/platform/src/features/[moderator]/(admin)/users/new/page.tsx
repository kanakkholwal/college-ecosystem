import { DashboardHeader } from "@/components/application/dashboard/primitives";
import { ButtonLink } from "@/components/utils/link";
import { cn } from "@/lib/utils";
import {
  ChevronLeft,
  MailCheck,
  type LucideIcon,
  ShieldCheck,
  UserRoundCog,
} from "lucide-react";
import { FRAME, TILE } from "../shared";
import { NewUserForm } from "./new-user-form";

const NEXT_STEPS: { Icon: LucideIcon; title: string; body: string }[] = [
  {
    Icon: ShieldCheck,
    title: "Starts with the User role",
    body: "Admin and other roles are set on their page.",
  },
  {
    Icon: MailCheck,
    title: "Verifies their email first",
    body: "Their first sign-in with this password sends a confirmation link; they get in once they open it.",
  },
  {
    Icon: UserRoundCog,
    title: "Opens their page next",
    body: "Set their hostel, access and linked in-charge emails there.",
  },
];

function NextStepsFrame({ children }: { children: React.ReactNode }) {
  return (
    <section
      aria-labelledby="next-steps-heading"
      className={cn(FRAME, "flex flex-col gap-1")}
    >
      <h2
        id="next-steps-heading"
        className="flex min-h-11 items-center px-4 py-1 text-body-lg font-medium text-foreground"
      >
        After you create it
      </h2>
      {children}
    </section>
  );
}

export default function NewUserPage({
  params,
}: {
  params: { moderator: string };
}) {
  const basePath = `/${params.moderator}/users`;

  return (
    <div className="@container flex w-full flex-col gap-8">
      <div className="flex flex-col gap-3">
        {/* The top bar's breadcrumb covers this from sm up. */}
        <ButtonLink
          href={basePath}
          variant="ghost"
          size="sm"
          className="-ml-3 w-fit text-muted-foreground sm:hidden"
        >
          <ChevronLeft aria-hidden="true" />
          All users
        </ButtonLink>
        <DashboardHeader
          title="Add user"
          context="Create an account with a starting password."
        />
      </div>

      <div className="grid grid-cols-1 items-start gap-10 @5xl:grid-cols-[minmax(0,1fr)_20rem] @5xl:gap-8">
        <div className="min-w-0">
          <NewUserForm basePath={basePath} />
        </div>
        <aside className="min-w-0">
          <NextStepsFrame>
            <ol className="flex flex-col gap-1">
              {NEXT_STEPS.map((step) => (
                <li
                  key={step.title}
                  className={cn(TILE, "flex items-start gap-3 p-3")}
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-card text-muted-foreground">
                    <step.Icon className="size-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-body font-medium text-foreground">
                      {step.title}
                    </p>
                    <p className="text-caption text-muted-foreground">
                      {step.body}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </NextStepsFrame>
        </aside>
      </div>
    </div>
  );
}
