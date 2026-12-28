import CreateCommunityPost from "@/components/application/community/form.create";
import { getCategory } from "@/components/application/community/utils";
// Signed-out visitors are redirected by the route's beforeLoad.
export default function CreateCommunityPostPage({
  searchParams,
}: {
  searchParams: { c?: string; title?: string };
}) {
  return (
    <CreateCommunityPost
      defaultCategory={getCategory(searchParams.c)?.value}
      defaultTitle={searchParams.title?.slice(0, 120)}
    />
  );
}
