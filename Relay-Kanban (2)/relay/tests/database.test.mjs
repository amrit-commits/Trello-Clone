import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

test("workspace isolation, seed, editing, atomic order, quota and cascades", async () => {
  const pg = new PGlite();
  try {
    await pg.exec(`create role anon; create role authenticated; create schema auth;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as
      $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      grant usage on schema auth to authenticated;`);
    await pg.exec(
      await readFile(new URL("../supabase/setup.sql", import.meta.url), "utf8"),
    );
    const first = crypto.randomUUID(),
      second = crypto.randomUUID();
    await pg.query("insert into auth.users values ($1),($2)", [first, second]);
    await pg.exec("set role authenticated");
    const signIn = (id) =>
      pg.query("select set_config('request.jwt.claim.sub',$1,false)", [id]);
    const rows = async (sql, args = []) => (await pg.query(sql, args)).rows;
    await signIn(first);
    await pg.exec(
      "select public.workspace_start(); select public.workspace_start()",
    );
    const [board] = await rows("select * from boards");
    assert.equal((await rows("select * from boards")).length, 1);
    const [backlog, active, done] = await rows(
      "select * from lists order by position",
    );
    const cards = await rows("select * from cards order by position");
    assert.equal(cards.length, 7);
    const task = cards.find(
      (c) => c.list_id === backlog.id && c.position === 0,
    );
    let rev = 0;
    const write = (op, p, revision = rev) =>
      pg.query("select public.board_write($1,$2,$3,$4)", [
        op,
        board.id,
        revision,
        JSON.stringify(p),
      ]);
    async function change(op, p) {
      await write(op, p);
      rev++;
    }
    const ordered = async (lane) =>
      rows("select id,position from cards where list_id=$1 order by position", [
        lane,
      ]);
    await change("card.move", { id: task.id, list_id: active.id, position: 1 });
    assert.equal((await ordered(active.id))[1].id, task.id);
    assert.deepEqual(
      (await ordered(backlog.id)).map((c) => c.position),
      [0, 1],
    );
    await change("card.move", { id: task.id, list_id: active.id, position: 2 });
    assert.equal((await ordered(active.id))[2].id, task.id);
    await assert.rejects(
      write("card.move", { id: task.id, list_id: backlog.id, position: 0 }, 0),
      /Board changed/,
    );
    await assert.rejects(
      write("card.move", { id: task.id, list_id: active.id, position: 50 }),
      /Invalid position/,
    );
    assert.deepEqual(
      (await ordered(active.id)).map((c) => c.position),
      [0, 1, 2],
    );
    await change("list.create", { title: "Review" });
    const [lane] = await rows("select * from lists where title='Review'");
    await change("list.rename", { id: lane.id, title: "QA" });
    await change("card.create", {
      list_id: lane.id,
      title: "Regression pass",
      description: "Cover reorder",
      priority: "High",
      due_date: null,
    });
    const [created] = await ordered(lane.id);
    await change("card.edit", {
      id: created.id,
      title: "Verified",
      description: "Checked",
      priority: "Low",
      due_date: "2026-12-02",
    });
    assert.equal(
      (await rows("select title from cards where id=$1", [created.id]))[0]
        .title,
      "Verified",
    );
    await change("card.delete", { id: created.id });
    await change("list.delete", { id: done.id });
    assert.equal((await ordered(done.id)).length, 0);
    await change("board.rename", { title: "Launch" });
    assert.equal(
      (await rows("select public.reserve_summary($1) as ok", [board.id]))[0].ok,
      true,
    );
    assert.equal(
      (await rows("select public.reserve_summary($1) as ok", [board.id]))[0].ok,
      false,
    );
    await signIn(second);
    assert.equal((await rows("select * from cards")).length, 0);
    assert.equal((await rows("select * from lists")).length, 0);
    assert.equal((await rows("select * from boards")).length, 0);
    await assert.rejects(write("board.delete", {}));
    const [other] = await rows(
      "select public.board_write('board.create',null,null,$1) as id",
      [JSON.stringify({ title: "Second workspace" })],
    );
    await pg.query("select public.board_write('list.create',$1,0,$2)", [
      other.id,
      JSON.stringify({ title: "Private" }),
    ]);
    const [privateLane] = await rows("select id from lists");
    await signIn(first);
    await assert.rejects(
      write("card.move", { id: task.id, list_id: privateLane.id, position: 0 }),
      /Destination unavailable/,
    );
    await assert.rejects(
      pg.query("delete from boards where id=$1", [board.id]),
      /permission denied/,
    );
    await change("board.delete", {});
    assert.equal((await rows("select * from cards")).length, 0);
    assert.equal((await rows("select * from lists")).length, 0);
    await signIn(second);
    assert.equal((await rows("select * from boards"))[0].id, other.id);
  } finally {
    await pg.close();
  }
});
