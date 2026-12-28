
import { SettingsList } from "./settings-nav";
export default function SettingsPage({
  params,
}: {
  params: { moderator: string };
}) {
  const { moderator } = params;

  return (
    <section
      aria-labelledby="settings-sections"
      className="flex flex-col gap-4"
    >
      <h2
        id="settings-sections"
        className="text-subheading font-medium text-foreground"
      >
        Choose a section
      </h2>
      <SettingsList basePath={`/${moderator}/settings`} />
    </section>
  );
}
