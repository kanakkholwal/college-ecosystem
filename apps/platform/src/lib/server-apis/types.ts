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

export type FunctionaryType = {
  name: string;
  email: string;
  role: string;
  phoneNumber: string;
};

export type HostelType = {
  name: string;
  slug: string;
  gender: "male" | "female" | "guest_hostel";
  warden: {
    name: string;
    email: string;
    phoneNumber: string;
  };
  administrators: FunctionaryType[];
};

export type Department = {
  name: string;
  code: string;
  short: string;
  roll_keys: string[];
  course_prefix: string;
  page: string;
};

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
  hostels: {
    getAll: {
      payload: undefined;
      response: {
        in_charges: FunctionaryType[];
        hostels: HostelType[];
      };
    };
    // hostels/allotment/rooms-from-excel
    allotRoomsFromExcel: {
      payload: FormData;
      response: Blob;
    };
  };
  departments: {
    getAll: {
      payload: undefined;
      response: string[];
    };
    getList: {
      payload: undefined;
      response: Department[];
    };
  };
};
