import { type Board, stage } from "@/lib/board";
export default function BoardDetails({
  board,
  view,
}: {
  board: Board;
  view: "Activity" | "Insights";
}) {
  const tasks = board.lists
    .flatMap((l) => l.cards.map((c) => ({ ...c, list: l.title })))
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  const total = tasks.length;
  return (
    <section className="details">
      <h2>
        {view === "Activity" ? "Recently updated cards" : "Cards by list"}
      </h2>
      {view === "Activity"
        ? tasks.map((c) => (
            <div className="detail-row" key={c.id}>
              <div>
                <strong>{c.title}</strong>
                <small>{c.list}</small>
              </div>
              <time dateTime={c.updated_at}>
                {new Date(c.updated_at).toLocaleString()}
              </time>
            </div>
          ))
        : board.lists.map((l) => (
            <div className="detail-row" key={l.id}>
              <span>
                <i className={"dot " + stage(l.title)} />
                {l.title}
              </span>
              <progress
                aria-label={l.title}
                max={Math.max(total, 1)}
                value={l.cards.length}
              />
              <b>{l.cards.length}</b>
            </div>
          ))}
      {(view === "Activity" ? !total : !board.lists.length) && (
        <p>No {view === "Activity" ? "cards" : "lists"} yet.</p>
      )}
    </section>
  );
}
