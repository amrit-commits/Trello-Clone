"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Copy, RefreshCw, Sparkles } from "lucide-react";
import Markdown from "react-markdown";
import { db } from "@/lib/supabase";
import type { Board } from "@/lib/board";
import Dialog from "./Dialog";
export default function Summary({
  board,
  close,
}: {
  board: Board;
  close: () => void;
}) {
  const [summary, setSummary] = useState("");
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const generate = useCallback(async () => {
    controller.current?.abort();
    const req = new AbortController();
    controller.current = req;
    setBusy(true);
    setError("");
    setCopied(false);
    try {
      const { data } = await db().auth.getSession();
      const r = await fetch("/api/summarize", {
        method: "POST",
        signal: req.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + (data.session?.access_token ?? ""),
        },
        body: JSON.stringify(board),
      });
      const body = await r.json();
      if (!r.ok) throw new Error(body.error || "Generation failed.");
      if (!req.signal.aborted) setSummary(body.summary);
    } catch (e) {
      if (!req.signal.aborted)
        setError(e instanceof Error ? e.message : "Generation failed.");
    } finally {
      if (!req.signal.aborted) setBusy(false);
    }
  }, [board]);
  useEffect(() => {
    const timer = setTimeout(() => void generate(), 0);
    return () => {
      clearTimeout(timer);
      controller.current?.abort();
    };
  }, [generate]);
  return (
    <Dialog title="AI Board Summary" drawer onClose={close}>
      <div className="drawer-context">
        <Sparkles size={19} />
        {board.title}
      </div>
      {busy && (
        <div role="status" className="skeleton">
          <p>Reviewing your board…</p>
          <i />
          <i />
          <i />
        </div>
      )}
      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
      {!busy && summary && (
        <article className="markdown">
          <Markdown skipHtml disallowedElements={["img", "a"]} unwrapDisallowed>
            {summary}
          </Markdown>
        </article>
      )}
      <footer className="actions">
        <button disabled={busy} onClick={generate}>
          <RefreshCw size={15} /> Regenerate
        </button>
        <button
          disabled={busy || !summary}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(summary);
              setCopied(true);
            } catch {
              setError(
                "Clipboard access failed. Select the report text to copy it.",
              );
            }
          }}
        >
          <Copy size={15} />
          {copied ? "Copied" : "Copy Summary"}
        </button>
      </footer>
    </Dialog>
  );
}
