import { BarChart3, MessageSquareText, Plus, X } from "lucide-react";
import { useState } from "react";
import {
  type Identity,
  IdentityPicker,
} from "@/components/application/spaces/identity-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  createSpacePostFn,
  getSpacesViewerFn,
  listSpacesFn,
} from "~/actions/spaces";
import { useServerData } from "~/lib/query";
import { useRouter } from "~/lib/router";
import { useSettingsHref } from "./shared";

const DURATIONS = [
  { value: "24", label: "1 day" },
  { value: "72", label: "3 days" },
  { value: "168", label: "1 week" },
];

const label = "text-body font-medium text-foreground";

/** Composer: space, post or poll, title, Markdown body, identity. Text only, no images. */
export function NewSpacePost({ initialSpace }: { initialSpace?: string }) {
  const spaces = useServerData(["spaces/list"], () => listSpacesFn());
  const viewer = useServerData(["spaces/viewer"], () => getSpacesViewerFn());
  const settingsHref = useSettingsHref();
  const { push } = useRouter();

  const [spaceId, setSpaceId] = useState(
    spaces.find((s) => s.slug === initialSpace)?.id ?? spaces[0]?.id ?? ""
  );
  const space = spaces.find((s) => s.id === spaceId);
  const [kind, setKind] = useState<"text" | "poll">("text");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [hours, setHours] = useState("72");
  const [identity, setIdentity] = useState<Identity>(
    space?.allowAnonymous || !viewer.alias ? "anonymous" : "alias"
  );
  const [busy, setBusy] = useState(false);

  // Anonymous is only offered where the space allows it; fall back to the alias elsewhere.
  const effectiveIdentity: Identity = space?.allowAnonymous
    ? identity
    : "alias";
  const needsAlias = effectiveIdentity === "alias" && !viewer.alias;

  if (viewer.banned) {
    return (
      <p className="mx-auto mt-10 max-w-xl rounded-2xl bg-destructive/10 p-5 text-body text-foreground">
        You can't post in Spaces right now: {viewer.banned.reason}
      </p>
    );
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const result = await createSpacePostFn({
        data: {
          spaceId,
          title,
          body,
          identity: effectiveIdentity,
          kind,
          ...(kind === "poll"
            ? {
                pollOptions: options.map((o) => o.trim()).filter(Boolean),
                pollHours: Number(hours),
              }
            : {}),
        },
      });
      if (result.ok) push(`/spaces/${result.data.space}/${result.data.id}`);
      else toast.error(result.error);
    } catch {
      toast.error("Couldn't publish your post");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="@container mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 pt-8 pb-16 md:px-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-heading-sm font-medium text-foreground">
          New post
        </h1>
        <p className="text-body text-muted-foreground">
          Text only. Keep it kind; posts about real people get removed.
        </p>
      </header>

      <form
        onSubmit={submit}
        className="flex flex-col gap-5 rounded-3xl bg-card p-5 sm:p-6"
      >
        <div className="flex flex-col gap-2">
          <span className={label}>Space</span>
          <Select
            value={spaceId}
            onValueChange={(v) => v && setSpaceId(v)}
            items={spaces.map((s) => ({ value: s.id, label: s.name }))}
          >
            <SelectTrigger aria-label="Space">
              <SelectValue placeholder="Pick a space" />
            </SelectTrigger>
            <SelectContent>
              {spaces.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {space && (
            <p className="text-caption text-muted-foreground">
              {space.description}
            </p>
          )}
        </div>

        <ToggleGroup
          type="single"
          variant="segmented"
          label="Post type"
          value={kind}
          onValueChange={(v) => v && setKind(v as "text" | "poll")}
          className="w-full *:flex-1 @md:w-auto"
        >
          <ToggleGroupItem value="text">
            <MessageSquareText aria-hidden="true" />
            Post
          </ToggleGroupItem>
          <ToggleGroupItem value="poll">
            <BarChart3 aria-hidden="true" />
            Poll
          </ToggleGroupItem>
        </ToggleGroup>

        <div className="flex flex-col gap-2">
          <label htmlFor="space-title" className={label}>
            {kind === "poll" ? "Question" : "Title"}
          </label>
          <Input
            id="space-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={140}
            placeholder={
              kind === "poll" ? "What should we ask?" : "Say it in a line"
            }
          />
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="space-body" className={label}>
            Details{" "}
            <span className="font-normal text-muted-foreground">
              (optional, Markdown)
            </span>
          </label>
          <Textarea
            id="space-body"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={5000}
            rows={6}
          />
        </div>

        {kind === "poll" && (
          <fieldset className="flex flex-col gap-2">
            <legend className={`${label} mb-2`}>Options</legend>
            {options.map((option, i) => (
              <div
                key={`option-${i.toString()}`}
                className="flex items-center gap-2"
              >
                <Input
                  value={option}
                  onChange={(e) =>
                    setOptions(
                      options.map((o, j) => (j === i ? e.target.value : o))
                    )
                  }
                  maxLength={80}
                  placeholder={`Option ${i + 1}`}
                  aria-label={`Option ${i + 1}`}
                />
                {options.length > 2 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Remove option ${i + 1}`}
                    onClick={() =>
                      setOptions(options.filter((_, j) => j !== i))
                    }
                  >
                    <X aria-hidden="true" />
                  </Button>
                )}
              </div>
            ))}
            {options.length < 8 && (
              <Button
                type="button"
                variant="ghost"
                className="w-fit"
                onClick={() => setOptions([...options, ""])}
              >
                <Plus aria-hidden="true" />
                Add option
              </Button>
            )}
            <div className="mt-2 flex flex-col gap-2">
              <span className={label}>Closes after</span>
              <ToggleGroup
                type="single"
                variant="segmented"
                label="Poll length"
                value={hours}
                onValueChange={(v) => typeof v === "string" && v && setHours(v)}
                className="w-full *:flex-1 @md:w-auto"
              >
                {DURATIONS.map((d) => (
                  <ToggleGroupItem key={d.value} value={d.value}>
                    {d.label}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
          </fieldset>
        )}

        <div className="flex flex-col gap-2">
          <span className={label}>Post as</span>
          <IdentityPicker
            value={effectiveIdentity}
            onChange={setIdentity}
            alias={viewer.alias}
            allowAnonymous={!!space?.allowAnonymous}
            settingsHref={settingsHref}
          />
        </div>

        <div className="flex justify-end">
          <Button
            type="submit"
            loading={busy}
            disabled={!title.trim() || !spaceId || needsAlias}
          >
            Publish
          </Button>
        </div>
      </form>
    </div>
  );
}
