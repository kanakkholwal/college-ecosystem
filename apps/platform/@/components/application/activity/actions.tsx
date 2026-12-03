import { createServerFn } from "@tanstack/react-start";
import { getPostActivity } from "~/actions/common.community";
import { ActivityResponse, GetActivityParamters } from "./types";

type getActivityQuery = GetActivityParamters;

const getActivityServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as getActivityQuery)
  .handler(async ({ data }): Promise<ActivityResponse | null> => {
    const { targetId, targetModel } = data;

    if (targetModel === "communityPost") {
      const res = await getPostActivity(targetId);
      if (!res.ok) throw new Error(res.error);
      const activity = res.data;
      return {
        likedBy: {
          label: "Liked By",
          icon: "heart",
          iconColor: "text-red-500",
          data: activity.likedBy,
        },
        savedBy: {
          label: "Saved By",
          icon: "bookmark",
          iconColor: "text-emerald-500",
          data: activity.savedBy,
        },
      };
    }
    return null;
  });

export const getActivity = async (args: getActivityQuery) => {
  const result = await getActivityServerFn({ data: args });
  return result;
};
