import type { z } from "zod";

import type { RawResultType, rollNoSchema } from "~/types/result";
/*
 **  APIs schemas
 */

export type rollNoSchemaType = z.infer<typeof rollNoSchema>;
export type rawResultSchemaType = RawResultType;
export type ResultType = rawResultSchemaType & {
  _id: string;
  gender: "male" | "female" | "not_specified";
};

export interface AbNormalResult {
  _id: string;
  name: string;
  rollNo: string;
  batch: number;
  programme: string;
  semesterCount: number;
  avgSemesterCount: number;
}

/*
 **  APIs Payload types
 */

export type deleteResponseType = {
  acknowledged: boolean;
  deletedCount: number;
  identifiers?: string[];
};
export type ApiResponse<T> = {
  error: boolean;
  message: string;
  data: T;
};

export type APITypes = {
  results: {
    getResultByRollNoFromSite: {
      payload: z.infer<typeof rollNoSchema>;
      response: rawResultSchemaType;
    };
  };
};
