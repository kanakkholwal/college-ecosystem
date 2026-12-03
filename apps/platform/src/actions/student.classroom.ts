import { createServerFn } from "@tanstack/react-start";
import type { rawClassRoomType } from "~/constants/student.classroom";
import { type ActionResult, runAction } from "~/lib/action-result";
import dbConnect from "~/lib/dbConnect";
import { ClassRoomModel } from "~/models/classroom";
import { serialize } from "~/utils/serialize";

const createClassroomServerFn = createServerFn({
  method: "POST",
  strict: false,
})
  .validator((args: unknown) => args as [rawClassRoomType])
  .handler(async ({ data: [classroom] }): Promise<ActionResult<unknown>> => {
    return runAction("Error creating classroom", async () => {
      await dbConnect();
      const newClassRoom = new ClassRoomModel(classroom);
      const savedClassRoom = await newClassRoom.save();
      return serialize<unknown>(savedClassRoom);
    });
  });

export const createClassroom = async (classroom: rawClassRoomType) => {
  const result = await createClassroomServerFn({ data: [classroom] });
  return result;
};
