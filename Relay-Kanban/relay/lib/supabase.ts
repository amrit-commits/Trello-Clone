import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { boardSchema, displayListTitle, type BoardRef } from "./board";

export function client(token?: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key)
    throw new Error(
      "Set the Supabase URL and publishable key, then restart the app.",
    );
  return createClient(
    url,
    key,
    token
      ? {
          global: { headers: { Authorization: `Bearer ${token}` } },
          auth: {
            persistSession: false,
            autoRefreshToken: false,
            detectSessionInUrl: false,
          },
        }
      : {},
  );
}
let browser: SupabaseClient | undefined;
export function db() {
  return (browser ??= client());
}
let boot: Promise<void> | undefined;
export function initialize() {
  if (!boot)
    boot = (async () => {
      const { data, error } = await db().auth.getSession();
      if (error) throw error;
      if (!data.session) {
        const login = await db().auth.signInAnonymously();
        if (login.error) throw login.error;
      }
      const seed = await db().rpc("workspace_start");
      if (seed.error) throw seed.error;
    })().catch((error) => {
      boot = undefined;
      throw error;
    });
  return boot;
}
export async function boardIndex(): Promise<BoardRef[]> {
  const { data, error } = await db()
    .from("boards")
    .select("id,title,revision")
    .order("created_at")
    .order("id");
  if (error) throw error;
  return data;
}
export async function loadBoard(id: string, connection = db()) {
  const { data, error } = await connection
    .from("boards")
    .select(
      "id,title,revision,lists(id,title,position,cards(id,list_id,title,description,priority,due_date,position,updated_at))",
    )
    .eq("id", id)
    .single();
  if (error) throw error;
  const board = boardSchema.parse(data);
  board.lists.sort((a, b) => a.position - b.position);
  board.lists.forEach((list) => {
    list.title = displayListTitle(list.title);
    list.cards.sort((a, b) => a.position - b.position);
  });
  return board;
}
