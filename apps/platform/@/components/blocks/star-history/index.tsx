import { Skeleton } from "@/components/ui/skeleton";
import { dynamic } from "~/lib/lazy";

export {
  dayTime,
  formatDay,
  recentGain,
  type StarDatum,
  type StarHistoryData,
} from "./core";

/** Client-only and split out, so recharts never lands in the page's first bundle. */
export const StarHistoryChart = dynamic(() => import("./star-history-chart"), {
  ssr: false,
  loading: () => <Skeleton className="h-44 w-full rounded-xl" />,
});
