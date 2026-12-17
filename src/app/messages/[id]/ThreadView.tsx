"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { useToast } from "@/components/Toaster";
import { EmptyState, LoadingBlock, Spinner } from "@/components/ui";
import { errorMessage, fetchJson, postJson } from "@/lib/client";
import { initials, timeAgo } from "@/lib/format";
import type { Job, Message } from "@/lib/types";

interface ThreadResponse {
  conversation: { id: string; jobId: string | null; applicationId: string | null };
  messages: Message[];
  other: { id: string; name: string; role: "candidate" | "employer" };
  job: Job | null;
}

export default function ThreadView({
  conversationId,
  userId,
}: {
  conversationId: string;
  userId: string;
}) {
  const toast = useToast();
  const [data, setData] = useState<ThreadResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const initialScroll = useRef(false);

  const load = useCallback(
    (signal?: AbortSignal) =>
      fetchJson<ThreadResponse>(`/api/conversations/${conversationId}`, { signal })
        .then((outcome) => {
          setData(outcome);
          setError(null);
        })
        .catch((err: unknown) => {
          if ((err as Error).name === "AbortError") return;
          setError(errorMessage(err, "Could not load this conversation."));
        }),
    [conversationId],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    const timer = window.setInterval(() => void load(), 12_000);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [load]);

  // Keep the newest message in view when the thread first loads or grows.
  useEffect(() => {
    if (!data) return;
    bottomRef.current?.scrollIntoView({ block: "end", behavior: initialScroll.current ? "auto" : "smooth" });
    initialScroll.current = true;
  }, [data]);

  const send = async () => {
    const body = draft.trim();
    if (!body) return;
    setSending(true);
    try {
      await postJson(`/api/conversations/${conversationId}/messages`, { body });
      setDraft("");
      await load();
    } catch (err) {
      toast.push(errorMessage(err, "Could not send the message."), "error");
    } finally {
      setSending(false);
      bottomRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
    }
  };

  if (error) {
    return (
      <div className="mx-auto max-w-2xl p-4 sm:p-6">
        <div className="panel">
          <EmptyState
            title="Conversation unavailable"
            body={error}
            action={
              <Link href="/messages" className="btn btn-primary">
                Back to messages
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-2xl p-4 sm:p-6">
        <LoadingBlock label="Loading conversation…" />
      </div>
    );
  }

  return (
    <div className="mx-auto flex h-full min-h-0 max-w-3xl flex-col p-4 sm:p-6">
      {/* Header */}
      <header className="flex shrink-0 items-center gap-3 border-b border-line pb-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-[#fbfaf5]">
          {initials(data.other.name)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{data.other.name}</p>
          <p className="truncate text-xs text-ink-soft">
            {data.other.role === "employer" ? "Employer" : "Candidate"}
            {data.job ? ` · ${data.job.title}` : ""}
          </p>
        </div>
        {data.job ? (
          <Link href={`/jobs/${data.job.id}`} className="btn btn-sm btn-ghost">
            Vacancy
          </Link>
        ) : null}
        {data.conversation.applicationId ? (
          <Link href={`/applications/${data.conversation.applicationId}`} className="btn btn-sm btn-soft">
            Application
          </Link>
        ) : null}
      </header>

      {/* Messages */}
      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto py-4">
        {data.messages.length === 0 ? (
          <p className="py-10 text-center text-sm text-ink-soft">
            No messages yet. Say something useful about the role — timelines, availability,
            questions.
          </p>
        ) : (
          <ul className="space-y-3">
            {data.messages.map((message) => {
              const mine = message.senderUserId === userId;
              return (
                <li key={message.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 ${
                      mine ? "bg-primary-soft text-ink" : "bg-surface-muted text-ink"
                    }`}
                  >
                    <p className="whitespace-pre-line text-sm">{message.body}</p>
                    <p className="mt-1 text-[11px] text-ink-faint">{timeAgo(message.createdAt)}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      <div className="shrink-0 border-t border-line pt-3">
        <div className="flex items-end gap-2">
          <textarea
            className="input min-h-12 max-h-40 resize-y"
            placeholder="Write a message…"
            maxLength={2000}
            rows={2}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                event.preventDefault();
                void send();
              }
            }}
          />
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void send()}
            disabled={sending || draft.trim().length === 0}
          >
            {sending ? <Spinner /> : null} Send
          </button>
        </div>
        <p className="mt-1.5 text-[11px] text-ink-faint">
          ⌘/Ctrl + Enter to send · messages are stored with the application record
        </p>
      </div>
    </div>
  );
}
