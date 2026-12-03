import { z } from "zod";

export const priority = z.enum(["Low", "Medium", "High"]);
export const cardSchema = z.object({
  id: z.uuid(),
  list_id: z.uuid(),
  position: z.number().int().nonnegative(),
  title: z.string().trim().min(1).max(160),
  description: z.string().max(4000),
  priority,
  due_date: z.iso.date().nullable(),
  updated_at: z.iso.datetime({ offset: true }),
});
export const boardSchema = z.object({
  id: z.uuid(),
  title: z.string().min(1).max(120),
  revision: z.number().int().nonnegative(),
  lists: z.array(
    z.object({
      id: z.uuid(),
      title: z.string().min(1).max(120),
      position: z.number().int().nonnegative(),
      cards: z.array(cardSchema),
    }),
  ),
});
export type Board = z.infer<typeof boardSchema>;
export type Lane = Board["lists"][number];
export type Card = z.infer<typeof cardSchema>;
export type BoardRef = Pick<Board, "id" | "title" | "revision">;
export function stage(title: string) {
  const name = title.trim().toLowerCase();
  if (["done", "complete", "completed", "shipped"].includes(name))
    return "done";
  if (["in progress", "doing", "active", "in review"].includes(name))
    return "active";
  return "todo";
}
export function moveCard(
  board: Board,
  id: string,
  listId: string,
  index: number,
): Board {
  const card = board.lists
    .flatMap((list) => list.cards)
    .find((item) => item.id === id);
  if (!card) return board;
  return {
    ...board,
    lists: board.lists.map((list) => {
      const cards = list.cards.filter((item) => item.id !== id);
      if (list.id === listId)
        cards.splice(index, 0, { ...card, list_id: listId });
      return {
        ...list,
        cards: cards.map((item, position) => ({ ...item, position })),
      };
    }),
  };
}

export const displayListTitle = (title: string) =>
  title.replace(/\bgen\s*ai\b/gi, "Gen AI");
