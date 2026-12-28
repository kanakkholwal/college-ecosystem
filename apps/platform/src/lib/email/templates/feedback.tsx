import { Section, Text } from "@react-email/components";
import { EmailHeading, EmailLayout, Paragraph } from "../components/layout";
import { brand, theme } from "../components/theme";

export type FeedbackEmailProps = {
  type: "bug" | "idea" | "other";
  message: string;
  reporter: {
    email: string | null;
    userId: string | null;
    username: string | null;
    name: string | null;
  };
  pageUrl?: string;
  userAgent?: string;
  appVersion?: string;
  context?: { code?: string; message?: string; digest?: string; path?: string };
  submittedAt: string;
};

const TYPE_LABEL: Record<FeedbackEmailProps["type"], string> = {
  bug: "Bug report",
  idea: "Idea",
  other: "Feedback",
};

export const feedbackSubject = ({ type, message }: FeedbackEmailProps) => {
  const gist = message.replace(/\s+/g, " ").trim();
  const short = gist.length > 60 ? `${gist.slice(0, 57)}...` : gist;
  return `[${brand.name}] ${TYPE_LABEL[type]}: ${short}`;
};

function Row({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <Text
      style={{
        margin: "0 0 6px",
        fontSize: "13px",
        lineHeight: "20px",
        color: theme.foreground,
        wordBreak: "break-word",
      }}
    >
      <span style={{ color: theme.muted }}>{label}: </span>
      {value}
    </Text>
  );
}

function SectionTitle({ children }: { children: string }) {
  return (
    <Text
      style={{
        margin: "24px 0 8px",
        fontSize: "13px",
        fontWeight: 600,
        color: theme.muted,
        textTransform: "uppercase",
        letterSpacing: "0.04em",
      }}
    >
      {children}
    </Text>
  );
}

// React escapes every interpolated string, so the reporter's text can't inject markup.
export default function FeedbackEmail(props: FeedbackEmailProps) {
  const { type, message, reporter, context } = props;
  const hasError = Boolean(
    context?.code || context?.message || context?.digest || context?.path
  );
  return (
    <EmailLayout preview={feedbackSubject(props)}>
      <EmailHeading>{TYPE_LABEL[type]}</EmailHeading>
      <Paragraph>
        {!reporter.email
          ? "Sent without a contact email, so there's no one to reply to."
          : reporter.userId
            ? `From ${reporter.email}. Reply to this email to answer them.`
            : `From ${reporter.email}, typed while signed out, so it isn't verified. Reply to this email to answer them.`}
      </Paragraph>
      <Section
        style={{
          backgroundColor: theme.canvas,
          borderRadius: "8px",
          padding: "16px",
        }}
      >
        <Text
          style={{
            margin: 0,
            fontSize: "15px",
            lineHeight: "24px",
            color: theme.foreground,
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
          }}
        >
          {message}
        </Text>
      </Section>

      <SectionTitle>Reporter</SectionTitle>
      <Row label="Name" value={reporter.name} />
      <Row label="Username" value={reporter.username} />
      <Row label="User id" value={reporter.userId} />
      <Row label="Signed in" value={reporter.userId ? "Yes" : "No"} />

      <SectionTitle>Where</SectionTitle>
      <Row label="Page" value={props.pageUrl} />
      <Row label="Browser" value={props.userAgent} />
      <Row label="App version" value={props.appVersion} />
      <Row label="Sent at" value={props.submittedAt} />

      {hasError && (
        <>
          <SectionTitle>Error</SectionTitle>
          <Row label="Code" value={context?.code} />
          <Row label="Message" value={context?.message} />
          <Row label="Digest" value={context?.digest} />
          <Row label="Path" value={context?.path} />
        </>
      )}
    </EmailLayout>
  );
}

FeedbackEmail.PreviewProps = {
  type: "bug",
  message:
    "The results page shows a blank table after I pick semester 5.\nIt worked yesterday.",
  reporter: {
    email: "21bec047@nith.ac.in",
    userId: "u_123",
    username: "21bec047",
    name: "KANAK KHOLWAL",
  },
  pageUrl: "https://app.nith.eu.org/results/21bec047",
  userAgent: "Mozilla/5.0 (Android 14) Chrome/131.0",
  context: { code: "Error: fetch failed", path: "/results/21bec047" },
  submittedAt: "2026-12-28T10:00:00.000Z",
} satisfies FeedbackEmailProps;
