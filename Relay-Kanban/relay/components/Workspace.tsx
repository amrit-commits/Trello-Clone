"use client";
import { useEffect, useRef, useState } from "react";
import {
  DragDropContext,
  Draggable,
  Droppable,
  type DropResult,
} from "@hello-pangea/dnd";
import {
  Activity,
  CalendarDays,
  Check,
  ChevronRight,
  CircleCheck,
  Columns3,
  Ellipsis,
  Flag,
  FolderKanban,
  GripVertical,
  Layers3,
  LayoutDashboard,
  Menu,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { boardIndex, db, initialize, loadBoard } from "@/lib/supabase";
import {
  moveCard,
  stage,
  type Board,
  type BoardRef,
  type Card,
  type Lane,
} from "@/lib/board";
import Dialog from "./Dialog";
import Summary from "./Summary";

type Editor = {
  kind:
    | "board.create"
    | "board.rename"
    | "list.create"
    | "list.delete"
    | "board.delete"
    | "card.delete"
    | "card.create"
    | "card.edit";
  id?: string;
  title?: string;
  card?: Card;
  list_id?: string;
};
const labels: Record<Editor["kind"], string> = {
  "board.create": "Create board",
  "board.rename": "Rename board",
  "list.create": "Add list",
  "list.delete": "Delete list",
  "board.delete": "Delete board",
  "card.delete": "Delete card",
  "card.create": "Add card",
  "card.edit": "Edit card",
};
function message(e: unknown) {
  return e && typeof e === "object" && "message" in e
    ? String(e.message)
    : "Unable to reach the workspace.";
}
function shortDate(str: string) {
  return new Date(str + "T12:00:00Z").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}
function Mark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  );
}
function EditorForm({
  edit,
  busy,
  error,
  close,
  save,
  remove,
}: {
  edit: Editor;
  busy: boolean;
  error: string;
  close: () => void;
  save: (p: Record<string, unknown>) => void;
  remove: () => void;
}) {
  const deleting = edit.kind.endsWith(".delete");
  const card = edit.kind.startsWith("card.");
  return (
    <Dialog title={labels[edit.kind]} onClose={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          save(
            deleting
              ? {}
              : {
                  title: String(data.get("title") ?? "").trim(),
                  ...(card
                    ? {
                        description: data.get("description"),
                        priority: data.get("priority"),
                        due_date: data.get("due_date") || null,
                      }
                    : {}),
                },
          );
        }}
      >
        {deleting ? (
          <p>
            Delete <strong>{edit.title}</strong>
            {edit.kind === "board.delete"
              ? " and all its lists and cards"
              : edit.kind === "list.delete"
                ? " and all its cards"
                : ""}
            ? This is permanent.
          </p>
        ) : (
          <>
            <label>
              Title
              <input
                autoFocus
                name="title"
                required
                pattern=".*\S.*"
                maxLength={card ? 160 : 120}
                defaultValue={edit.title}
                placeholder={card ? "Task title" : "Name"}
              />
            </label>
            {card && (
              <>
                <label>
                  Description
                  <textarea
                    name="description"
                    maxLength={4000}
                    rows={5}
                    defaultValue={edit.card?.description}
                  />
                </label>
                <div className="fields">
                  <label>
                    Priority
                    <select
                      name="priority"
                      defaultValue={edit.card?.priority ?? "Medium"}
                    >
                      <option>Low</option>
                      <option>Medium</option>
                      <option>High</option>
                    </select>
                  </label>
                  <label>
                    Due date
                    <input
                      type="date"
                      name="due_date"
                      defaultValue={edit.card?.due_date ?? ""}
                    />
                  </label>
                </div>
              </>
            )}
          </>
        )}
        {error && (
          <p role="alert" className="alert">
            {error}
          </p>
        )}
        <footer className="actions">
          {edit.kind === "card.edit" && (
            <button
              type="button"
              className="danger icon push"
              aria-label="Delete card"
              disabled={busy}
              onClick={remove}
            >
              <Trash2 size={17} />
            </button>
          )}
          <button type="button" disabled={busy} onClick={close}>
            Cancel
          </button>
          <button
            className={deleting ? "destructive" : "primary"}
            disabled={busy}
          >
            {busy
              ? "Saving…"
              : deleting
                ? "Delete"
                : edit.kind.endsWith("create")
                  ? labels[edit.kind]
                  : "Save changes"}
          </button>
        </footer>
      </form>
    </Dialog>
  );
}
function LaneTitle({
  list,
  busy,
  rename,
  remove,
}: {
  list: Lane;
  busy: boolean;
  rename: (name: string) => Promise<boolean>;
  remove: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu) return;
    const dismiss = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenu(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu(false);
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [menu]);
  return (
    <div className="lane-head">
      <i className={"dot " + stage(list.title)} />
      {editing ? (
        <form
          className="inline-edit"
          onSubmit={async (e) => {
            e.preventDefault();
            const name = String(
              new FormData(e.currentTarget).get("name"),
            ).trim();
            if (name && (await rename(name))) setEditing(false);
          }}
        >
          <input
            autoFocus
            aria-label="List name"
            name="name"
            maxLength={120}
            defaultValue={list.title}
            onKeyDown={(e) => {
              if (e.key === "Escape") setEditing(false);
            }}
          />
          <button disabled={busy} aria-label="Save list name">
            <Check size={16} />
          </button>
        </form>
      ) : (
        <>
          <button
            title="Rename list"
            className="lane-title"
            disabled={busy}
            onClick={() => setEditing(true)}
          >
            {list.title}
          </button>
          <span className="count">{list.cards.length}</span>
        </>
      )}
      <div className="lane-menu" ref={menuRef}>
        <button
          disabled={busy}
          className="icon"
          aria-label={"Options for " + list.title}
          aria-expanded={menu}
          onClick={() => setMenu(!menu)}
        >
          <Ellipsis size={19} />
        </button>
        {menu && (
          <div className="popover">
            <button
              onClick={() => {
                setEditing(true);
                setMenu(false);
              }}
            >
              <Pencil size={14} />
              Rename list
            </button>
            <button
              onClick={() => {
                remove();
                setMenu(false);
              }}
            >
              <Trash2 size={14} />
              Delete list
            </button>
          </div>
        )}
      </div>
    </div>
  );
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
  const lock = useRef(false);
  async function refresh(preferred?: string) {
    const entries = await boardIndex();
    const id = entries.find((b) => b.id === preferred)?.id ?? entries[0]?.id;
    const next = id ? await loadBoard(id) : null;
    setBoards(entries);
    setBoard(next);
    if (id) localStorage.setItem("relay.active", id);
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
        if (alive) setError(message(e));
      } finally {
        if (alive) setBusy(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);
  function open(e: Editor) {
    setError("");
    setEdit(e);
  }
  async function switchBoard(id: string) {
    if (lock.current || busy) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setMobile(false);
    try {
      await refresh(id);
    } catch (e) {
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
    lock.current = true;
    setBusy(true);
    setError("");
    if (optimistic) setBoard(optimistic);
    let committed = false;
    try {
      const { data, error: failure } = await db().rpc("board_write", {
        op,
        b: board?.id ?? null,
        rev: board?.revision ?? null,
        p,
      });
      if (failure) throw failure;
      committed = true;
      setEdit(null);
      await refresh(op === "board.create" ? data : board?.id);
      return true;
    } catch (e) {
      if (optimistic) setBoard(board);
      try {
        await refresh(board?.id);
      } catch {
        setReady(false);
      }
      setError(
        committed
          ? "Saved, but the board could not refresh. Reload to sync."
          : message(e),
      );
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
      <aside className={mobile ? "sidebar visible" : "sidebar"}>
        <div className="brand">
          <Mark />
          Relay
          <button
            className="mobile-only icon"
            aria-label="Close navigation"
            onClick={() => setMobile(false)}
          >
            <X size={18} />
          </button>
        </div>
        <div className="workspace-id">
          <div className="workspace-icon">
            <Layers3 size={21} />
          </div>
          <div>
            <strong>Engineering</strong>
            <small>Personal workspace</small>
          </div>
        </div>
        <div className="side-label">
          Your boards
          <button
            disabled={busy || !ready}
            className="icon"
            aria-label="Create board"
            onClick={() => open({ kind: "board.create" })}
          >
            <Plus size={15} />
          </button>
        </div>
        <nav>
          {boards.map((b) => (
            <button
              key={b.id}
              className={b.id === board?.id ? "selected" : ""}
              disabled={busy}
              onClick={() => switchBoard(b.id)}
            >
              <FolderKanban size={17} />
              <span>{b.title}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="avatar">E</div>
          <div>
            <strong>Engineering workspace</strong>
            <small>Personal account</small>
          </div>
        </div>
      </aside>
      <div className="main-area">
        <header className="topbar">
          <button
            className="mobile-only icon"
            aria-label="Open navigation"
            onClick={() => setMobile(true)}
          >
            <Menu />
          </button>
          <LayoutDashboard size={16} />
          <span>Workspace</span>
          <ChevronRight size={14} />
          <strong>Boards</strong>
          <span className="save-state" role="status">
            <i />
            {busy
              ? "Syncing…"
              : error
                ? "Check workspace"
                : ready
                  ? "Workspace synced"
                  : "Offline"}
          </span>
        </header>
        <div className="content">
          {error && !edit && (
            <div className="alert" role="alert">
              {error} <button onClick={() => location.reload()}>Reload</button>
            </div>
          )}
          {board && ready ? (
            <>
              <section className="banner">
                <div className="orbit" aria-hidden="true">
                  {Array.from({ length: 13 }, (_, i) => (
                    <i
                      key={i}
                      style={{ width: 125 + i * 24, height: 125 + i * 24 }}
                    />
                  ))}
                </div>
                <div className="banner-body">
                  <div className="eyebrow">
                    <FolderKanban size={15} />
                    Project board
                  </div>
                  <h1>{board.title}</h1>
                  <div className="board-facts">
                    <span>
                      <Columns3 />
                      {board.lists.length} lists
                    </span>
                    <span>
                      <Layers3 />
                      {total} cards
                    </span>
                    <span>
                      <CircleCheck />
                      {percent}% complete
                    </span>
                  </div>
                </div>
              </section>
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
                    onClick={() => setSummary(true)}
                  >
                    <Sparkles size={16} />
                    AI Board Summary
                  </button>
                </div>
              </div>
              <DragDropContext onDragEnd={drop}>
                <div className="board-scroll">
                  <div className="lanes">
                    {board.lists.map((list) => (
                      <section key={list.id} className="lane">
                        <LaneTitle
                          list={list}
                          busy={busy}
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
                        />
                        <Droppable droppableId={list.id}>
                          {(provided, snapshot) => (
                            <div
                              ref={provided.innerRef}
                              {...provided.droppableProps}
                              className={
                                "dropzone" +
                                (snapshot.isDraggingOver ? " over" : "")
                              }
                            >
                              {list.cards.map((card, i) => (
                                <Draggable
                                  key={card.id}
                                  draggableId={card.id}
                                  index={i}
                                  isDragDisabled={busy}
                                >
                                  {(drag, state) => (
                                    <div
                                      ref={drag.innerRef}
                                      {...drag.draggableProps}
                                      className={
                                        "task" +
                                        (state.isDragging ? " dragging" : "")
                                      }
                                    >
                                      <div className="card-line">
                                        <span
                                          className={
                                            "priority " +
                                            card.priority.toLowerCase()
                                          }
                                        >
                                          <Flag size={11} />
                                          {card.priority} priority
                                        </span>
                                        <span
                                          {...drag.dragHandleProps}
                                          aria-label={"Drag " + card.title}
                                          className="grip"
                                        >
                                          <GripVertical size={16} />
                                        </span>
                                      </div>
                                      <button
                                        className="card-body"
                                        disabled={busy}
                                        onClick={() =>
                                          open({
                                            kind: "card.edit",
                                            id: card.id,
                                            title: card.title,
                                            card,
                                          })
                                        }
                                      >
                                        <strong>{card.title}</strong>
                                        {card.description && (
                                          <span className="description">
                                            {card.description}
                                          </span>
                                        )}
                                        <span className="card-foot">
                                          <CalendarDays size={13} />
                                          {card.due_date
                                            ? shortDate(card.due_date)
                                            : "No due date"}
                                        </span>
                                      </button>
                                    </div>
                                  )}
                                </Draggable>
                              ))}
                              {provided.placeholder}
                            </div>
                          )}
                        </Droppable>
                        <button
                          className="add-card"
                          disabled={busy}
                          onClick={() =>
                            open({ kind: "card.create", list_id: list.id })
                          }
                        >
                          <Plus size={16} />
                          Add card
                        </button>
                      </section>
                    ))}
                  </div>
                </div>
              </DragDropContext>
              {board.lists.length === 0 && (
                <div className="empty">
                  <Columns3 />
                  <h2>Add your first list</h2>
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
          ) : (
            <section className="empty">
              <Activity />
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
