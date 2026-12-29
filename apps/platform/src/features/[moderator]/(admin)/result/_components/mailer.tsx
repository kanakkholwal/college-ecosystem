"use client";

import { Send } from "lucide-react";
import { useState, useTransition } from "react";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { orgConfig } from "~/project.config";
import { sendResultUpdateMail } from "../actions";
import { parseRecipients, resultMailSubject } from "../mail-copy";
import { callAction } from "./call-action";
import { AlertTile } from "./job-ui";
import { MAIL_FIELD_ID, useResultTools } from "./tools-context";

export function ResultMailer() {
  const { mailInput: input, setMailInput: setInput } = useResultTools();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [outcome, setOutcome] = useState<
    | { ok: true; accepted: number; rejected: string[] }
    | { ok: false; error: string }
    | null
  >(null);
  const { valid, invalid } = parseRecipients(input);

  const send = () =>
    startTransition(async () => {
      const res = await callAction(() => sendResultUpdateMail(input));
      if (res.ok) {
        setOutcome({ ok: true, ...res.data });
        setInput("");
      } else {
        setOutcome({ ok: false, error: res.error });
      }
    });

  return (
    <div className="flex flex-col gap-4">
      <Field>
        <FieldLabel htmlFor={MAIL_FIELD_ID}>Recipients</FieldLabel>
        <Textarea
          id={MAIL_FIELD_ID}
          rows={4}
          placeholder={`21bcs001, 21bcs002${orgConfig.mailSuffix}`}
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setOutcome(null);
          }}
          aria-describedby="mail-targets-hint"
        />
        <FieldDescription id="mail-targets-hint">
          Separate with commas, spaces or new lines. A bare username gets{" "}
          {orgConfig.mailSuffix} added. Uses the result_update template.
          {input.trim() && (
            <>
              {" "}
              <span className="text-foreground">{valid.length} valid</span>
              {invalid.length > 0 && (
                <span className="text-destructive">
                  , {invalid.length} invalid: {invalid.slice(0, 3).join(", ")}
                  {invalid.length > 3 ? "..." : ""}
                </span>
              )}
            </>
          )}
        </FieldDescription>
      </Field>
      <Button
        variant="outline"
        className="w-full"
        disabled={isPending || valid.length === 0}
        onClick={() => setOpen(true)}
      >
        <Send aria-hidden="true" />
        {isPending
          ? "Sending"
          : valid.length > 0
            ? `Send to ${valid.length} ${valid.length === 1 ? "student" : "students"}`
            : "Send email"}
      </Button>
      <div aria-live="polite" className="empty:hidden">
        {outcome?.ok === false && (
          <AlertTile title="Email not sent">{outcome.error}</AlertTile>
        )}
        {outcome?.ok && (
          <AlertTile
            tone="success"
            title={`Accepted for ${outcome.accepted} ${outcome.accepted === 1 ? "recipient" : "recipients"}`}
          >
            {outcome.rejected.length > 0
              ? `Rejected: ${outcome.rejected.join(", ")}.`
              : "The mail server took every address."}
          </AlertTile>
        )}
      </div>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={`Email ${valid.length} ${valid.length === 1 ? "student" : "students"}?`}
        description={`Subject: "${resultMailSubject()}"`}
        consequences={[
          "Sends the result update template to every address listed.",
          "Emails can't be recalled once sent.",
          ...(invalid.length > 0
            ? [`${invalid.length} invalid addresses will be skipped.`]
            : []),
        ]}
        confirmLabel="Send email"
        onConfirm={send}
      />
    </div>
  );
}
