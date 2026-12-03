"use client";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  Menu,
  PanelsTopLeft,
  Activity,
  ChartNoAxesColumn,
  RefreshCw,
} from "lucide-react";
export type View = "Boards" | "Activity" | "Insights";
export function Mark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  );
}
export default function TopBar({
  view,
  select,
  menu,
  create,
  status,
  last,
  retry,
  disabled,
}: {
  view: View;
  select: (v: View) => void;
  menu: () => void;
  create: () => void;
  status: "Live" | "Syncing" | "Offline";
  last: number;
  retry: () => void;
  disabled: boolean;
}) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <header className="topbar">
      <button
        className="mobile-toggle icon"
        onClick={menu}
        aria-label="Open navigation"
      >
        <Menu size={18} />
      </button>
      <button
        className="logo-chip"
        onClick={() => select("Boards")}
        aria-label="Relay boards"
      >
        <Mark />
        Relay
      </button>
      <nav className="view-nav" aria-label="Workspace views">
        {(
          [
            ["Boards", PanelsTopLeft],
            ["Activity", Activity],
            ["Insights", ChartNoAxesColumn],
          ] as const
        ).map(([v, Icon]) => (
          <button
            key={v}
            aria-label={v}
            aria-current={view === v ? "page" : undefined}
            onClick={() => select(v)}
          >
            <Icon size={15} />
            <span>{v}</span>
          </button>
        ))}
      </nav>
      <div className="sync">
        <span role="status" className={"signal " + status.toLowerCase()}>
          <i />
          {status}
        </span>
        {status === "Offline" ? (
          <button aria-label="Retry sync" onClick={retry}>
            <RefreshCw size={14} />
          </button>
        ) : (
          last > 0 && (
            <small>
              Synced {Math.max(0, Math.floor((now - last) / 1000))}s ago
            </small>
          )
        )}
      </div>
      <button disabled={disabled} className="new-board" onClick={create}>
        New board{" "}
        <b className="arrow-badge">
          <ArrowUpRight size={14} />
        </b>
      </button>
    </header>
  );
}
