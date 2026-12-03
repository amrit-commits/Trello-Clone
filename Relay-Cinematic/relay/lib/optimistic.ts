import { cardSchema, displayListTitle, type Board } from "./board";
// Temporary IDs are used only while writes are locked. Refresh adopts the database IDs.
export function previewEdit(
  board: Board,
  op: string,
  p: Record<string, unknown>,
): Board | undefined {
  const title = typeof p.title === "string" ? p.title : "";
  if (op === "board.rename") return { ...board, title };
  if (op === "list.create")
    return {
      ...board,
      lists: [
        ...board.lists,
        {
          id: crypto.randomUUID(),
          title: displayListTitle(title),
          position: board.lists.length,
          cards: [],
        },
      ],
    };
  if (op === "list.rename")
    return {
      ...board,
      lists: board.lists.map((l) =>
        l.id === p.id ? { ...l, title: displayListTitle(title) } : l,
      ),
    };
  if (op !== "card.create" && op !== "card.edit") return;
  return {
    ...board,
    lists: board.lists.map((l) => {
      if (op === "card.create" && p.list_id === l.id) {
        const result = cardSchema.safeParse({
          ...p,
          id: crypto.randomUUID(),
          position: l.cards.length,
          updated_at: new Date().toISOString(),
        });
        return result.success ? { ...l, cards: [...l.cards, result.data] } : l;
      }
      if (op === "card.edit")
        return {
          ...l,
          cards: l.cards.map((c) => {
            if (c.id !== p.id) return c;
            const result = cardSchema.safeParse({
              ...c,
              ...p,
              list_id: c.list_id,
              updated_at: new Date().toISOString(),
            });
            return result.success ? result.data : c;
          }),
        };
      return l;
    }),
  };
}
