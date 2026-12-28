import { HeaderBar } from "@/components/common/header-bar";
import { ButtonLink } from "@/components/utils/link";
import { ArrowLeft, BookPlus } from "lucide-react";
import { getSessionFn } from "~/lib/session";
import { canEditCourses, isAdmin } from "../../access";
import { CourseEditor } from "../forms/course-editor";
import { useServerData } from "~/lib/query";
export default function CreateCoursePage({
  params,
}: {
  params: { moderator: string };
}) {
  const [{ moderator }, session] = useServerData(
    ["create/page/CreateCoursePage", params],
    () => Promise.all([params, getSessionFn()])
  );
  const canEdit = canEditCourses(session?.user);

  return (
    <div className="flex flex-col gap-8">
      <HeaderBar
        Icon={BookPlus}
        titleNode="New course"
        descriptionNode="Only the basics and credits are required. Units and references can be added now or later."
        actionNode={
          <ButtonLink href={`/${moderator}/courses`} variant="ghost">
            <ArrowLeft />
            All courses
          </ButtonLink>
        }
      />
      {canEdit ? (
        <CourseEditor
          mode="create"
          moderator={moderator}
          allowImport={isAdmin(session?.user)}
        />
      ) : (
        <p
          role="alert"
          className="rounded-2xl bg-card p-5 text-body text-muted-foreground"
        >
          Only admins, faculty and CRs can add courses.
        </p>
      )}
    </div>
  );
}
