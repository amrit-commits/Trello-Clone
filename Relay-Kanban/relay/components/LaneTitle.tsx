import { useState, useEffect, useRef } from "react";
import { Ellipsis, Pencil, Trash2, Check } from "lucide-react";
import { stage, displayListTitle, type Lane } from "@/lib/board";
export default function LaneTitle({
  list,
  busy,
  editing,
  onEditing: setEditing,
  rename,
  remove,
}: {
  list: Lane;
  busy: boolean;
  editing: boolean;
  onEditing: (value: boolean) => void;
  rename: (name: string) => Promise<boolean>;
  remove: () => void;
}) {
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
            defaultValue={displayListTitle(list.title)}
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
            {displayListTitle(list.title)}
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
