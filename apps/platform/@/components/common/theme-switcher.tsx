"use client";

import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Icon, IconComponent } from "@/components/icons";
import { type themeType } from "@/constants/theme";
import useStorage from "@/hooks/use-storage";
import { cn } from "@/lib/utils";
import { sendGAEvent } from "~/lib/analytics";
import { Check } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

const themes_modes = [
  { id: "system", Icon: IconComponent.monitor, label: "System" },
  { id: "light", Icon: IconComponent.sun, label: "Light" },
  { id: "dark", Icon: IconComponent.moon, label: "Dark" },
] as const;

export type ThemeSwitcherProps = {
  onChange?: (theme: themeType) => void;
  className?: string;
};

/** One-click light/dark toggle for compact spots; the navbar uses ThemePopover. */
export const ThemeSwitcher = ({ onChange, className }: ThemeSwitcherProps) => {
  const { resolvedTheme, setTheme } = useTheme();
  const [currentBrandTheme] = useStorage<BrandThemeType>(
    "theme-brand",
    brand_themes[0]
  );

  useEffect(() => {
    brandThemeCallback(currentBrandTheme);
  }, [currentBrandTheme]);

  return (
    <Button
      variant="ghost"
      size="icon-sm"
      className={cn("text-muted-foreground hover:text-foreground", className)}
      onClick={() => {
        const next = resolvedTheme === "dark" ? "light" : "dark";
        setTheme(next);
        onChange?.(next as themeType);
        sendGAEvent("event", "theme_mode_switch", { label: next });
      }}
    >
      <Icon name="sun" className="size-4 dark:hidden" />
      <Icon name="moon" className="hidden size-4 dark:block" />
      <span className="sr-only">Toggle theme</span>
    </Button>
  );
};

export interface BrandThemeType {
  id: string;
  label: string;
  color: string;
}

/** Swatch colours. The applied light/dark pairs live in global.css under `[data-brand]`. */
export const brand_themes: BrandThemeType[] = [
  { id: "teal", label: "Teal", color: "#0f766e" },
  { id: "violet", label: "Violet", color: "#6d28d9" },
  { id: "indigo", label: "Indigo", color: "#4338ca" },
  { id: "blue", label: "Ocean", color: "#1d4ed8" },
  { id: "sky", label: "Sky", color: "#0369a1" },
  { id: "emerald", label: "Emerald", color: "#047857" },
  { id: "amber", label: "Amber", color: "#b45309" },
  { id: "orange", label: "Tangerine", color: "#c2410c" },
  { id: "rose", label: "Rose", color: "#be123c" },
  { id: "crimson", label: "Crimson", color: "#b91c1c" },
  { id: "slate", label: "Graphite", color: "#475569" },
  { id: "zinc", label: "Carbon", color: "#27272a" },
];

function brandThemeCallback(currentTheme: BrandThemeType) {
  const selected =
    brand_themes.find((t) => t.id === currentTheme.id) || brand_themes[0];

  const root = document.documentElement;
  // Older builds wrote a single hex inline for both themes; clear it so the token pairs apply.
  root.style.removeProperty("--primary");
  root.style.removeProperty("--ring");
  if (selected.id === brand_themes[0].id) delete root.dataset.brand;
  else root.dataset.brand = selected.id;

  let themeMeta = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]'
  );
  if (!themeMeta) {
    themeMeta = document.createElement("meta");
    themeMeta.name = "theme-color";
    document.head.appendChild(themeMeta);
  }

  themeMeta.content = selected.color;
}

/** Appearance menu: colour mode and accent in one popover. */
export function ThemePopover({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [currentTheme, setCurrentTheme] = useStorage<BrandThemeType>(
    "theme-brand",
    brand_themes[0]
  );

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    brandThemeCallback(currentTheme);
  }, [currentTheme]);

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Appearance"
            className={cn("group", className)}
          />
        }
      >
        <span
          className="size-3.5 rounded-full ring-2 ring-background transition-transform duration-(--duration-fast) group-hover:scale-110"
          style={{ backgroundColor: currentTheme.color }}
        />
      </PopoverTrigger>

      <PopoverContent align="end" sideOffset={8} className="w-64 p-3">
        <p className="mb-2 text-xs font-medium text-muted-foreground">Mode</p>
        <ToggleGroup
          type="single"
          variant="segmented"
          size="sm"
          label="Colour mode"
          className="w-full"
          value={mounted ? (theme ?? "system") : ""}
          onValueChange={(value) => {
            const next = Array.isArray(value) ? value[0] : value;
            if (!next) return;
            setTheme(next);
            sendGAEvent("event", "theme_mode_switch", { label: next });
          }}
        >
          {themes_modes.map((mode) => (
            <ToggleGroupItem key={mode.id} value={mode.id} className="flex-1">
              <mode.Icon className="size-3.5" />
              {mode.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>

        <p className="mt-4 mb-2 text-xs font-medium text-muted-foreground">
          Accent
        </p>
        <div className="grid grid-cols-6 gap-1.5">
          {brand_themes.map((brand) => {
            const isActive = currentTheme.id === brand.id;
            return (
              <button
                key={brand.id}
                type="button"
                title={brand.label}
                aria-label={brand.label}
                aria-pressed={isActive}
                onClick={() => {
                  setCurrentTheme(brand);
                  sendGAEvent("event", "brand_theme_switch", {
                    label: brand.label,
                    color: brand.color,
                  });
                }}
                className={cn(
                  "grid size-8 place-items-center rounded-full outline-none transition-[scale,box-shadow] duration-(--duration-fast) focus-visible:ring-2 focus-visible:ring-ring active:scale-(--press-scale)",
                  isActive
                    ? "shadow-[0_0_0_2px_var(--popover),0_0_0_4px_var(--foreground)]"
                    : "hover:scale-105"
                )}
                style={{ backgroundColor: brand.color }}
              >
                {isActive && (
                  <Check className="size-3.5 text-white" strokeWidth={3} />
                )}
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
