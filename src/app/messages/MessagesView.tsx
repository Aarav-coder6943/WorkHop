"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { EmptyState, LoadingBlock } from "@/components/ui";
import { errorMessage, fetchJson } from "@/lib/client";
import { initials, timeAgo } from "@/lib/format";

interface ConversationRow {
  id: string;
  jobId: string | null;
  applicationId: string | null;
  otherName: string;
  lastMessage: string;
  lastAt: string;
  unread: number;
}

export default function MessagesView() {
  const [rows, setRows] = useState<ConversationRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    (signal?: AbortSignal) =>
      fetchJson<{ conversations: ConversationRow[] }>("/api/conversations", { signal })
        .then((data) => {
          setRows(data.conversations);
          setError(null);
        })
        .catch((err: unknown) => {
          if ((err as Error).name === "AbortError") return;
          setError(errorMessage(err, "Could not load your messages."));
        }),
    [],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    const timer = window.setInterval(() => void load(), 30_000);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [load]);

  if (error) {
    return (
      <div className="mx-auto max-w-3xl p-4 sm:p-6">
        <div className="panel">
          <EmptyState
            title="Messages unavailable"
            body={error}
            action={
              <button className="btn btn-primary" onClick={() => void load()}>
                Try again
              </button>
            }
          />
        </div>
      </div>
    );
  }

  if (!rows) {
    return (
      <div className="mx-auto max-w-3xl p-4 sm:p-6">
        <LoadingBlock label="Loading messages…" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl p-4 pb-16 sm:p-6">
      <header>
        <h1 className="text-xl font-semibold sm:text-2xl">Messages</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Conversations stay tied to a specific application, so context is never lost.
        </p>
      </header>

      {rows.length === 0 ? (
        <div className="panel mt-4">
          <EmptyState
            title="No conversations yet"
            body="Message an employer from an application, or a candidate from your applicant list — the thread will appear here."
            icon={<span aria-hidden className="text-2xl">💬</span>}
            action={
              <Link href="/applications" className="btn btn-primary">
                Go to applications
              </Link>
            }
          />
        </div>
      ) : (
        <ul className="mt-4 space-y-2">
          {rows.map((row) => (
            <li key={row.id}>
              <Link
                href={`/messages/${row.id}`}
                className="panel flex items-center gap-3 p-4 transition hover:border-line-strong"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-[#fbfaf5]">
                  {initials(row.otherName)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold">{row.otherName}</span>
                    <span className="shrink-0 text-[11px] text-ink-faint">
                      {row.lastAt ? timeAgo(row.lastAt) : ""}
                    </span>
                  </span>
                  <span className="mt-0.5 flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate text-sm text-ink-soft">
                      {row.lastMessage || "No messages yet"}
                    </span>
                    {row.unread > 0 ? (
                      <span className="grid min-w-5 shrink-0 place-items-center rounded-full bg-accent px-1.5 text-[10px] font-bold leading-5 text-white">
                        {row.unread}
                      </span>
                    ) : null}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-6 text-center text-xs text-ink-faint">
        WorkHop never asks for personal contact details up front — keep conversations here until
        you decide otherwise.
      </p>
    </div>
  );
}
