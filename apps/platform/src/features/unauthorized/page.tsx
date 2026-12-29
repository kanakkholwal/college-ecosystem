import { ErrorState } from "@/components/site/error-state";
import { RailFrame, RailRow } from "@/components/site/rail";
import { useSession } from "~/lib/session";

export default function NotAuthorized() {
  const session = useSession();
  return (
    <RailFrame user={session?.user}>
      <RailRow label="Error 403" className="flex-1">
        <div className="pt-10 pb-14 sm:pt-16 sm:pb-20">
          <ErrorState variant="403" />
        </div>
      </RailRow>
    </RailFrame>
  );
}
