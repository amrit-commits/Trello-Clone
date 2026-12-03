import { Trash2 } from "lucide-react";
import Dialog from "./Dialog";
import type { Card } from "@/lib/board";
export type Editor = {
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
export default function EditorForm({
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
