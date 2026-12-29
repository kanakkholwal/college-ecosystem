import { LoadingScreen } from "@/components/blocks/loading-screen";
import { ApplicationSvgLogo } from "@/components/logo";
import { appConfig } from "~/project.config";

/** Full-screen loader for when a whole shell is loading (app boot, layout routes); pages inside a shell use skeletons. */
export function AppLoading() {
  return (
    <LoadingScreen
      indicator="bar"
      label={`Loading ${appConfig.name}`}
      logo={<ApplicationSvgLogo className="size-11" aria-hidden="true" />}
    />
  );
}
