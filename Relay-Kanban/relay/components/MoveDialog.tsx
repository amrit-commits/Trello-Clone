import { useState } from "react";
import Dialog from "./Dialog";
import { type Board, type Card, displayListTitle } from "@/lib/board";
export default function MoveDialog({
  board,
  card,
  close,
  save,
}: {
  board: Board;
  card: Card;
  close: () => void;
  save: (id: string, index: number) => void;
}) {
  const [list, setList] = useState(card.list_id);
  const items =
    board.lists
      .find((l) => l.id === list)
      ?.cards.filter((c) => c.id !== card.id) ?? [];
  const [index, setIndex] = useState(
    board.lists
      .find((l) => l.id === list)
      ?.cards.findIndex((c) => c.id === card.id) ?? 0,
  );
  return (
    <Dialog title="Move card" onClose={close}>
      <p>{card.title}</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save(list, index);
        }}
      >
        <label>
          Destination list
          <select
            value={list}
            onChange={(e) => {
              setList(e.target.value);
              setIndex(0);
            }}
          >
            {board.lists.map((l) => (
              <option value={l.id} key={l.id}>
                {displayListTitle(l.title)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Position
          <select
            value={index}
            onChange={(e) => setIndex(Number(e.target.value))}
          >
            {items.map((c, i) => (
              <option value={i} key={c.id}>
                Before {c.title}
              </option>
            ))}
            <option value={items.length}>At the end</option>
          </select>
        </label>
        <footer className="actions">
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button className="primary">Move card</button>
        </footer>
      </form>
    </Dialog>
  );
}
