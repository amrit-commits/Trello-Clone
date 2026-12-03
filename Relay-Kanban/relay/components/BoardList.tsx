import { Droppable } from "@hello-pangea/dnd";
import { Plus } from "lucide-react";
import { stage, type Lane, type Card } from "@/lib/board";
import LaneTitle from "./LaneTitle";
import TaskCard from "./TaskCard";

type Props = {
  list: Lane;
  busy: boolean;
  editing: boolean;
  onEditing: (v: boolean) => void;
  rename: (name: string) => Promise<boolean>;
  remove: () => void;
  add: () => void;
  edit: (card: Card) => void;
  move: (card: Card) => void;
};
export default function BoardList({
  list,
  busy,
  editing,
  onEditing,
  rename,
  remove,
  add,
  edit,
  move,
}: Props) {
  return (
    <section className="lane">
      <LaneTitle {...{ list, busy, editing, onEditing, rename, remove }} />
      <Droppable droppableId={list.id}>
        {(provided, snapshot) => (
          <div
            ref={provided.innerRef}
            {...provided.droppableProps}
            className={"dropzone" + (snapshot.isDraggingOver ? " over" : "")}
          >
            {list.cards.map((card, i) => (
              <TaskCard
                key={card.id}
                card={card}
                index={i}
                busy={busy}
                done={stage(list.title) === "done"}
                edit={() => edit(card)}
                move={() => move(card)}
              />
            ))}
            {provided.placeholder}
          </div>
        )}
      </Droppable>
      <button className="add-card" disabled={busy} onClick={add}>
        <Plus size={16} />
        Add card
      </button>
    </section>
  );
}
