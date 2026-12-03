"use client";
import { useLayoutEffect, useEffect, useRef, useState } from "react";
import { DragDropContext, type DropResult } from "@hello-pangea/dnd";
import {
  ArrowUpRight,
  Columns3,
  Pencil,
  Trash2,
  Plus,
  Sparkles,
} from "lucide-react";
import { boardIndex, db, initialize, loadBoard } from "@/lib/supabase";
import {
  moveCard,
  stage,
  type Board,
  type BoardRef,
  type Card,
  displayListTitle,
} from "@/lib/board";

import EditorForm, { type Editor } from "./EditorForm";
import BoardList from "./BoardList";
import BoardHero from "./BoardHero";
import Sidebar from "./Sidebar";
import TopBar, { type View } from "./TopBar";
import BoardDetails from "./BoardDetails";
import Toast from "./Toast";
import { OrbFallback } from "./OrbScene";

import MoveDialog from "./MoveDialog";
import { previewEdit } from "@/lib/optimistic";

import Summary from "./Summary";

function message(e: unknown) {
  return e && typeof e === "object" && "message" in e
    ? String(e.message)
    : "Unable to reach the workspace.";
}
export default function Workspace() {
  const [boards, setBoards] = useState<BoardRef[]>([]);
  const [board, setBoard] = useState<Board | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [edit, setEdit] = useState<Editor | null>(null);
  const [summary, setSummary] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [ready, setReady] = useState(false);
  const [view, setView] = useState<View>("Boards");
  const [moving, setMoving] = useState<Card | null>(null);
  const [inline, setInline] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [offline, setOffline] = useState(false);
  const [lastSync, setLastSync] = useState(0);
  const [polling, setPolling] = useState(false);
  const [retry, setRetry] = useState(0);
  const [toast, setToast] = useState("");
  const generation = useRef(0);
  const settling = useRef<string | null>(null);
  const before = useRef<Map<string, DOMRect> | null>(null);
  const lock = useRef(false);
  async function refresh(preferred?: string) {
    const entries = await boardIndex();
    const id = entries.find((b) => b.id === preferred)?.id ?? entries[0]?.id;
    const next = id ? await loadBoard(id) : null;
    setLastSync(Date.now());
    setOffline(false);
    setBoards(entries);
    setBoard(next);
    if (id) localStorage.setItem("relay.active", id);
    return next;
  }
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        await initialize();
        if (alive) {
          await refresh(localStorage.getItem("relay.active") ?? undefined);
          setReady(true);
        }
      } catch (e) {
        if (alive) {
          setOffline(true);
          const detail = message(e);
          setError(
            /anonymous sign-ins are disabled/i.test(detail)
              ? "Enable Allow anonymous sign-ins in your Supabase project's Authentication settings, save, then reload."
              : detail,
          );
        }
      } finally {
        if (alive) setBusy(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 4200);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    const disconnected = () => {
      generation.current++;
      setOffline(true);
    };
    const connected = () => setRetry((n) => n + 1);
    window.addEventListener("offline", disconnected);
    window.addEventListener("online", connected);
    return () => {
      window.removeEventListener("offline", disconnected);
      window.removeEventListener("online", connected);
    };
  }, []);
  useLayoutEffect(() => {
    const dropped = settling.current;
    settling.current = null;
    if (dropped && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      document
        .querySelector(`[data-card="${CSS.escape(dropped)}"] .task`)
        ?.animate(
          [
            { transform: "scale(1.03) rotate(2deg)" },
            { transform: "scale(.99) rotate(-.4deg)", offset: 0.65 },
            { transform: "none" },
          ],
          { duration: 310, easing: "ease-out" },
        );
    }
    const previous = before.current;
    before.current = null;
    if (!previous || matchMedia("(prefers-reduced-motion: reduce)").matches)
      return;
    document.querySelectorAll<HTMLElement>("[data-card]").forEach((el) => {
      const old = previous.get(el.dataset.card!);
      const now = el.getBoundingClientRect();
      if (
        old &&
        (Math.abs(old.left - now.left) > 1 || Math.abs(old.top - now.top) > 1)
      ) {
        el.animate(
          [
            {
              transform: `translate(${old.left - now.left}px,${old.top - now.top}px)`,
            },
            { transform: "none" },
          ],
          { duration: 420, easing: "cubic-bezier(.2,.85,.3,1.05)" },
        );
      } else if (!old) {
        el.classList.add("arrived");
        el.addEventListener(
          "animationend",
          () => el.classList.remove("arrived"),
          { once: true },
        );
      }
    });
  }, [board]);
  useEffect(() => {
    if (!ready || busy || edit || moving || summary || inline || dragging) {
      setPolling(false);
      return;
    }
    let cancelled = false,
      running = false;
    async function poll() {
      if (running || document.hidden || lock.current) return;
      const ticket = generation.current;
      running = true;
      setPolling(true);
      try {
        const entries = await boardIndex();
        const selected =
          entries.find((entry) => entry.id === board?.id) ?? entries[0];
        const id = selected?.id;
        const unchanged =
          board &&
          selected?.id === board.id &&
          selected.revision === board.revision;
        const next = unchanged ? board : id ? await loadBoard(id) : null;
        if (cancelled || ticket !== generation.current || lock.current) return;
        setBoards(entries);
        if (next?.id !== board?.id || next?.revision !== board?.revision) {
          before.current = new Map(
            Array.from(
              document.querySelectorAll<HTMLElement>("[data-card]"),
              (el) => [el.dataset.card!, el.getBoundingClientRect()],
            ),
          );
          setBoard(next);
          if (id) localStorage.setItem("relay.active", id);
        }
        setLastSync(Date.now());
        setOffline(false);
      } catch {
        if (!cancelled && ticket === generation.current) setOffline(true);
      } finally {
        running = false;
        if (!cancelled) setPolling(false);
      }
    }
    const interval = setInterval(poll, 8000);
    const onVisible = () => {
      if (!document.hidden) void poll();
    };
    document.addEventListener("visibilitychange", onVisible);
    if (retry) void poll();
    return () => {
      cancelled = true;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [ready, busy, edit, moving, summary, inline, dragging, board, retry]);
  useEffect(() => {
    if (!mobile) return;
    const sheet = document.querySelector<HTMLElement>(".sidebar");
    const back = document.activeElement as HTMLElement | null;
    const main = document.querySelector<HTMLElement>(".main-area");
    if (main) main.inert = true;
    const close = sheet?.querySelector<HTMLButtonElement>(".mobile-only");
    close?.focus();
    function handle(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setMobile(false);
        return;
      }
      if (e.key !== "Tab" || !sheet) return;
      const items = Array.from(
        sheet.querySelectorAll<HTMLElement>(
          "button:not(:disabled),select:not(:disabled)",
        ),
      ).filter((el) => el.getClientRects().length);
      const first = items[0],
        last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first?.focus();
      }
    }
    const wide = matchMedia("(min-width:701px)");
    const resize = () => {
      if (wide.matches) setMobile(false);
    };
    wide.addEventListener("change", resize);
    document.addEventListener("keydown", handle);
    return () => {
      if (main) main.inert = false;
      back?.focus();
      wide.removeEventListener("change", resize);
      document.removeEventListener("keydown", handle);
    };
  }, [mobile]);
  function open(e: Editor) {
    setError("");
    generation.current++;
    setMobile(false);
    setInline(null);
    setEdit(e);
  }
  async function switchBoard(id: string) {
    if (lock.current || busy) return;
    generation.current++;
    lock.current = true;
    setBusy(true);
    setError("");
    setMobile(false);
    try {
      setInline(null);
      await refresh(id);
      setView("Boards");
    } catch (e) {
      setOffline(true);
      setError(message(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function write(
    op: string,
    p: Record<string, unknown>,
    optimistic?: Board,
  ) {
    if (lock.current || busy) return false;
    generation.current++;
    lock.current = true;
    setBusy(true);
    setError("");
    if (op.startsWith("list.") && typeof p.title === "string")
      p = { ...p, title: displayListTitle(p.title) };
    if (op === "board.create") {
      optimistic = {
        id: crypto.randomUUID(),
        title: String(p.title ?? ""),
        revision: 0,
        lists: [],
      };
      setBoards([...boards, optimistic]);
    }
    optimistic ??= board ? previewEdit(board, op, p) : undefined;
    if (optimistic) setBoard(optimistic);
    let committed = false;
    let savedBoardId: string | undefined;
    try {
      const command = {
        op,
        b: board?.id ?? null,
        rev: board?.revision ?? null,
        p,
      };
      let result = await db().rpc("board_write", command);
      // These SQL states guarantee that PostgreSQL rolled back the transaction.
      if (result.error && ["40001", "40P01"].includes(result.error.code)) {
        setToast("Couldn’t save, retrying…");
        result = await db().rpc("board_write", command);
      }
      if (result.error) throw result.error;
      const data = result.data;
      committed = true;
      savedBoardId = data;
      if (op === "board.create") setView("Boards");
      setEdit(null);
      await refresh(op === "board.create" ? data : board?.id);
      return true;
    } catch (e) {
      if (optimistic) setBoard(board);
      if (op === "board.create") setBoards(boards);
      setToast(
        committed
          ? "Saved. Retrying sync…"
          : "Couldn’t confirm the save. Retrying sync…",
      );
      try {
        const latest = await refresh(
          committed && op === "board.create" ? savedBoardId : board?.id,
        );
        if (committed) return true;
        setInline(null);
        // An open confirmation belongs to the board revision the user saw.
        if (latest?.id !== board?.id || latest?.revision !== board?.revision) {
          setEdit(null);
        }
        setError(message(e));
      } catch {
        setOffline(true);
        setReady(false);
        setEdit(null);
        setError(
          committed
            ? "Saved, but the board could not refresh. Reload to sync."
            : "Could not confirm the change. Reload and check the board before retrying.",
        );
      }
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function drop({ draggableId, source, destination }: DropResult) {
    if (
      !board ||
      !destination ||
      (source.index === destination.index &&
        source.droppableId === destination.droppableId)
    )
      return;
    settling.current = draggableId;
    void write(
      "card.move",
      {
        id: draggableId,
        list_id: destination.droppableId,
        position: destination.index,
      },
      moveCard(board, draggableId, destination.droppableId, destination.index),
    );
  }
  const total = board?.lists.reduce((n, l) => n + l.cards.length, 0) ?? 0;
  const done =
    board?.lists.reduce(
      (n, l) => n + (stage(l.title) === "done" ? l.cards.length : 0),
      0,
    ) ?? 0;
  const percent = total ? Math.round((100 * done) / total) : 0;
  return (
    <main className="shell">
      {mobile && (
        <button
          className="scrim"
          aria-label="Close navigation"
          onClick={() => setMobile(false)}
        />
      )}
      <Sidebar
        boards={boards}
        mobile={mobile}
        activeId={board?.id}
        busy={busy || !ready}
        create={() => open({ kind: "board.create" })}
        close={() => setMobile(false)}
        switchBoard={switchBoard}
      />
      <div className="main-area">
        <TopBar
          view={view}
          select={(v) => {
            setInline(null);
            setView(v);
          }}
          menu={() => setMobile(true)}
          create={() => open({ kind: "board.create" })}
          status={offline ? "Offline" : busy || polling ? "Syncing" : "Live"}
          last={lastSync}
          retry={() => {
            if (!ready) location.reload();
            else setRetry((n) => n + 1);
          }}
          disabled={!ready || busy}
        />
        <div className="content">
          {error && !edit && (
            <div className="alert" role="alert">
              {error} <button onClick={() => location.reload()}>Reload</button>
            </div>
          )}
          {board && ready ? (
            <>
              <BoardHero
                key={board.id}
                title={board.title}
                lists={board.lists.length}
                cards={total}
                percent={percent}
              />
              {view !== "Boards" ? (
                <BoardDetails board={board} view={view} />
              ) : (
                <>
                  <div className="toolbar">
                    <h2>
                      <Columns3 size={20} /> Board view
                    </h2>
                    <div className="tools">
                      <button
                        className="icon"
                        disabled={busy}
                        aria-label="Rename board"
                        title="Rename board"
                        onClick={() =>
                          open({ kind: "board.rename", title: board.title })
                        }
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        className="icon"
                        disabled={busy}
                        aria-label="Delete board"
                        title="Delete board"
                        onClick={() =>
                          open({ kind: "board.delete", title: board.title })
                        }
                      >
                        <Trash2 size={15} />
                      </button>
                      <button
                        disabled={busy}
                        onClick={() => open({ kind: "list.create" })}
                      >
                        <Plus size={16} />
                        Add list
                      </button>
                      <button
                        disabled={busy}
                        className="primary"
                        onClick={() => {
                          generation.current++;
                          setSummary(true);
                        }}
                      >
                        <Sparkles size={16} />
                        AI Board Summary{" "}
                        <b className="arrow-badge">
                          <ArrowUpRight size={14} />
                        </b>
                      </button>
                    </div>
                  </div>
                  <DragDropContext
                    onBeforeDragStart={() => {
                      generation.current++;
                      setDragging(true);
                    }}
                    onDragEnd={(result) => {
                      setDragging(false);
                      drop(result);
                    }}
                  >
                    <div className="board-scroll">
                      <div className="lanes">
                        {board.lists.map((list) => (
                          <BoardList
                            key={list.id}
                            list={list}
                            busy={busy}
                            editing={inline === list.id}
                            onEditing={(on) => {
                              generation.current++;
                              setInline(on ? list.id : null);
                            }}
                            rename={(title) =>
                              write("list.rename", { id: list.id, title })
                            }
                            remove={() =>
                              open({
                                kind: "list.delete",
                                id: list.id,
                                title: list.title,
                              })
                            }
                            add={() =>
                              open({ kind: "card.create", list_id: list.id })
                            }
                            edit={(card) =>
                              open({
                                kind: "card.edit",
                                id: card.id,
                                title: card.title,
                                card,
                              })
                            }
                            move={(card) => {
                              generation.current++;
                              setInline(null);
                              setMoving(card);
                            }}
                          />
                        ))}
                      </div>
                    </div>
                  </DragDropContext>
                  {board.lists.length === 0 && (
                    <div className="empty">
                      <div className="mini-orbs">
                        <OrbFallback />
                      </div>
                      <h2>Create your first list</h2>
                      <button
                        className="primary"
                        disabled={busy}
                        onClick={() => open({ kind: "list.create" })}
                      >
                        <Plus size={16} />
                        Add list
                      </button>
                    </div>
                  )}
                </>
              )}
            </>
          ) : (
            <section className="empty">
              <div className="mini-orbs">
                <OrbFallback />
              </div>
              <h1>
                {busy
                  ? "Opening workspace…"
                  : ready
                    ? "Create your first board"
                    : "Workspace unavailable"}
              </h1>
              {ready && !busy && (
                <button
                  className="primary"
                  onClick={() => open({ kind: "board.create" })}
                >
                  Create board
                </button>
              )}
            </section>
          )}
        </div>
      </div>
      <Toast message={toast} />
      {board && moving && (
        <MoveDialog
          board={board}
          card={moving}
          close={() => setMoving(null)}
          save={(list, index) => {
            setMoving(null);
            void write(
              "card.move",
              { id: moving.id, list_id: list, position: index },
              moveCard(board, moving.id, list, index),
            );
          }}
        />
      )}
      {edit && (
        <EditorForm
          key={edit.kind + (edit.id ?? "")}
          edit={edit}
          error={error}
          busy={busy}
          close={() => {
            if (!busy) {
              setEdit(null);
              setError("");
            }
          }}
          remove={() =>
            open({ kind: "card.delete", id: edit.id, title: edit.title })
          }
          save={(p) =>
            void write(edit.kind, { ...p, id: edit.id, list_id: edit.list_id })
          }
        />
      )}
      {board && summary && (
        <Summary board={board} close={() => setSummary(false)} />
      )}
    </main>
  );
}
