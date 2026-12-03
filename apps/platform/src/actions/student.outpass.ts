import { createServerFn } from "@tanstack/react-start";
import { invalidateRouter } from "~/lib/router-ref";

import type z from "zod";
import { createOutPass } from "~/actions/hostel.outpass";
import type { requestOutPassSchema } from "~/constants/hostel.outpass";

export type OutpassRequestResult = { ok: true } | { ok: false; error: string };

/** `createOutPass` plus a revalidate of the student's outpass pages. */
const requestOutpassServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [z.infer<typeof requestOutPassSchema>])
  .handler(async ({ data: [data] }): Promise<OutpassRequestResult> => {
    const res = await createOutPass(data);
    if (!res.ok) return { ok: false, error: res.error };
    return { ok: true };
  });

export const requestOutpass = async (
  data: z.infer<typeof requestOutPassSchema>
) => {
  const result = await requestOutpassServerFn({ data: [data] });
  await invalidateRouter();
  return result;
};
