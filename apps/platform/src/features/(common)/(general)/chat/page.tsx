import { ClientOnly } from "@tanstack/react-router";
import { BaseHeroSection } from "@/components/application/base-hero";
import { orgConfig } from "~/project.config";
import ChatArea, { ChatDataType, HistoryArea } from "./client";

// Fixed ids and dates: Workers forbid random values and freeze the clock while a module evaluates.
const SAMPLE_DATE = "2026-01-01T00:00:00.000Z";

const chat_list: ChatDataType[] = [
  {
    title: "Chat with AI Assistant",
    slug: "chat-sample-assistant",
    date: SAMPLE_DATE,
    type: "chat",
    messages: [
      {
        id: "sample-1",
        role: "user",
        content: "Hello, AI! How can you assist me today?",
        timestamp: SAMPLE_DATE,
      },
      {
        id: "sample-2",
        role: "assistant",
        content: "Hello! I'm here to help you with any questions you have.",
        timestamp: SAMPLE_DATE,
      },
    ],
  },
  {
    title: "Chat History",
    slug: "chat-sample-history",
    date: SAMPLE_DATE,
    type: "history",
    messages: [
      {
        id: "sample-3",
        role: "user",
        content: "What is the capital of France?",
        timestamp: SAMPLE_DATE,
      },
      {
        id: "sample-4",
        role: "assistant",
        content: "The capital of France is Paris.",
        timestamp: SAMPLE_DATE,
      },
    ],
  },
];

interface ChatbotPageProps {
  searchParams?: {
    chat_id?: string;
    new_chat?: string | boolean;
  };
}
export default function ChatbotPage({ searchParams }: ChatbotPageProps) {
  const params = searchParams;
  const chatId = params?.chat_id;
  const isNewChat = params?.new_chat === "true" || params?.new_chat === true;
  const chatData =
    chatId && !isNewChat
      ? (chat_list.find((c) => c.slug === chatId) ?? null)
      : null;

  return (
    <div className="flex flex-col items-center justify-center h-full mt-10 px-2 pr-3">
      <BaseHeroSection
        title="Chat with our AI Assistant  - (Alpha Version)"
        description={`Ask questions about ${orgConfig.shortName} and get instant answers.`}
      />

      <div className="w-full p-3 bg-card rounded-2xl shadow-md border flex items-stretch gap-4 min-h-[60vh]">
        <HistoryArea chat_list={chat_list} />
        {/* Client-only: new chats get a random id, which Workers refuse to draw during SSR. */}
        <ClientOnly fallback={<div className="flex-1" />}>
          <ChatArea chatId={chatId} chatData={chatData} />
        </ClientOnly>
      </div>
    </div>
  );
}
