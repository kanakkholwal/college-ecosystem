"use client";

import { Check, Laptop, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import {
  type BrandThemeType,
  brand_themes,
} from "@/components/common/theme-switcher";
import {
  FieldDescription,
  FieldLegend,
  FieldSeparator,
  FieldSet,
} from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import useStorage from "@/hooks/use-storage";
import { cn } from "@/lib/utils";

const MODES = [
  { id: "light", label: "Light", Icon: Sun },
  { id: "dark", label: "Dark", Icon: Moon },
  { id: "system", label: "System", Icon: Laptop },
] as const;

// Same contract as the navbar popover: presets apply through data-brand, never inline styles.
function applyBrand(themeId: string) {
  const root = document.documentElement;
  root.style.removeProperty("--primary");
  root.style.removeProperty("--ring");
  if (themeId === brand_themes[0].id) delete root.dataset.brand;
  else root.dataset.brand = themeId;
}

export default function AppearanceForm() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return (
    <section aria-labelledby="appearance-title" className="flex flex-col gap-8">
      <header className="flex flex-col gap-1">
        <h2
          id="appearance-title"
          className="font-medium text-base text-foreground"
        >
          Appearance
        </h2>
        <p className="text-body text-muted-foreground">
          Saved on this device and applied straight away.
        </p>
      </header>
      {mounted ? (
        <>
          <ModeSetting />
          <FieldSeparator />
          <AccentSetting />
        </>
      ) : (
        <div className="flex flex-col gap-8" aria-busy="true">
          <div className="flex flex-col gap-3">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-4 w-72 max-w-full" />
            <Skeleton className="h-9 w-full rounded-lg" />
          </div>
          <div className="flex flex-col gap-3">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-4 w-80 max-w-full" />
            <Skeleton className="h-28 w-full rounded-lg" />
          </div>
        </div>
      )}
    </section>
  );
}

function SettingGroup({
  label,
  description,
  children,
}: {
  label: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <FieldSet className="min-w-0">
      <FieldLegend>{label}</FieldLegend>
      <FieldDescription>{description}</FieldDescription>
      {children}
    </FieldSet>
  );
}

const optionClass = (checked: boolean) =>
  cn(
    "flex h-9 cursor-pointer items-center gap-2.5 rounded-lg px-3 text-body text-foreground transition-colors duration-150 has-focus-visible:ring-2 has-focus-visible:ring-ring",
    checked ? "bg-primary/10 font-medium" : "bg-card hover:bg-muted"
  );

function ModeSetting() {
  const { theme, setTheme } = useTheme();
  return (
    <SettingGroup
      label="Mode"
      description="System follows your device's light or dark setting."
    >
      <div className="grid grid-cols-1 gap-2 @sm:grid-cols-3">
        {MODES.map(({ id, label, Icon }) => {
          const checked = theme === id;
          return (
            <label key={id} className={optionClass(checked)}>
              <input
                type="radio"
                name="theme-mode"
                value={id}
                checked={checked}
                onChange={() => setTheme(id)}
                className="sr-only"
              />
              <Icon
                className={cn(
                  "size-4",
                  checked ? "text-primary" : "text-muted-foreground"
                )}
                aria-hidden="true"
              />
              <span className="flex-1">{label}</span>
              {checked && (
                <Check className="size-4 text-primary" aria-hidden="true" />
              )}
            </label>
          );
        })}
      </div>
    </SettingGroup>
  );
}

function AccentSetting() {
  const [current, setCurrent] = useStorage<BrandThemeType>(
    "theme-brand",
    brand_themes[0]
  );
  const currentId =
    brand_themes.find((t) => t.id === current?.id)?.id ?? brand_themes[0].id;

  useEffect(() => applyBrand(currentId), [currentId]);

  return (
    <SettingGroup
      label="Accent colour"
      description="Colours buttons, links and highlights. Each one keeps text readable in both modes."
    >
      <div className="grid grid-cols-2 gap-2 @sm:grid-cols-3 @2xl:grid-cols-4">
        {brand_themes.map((brand) => {
          const checked = currentId === brand.id;
          return (
            <label key={brand.id} className={optionClass(checked)}>
              <input
                type="radio"
                name="theme-brand"
                value={brand.id}
                checked={checked}
                onChange={() => setCurrent(brand)}
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className="grid size-5 shrink-0 place-items-center rounded-full"
                style={{ backgroundColor: brand.color }}
              >
                {checked && <Check className="size-3 text-fixed-light" />}
              </span>
              <span className="min-w-0 flex-1 truncate">{brand.label}</span>
            </label>
          );
        })}
      </div>
    </SettingGroup>
  );
}
