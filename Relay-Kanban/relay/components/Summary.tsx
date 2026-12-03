"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Copy, RefreshCw, Sparkles } from "lucide-react";
import Markdown from "react-markdown";
import { db } from "@/lib/supabase";
import type { Board } from "@/lib/board";
import { OrbFallback } from "./OrbScene";
import Dialog from "./Dialog";
const unavailable =
  "AI summaries aren’t available right now. Please try again later.";
export default function Summary({
  board,
  close,
}: {
  board: Board;
  close: () => void;
}) {
  const [summary, setSummary] = useState("");
  const [visible, setVisible] = useState("");
  const [copyError, setCopyError] = useState("");
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const generate = useCallback(async () => {
    controller.current?.abort();
    const req = new AbortController();
    controller.current = req;
    setBusy(true);
    setSummary("");
    setVisible("");
    setCopyError("");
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
      if (req.signal.aborted) return;
      if (!r.ok) {
        setError(
          r.status === 429
            ? "Please wait before requesting another summary."
            : r.status === 409
              ? "The board changed. Close this drawer and refresh the board."
              : unavailable,
        );
        return;
      }
      setSummary(body.summary);
    } catch {
      if (!req.signal.aborted) setError(unavailable);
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
  useEffect(() => {
    if (!summary) return;
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const tokens = summary.match(/\S+\s*|\s+/g) ?? [];
    let start = performance.now(),
      timer = 0;
    const draw = () => {
      const count = preference.matches
        ? tokens.length
        : Math.min(
            tokens.length,
            1 + Math.floor((performance.now() - start) / 14),
          );
      setVisible(tokens.slice(0, count).join(""));
      if (count < tokens.length) timer = window.setTimeout(draw, 42);
    };
    draw();
    return () => clearTimeout(timer);
  }, [summary]);
  return (
    <Dialog title="AI Board Summary" drawer onClose={close}>
      <div className="drawer-context">
        <Sparkles size={19} />
        {board.title}
      </div>
      {busy && (
        <div role="status" className="skeleton">
          <div className="mini-orbs">
            <OrbFallback />
          </div>
          <p>Reviewing your board…</p>
          <i />
          <i />
          <i />
        </div>
      )}
      {error && (
        <div role="alert" className="alert summary-error">
          <p>{error}</p>
          <button onClick={generate}>
            <RefreshCw size={14} />
            Try again
          </button>
        </div>
      )}
      {!busy && summary && (
        <article className="markdown" aria-busy={visible !== summary}>
          <Markdown skipHtml disallowedElements={["img", "a"]} unwrapDisallowed>
            {visible}
          </Markdown>
        </article>
      )}
      <span className="sr-only" role="status">
        {summary && visible === summary
          ? "Summary ready to read."
          : summary
            ? "Displaying summary."
            : ""}
      </span>
      {copyError && <p role="alert">{copyError}</p>}
      <footer className="actions">
        <button disabled={busy || !summary} onClick={generate}>
          <RefreshCw size={15} /> Regenerate
        </button>
        <button
          disabled={busy || !summary}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(summary);
              setCopied(true);
            } catch {
              setCopyError(
                "Clipboard access failed. Select the report text to copy it.",
              );
            }
          }}
        >
          {copied ? <Check className="copied" size={15} /> : <Copy size={15} />}
          {copied ? "Copied" : "Copy Summary"}
        </button>
      </footer>
    </Dialog>
  );
}
