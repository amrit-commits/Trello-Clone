import { ChevronDown, Layers3, Plus, X, FolderKanban } from "lucide-react";
import { Mark } from "./TopBar";
import type { BoardRef } from "@/lib/board";
export default function Sidebar({
  mobile,
  close,
  boards,
  activeId,
  busy,
  create,
  switchBoard,
}: {
  mobile: boolean;
  close: () => void;
  boards: BoardRef[];
  activeId?: string;
  busy: boolean;
  create: () => void;
  switchBoard: (id: string) => void;
}) {
  return (
    <aside className={mobile ? "sidebar visible" : "sidebar"}>
      <div className="brand">
        <Mark />
        Relay
        <button
          className="mobile-only icon"
          aria-label="Close navigation"
          onClick={() => close()}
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
        <ChevronDown className="workspace-chevron" size={14} />
        <select
          className="board-switch"
          aria-label="Switch workspace board"
          disabled={busy || !boards.length}
          value={activeId ?? ""}
          onChange={(e) => switchBoard(e.target.value)}
        >
          <optgroup label="Engineering workspace">
            {boards.map((b) => (
              <option key={b.id} value={b.id}>
                {b.title}
              </option>
            ))}
          </optgroup>
        </select>
      </div>
      <div className="side-label">
        Your boards
        <button
          disabled={busy}
          className="icon"
          aria-label="Create board"
          onClick={() => create()}
        >
          <Plus size={15} />
        </button>
      </div>
      <nav>
        {boards.map((b) => (
          <button
            key={b.id}
            title={b.title}
            aria-label={b.title}
            className={b.id === activeId ? "selected" : ""}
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
  );
}
