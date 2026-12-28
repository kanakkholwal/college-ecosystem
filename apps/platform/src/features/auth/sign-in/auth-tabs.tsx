"use client";

import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { appConfig } from "~/project.config";
import { AuthHeader } from "../auth-header";
import SignInForm from "./sign-in";
import SignUpForm from "./sign-up";

export type AuthTab = "sign-in" | "sign-up";

const COPY: Record<AuthTab, { title: string; description: string }> = {
  "sign-in": {
    title: `Sign in to ${appConfig.name}`,
    description: "Results, timetable and campus updates in one place.",
  },
  "sign-up": {
    title: "Create your account",
    description: "Your college Google account sets it up in one step.",
  },
};

export function AuthTabs({ initialTab }: { initialTab: AuthTab }) {
  const [tab, setTab] = useState<AuthTab>(initialTab);

  function handleChange(value: string) {
    const next = value === "sign-up" ? "sign-up" : "sign-in";
    setTab(next);
    // Keeps ?tab shareable and preserves ?next without a server round trip.
    const params = new URLSearchParams(window.location.search);
    params.set("tab", next);
    window.history.replaceState(null, "", `?${params.toString()}`);
  }

  return (
    <div className="flex flex-col gap-5">
      <AuthHeader title={COPY[tab].title} description={COPY[tab].description} />

      <Tabs
        value={tab}
        onValueChange={handleChange}
        variant="segment"
        className="w-full"
      >
        <TabsList aria-label="Sign in or create an account" className="w-full">
          <TabsTrigger value="sign-in" className="flex-1">
            Sign in
          </TabsTrigger>
          <TabsTrigger value="sign-up" className="flex-1">
            Create account
          </TabsTrigger>
        </TabsList>

        <TabsContent value="sign-in" className="mt-5">
          <SignInForm />
        </TabsContent>
        <TabsContent value="sign-up" className="mt-5">
          <SignUpForm />
        </TabsContent>
      </Tabs>
    </div>
  );
}
