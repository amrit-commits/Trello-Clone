import { Draggable } from "@hello-pangea/dnd";
import { createPortal } from "react-dom";
import { ArrowLeftRight, CalendarDays, GripVertical } from "lucide-react";
import type { Card } from "@/lib/board";
function dateInfo(value: string | null, done: boolean) {
  if (!value) return { label: "No due date", tone: "" };
  const date = new Date(value + "T00:00:00Z");
  const days =
    (date.valueOf() - Date.parse(new Date().toISOString().slice(0, 10))) /
    86400000;
  return {
    label: date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    }),
    tone: done ? "" : days < 0 ? "overdue" : days <= 3 ? "due-soon" : "",
  };
}
export default function TaskCard({
  card,
  index,
  busy,
  done,
  edit,
  move,
}: {
  card: Card;
  index: number;
  busy: boolean;
  done: boolean;
  edit: () => void;
  move: () => void;
}) {
  const { label, tone } = dateInfo(card.due_date, done);
  return (
    <Draggable draggableId={card.id} index={index} isDragDisabled={busy}>
      {(drag, state) => {
        const node = (
          <div
            ref={drag.innerRef}
            {...drag.draggableProps}
            className={"task-wrap" + (state.isDragging ? " lifted" : "")}
            data-card={card.id}
          >
            <article
              className="task"
              style={{ animationDelay: Math.min(index, 8) * 60 + "ms" }}
            >
              <div className="card-line">
                <span className={"priority " + card.priority.toLowerCase()}>
                  <i />
                  {card.priority} priority
                </span>
                <button
                  className="move-action"
                  disabled={busy}
                  onClick={move}
                  aria-label={"Move " + card.title}
                  title="Move card"
                >
                  <ArrowLeftRight size={14} />
                </button>
                <span
                  {...drag.dragHandleProps}
                  onFocus={(event) => {
                    if (state.isDragging) return;
                    const row = event.currentTarget.closest(".task-wrap");
                    const rect = row?.getBoundingClientRect();
                    if (
                      rect &&
                      (rect.bottom > innerHeight - 16 || rect.top < 16)
                    )
                      row?.scrollIntoView({
                        block: "center",
                        inline: "nearest",
                      });
                  }}
                  aria-label={"Drag " + card.title}
                  className="grip"
                >
                  <GripVertical size={16} />
                </span>
              </div>
              <button className="card-body" disabled={busy} onClick={edit}>
                <strong>{card.title}</strong>
                {card.description && (
                  <span className="description">{card.description}</span>
                )}
                <span className={"card-foot " + tone}>
                  <CalendarDays size={13} />
                  {label}
                  {tone === "overdue"
                    ? " · Overdue"
                    : tone === "due-soon"
                      ? " · Due soon"
                      : ""}
                </span>
              </button>
            </article>
          </div>
        );
        return state.isDragging ? createPortal(node, document.body) : node;
      }}
    </Draggable>
  );
}
