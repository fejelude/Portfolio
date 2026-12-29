// Run with node --test chess/engine/uci.test.mjs from tools-src.
import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { Chess } from "chess.js";
import { fileURLToPath } from "node:url";

const { outputFiles } = await build({
  entryPoints: [fileURLToPath(new URL("uci.ts", import.meta.url))],
  bundle: true, format: "esm", write: false,
});
const { Engine } = await import("data:text/javascript;base64," + Buffer.from(outputFiles[0].contents).toString("base64"));
const initial = new Chess().fen();
const settings = { depth: 22, time: 3000, multiPV: 2, hash: 16, preset: "balanced" };

async function setup(t) {
  const commands = [], results = [];
  const worker = { postMessage: command => commands.push(command), terminate() {} };
  const send = data => worker.onmessage({ data });
  const engine = new Engine(() => worker);
  t.after(() => engine.dispose());
  engine.onResult = result => results.push(result);
  const started = engine.analyze(initial, settings);
  send("uciok\nreadyok");
  await started;
  return { engine, commands, results, send };
}

test("only the final bestmove selects a line, even after a partial deeper iteration", async t => {
  const { send, results, commands, engine } = await setup(t);
  assert.ok(commands.includes("go depth 22 movetime 3000"));
  send("info depth 11 multipv 1 score cp 42 pv e2e4 e7e5");
  send("info depth 11 multipv 2 score cp 37 pv d2d4 d7d5");
  send("info depth 12 multipv 1 score cp 48 pv g1f3");
  assert.equal(results.length, 0);
  send("bestmove d2d4 ponder d7d5");
  assert.equal(results.length, 1);
  assert.equal(results[0].finished, true);
  assert.equal(results[0].lines[0].cp, 37);
  assert.deepEqual(results[0].lines.map(l => l.pv[0]), ["d2d4","e2e4"]);
  await engine.analyze(initial, settings);
  assert.equal(results[1].lines[0].pv[0], "d2d4");
  assert.equal(commands.filter(c => c.startsWith("go ")).length, 1);
});

test("stop drains the previous search and only the newest position runs", async t => {
  const { send, results, commands, engine } = await setup(t);
  const game = new Chess();
  game.move("e4");
  await engine.analyze(game.fen(), settings);
  game.move("e5");
  const id = await engine.analyze(game.fen(), settings);
  assert.equal(commands.at(-1), "stop");
  send("info depth 18 score cp 24 pv d2d4\nbestmove d2d4");
  assert.equal(results.length, 0);
  assert.equal(commands.at(-2), "position fen " + game.fen());
  assert.equal(commands.filter(c => c.includes("name Hash")).length, 1);
  send("bestmove g1f3");
  assert.equal(results[0].id, id);
  assert.equal(results[0].fen, game.fen());
  assert.equal(results[0].lines[0].pv[0], "g1f3");
});

test("a bestmove without an exact score never inherits a different evaluation", async t => {
  const { send, results } = await setup(t);
  send("info depth 20 score cp 81 pv e2e4");
  send("info depth 21 score cp 95 lowerbound pv d2d4");
  send("bestmove d2d4");
  assert.equal(results[0].lines[0].pv[0], "d2d4");
  assert.equal(results[0].lines[0].cp, undefined);
});

test("cancelled and retired workers cannot publish a move", async t => {
  const { engine, results, send } = await setup(t);
  engine.cancel();
  send("bestmove e2e4");
  await engine.analyze(initial, settings);
  engine.reset();
  send("bestmove d2d4");
  assert.equal(results.length, 0);
});

test("Ultra-Fast interrupts a longer search and commits only the new bestmove", async t => {
  const { engine, commands, results, send } = await setup(t);
  const ultra = { ...settings, preset: "ultra-fast" };
  const id = await engine.analyze(initial, ultra);
  assert.equal(commands.at(-1), "stop");
  send("bestmove e2e4");
  assert.equal(commands.at(-3), "setoption name MultiPV value 1");
  assert.equal(commands.at(-1), "go depth 10 movetime 100");
  send("info depth 6 score cp 20 pv g1f3");
  send("info depth 9 score cp 31 pv d2d4");
  assert.equal(results.length, 0);
  send("bestmove d2d4");
  assert.equal(results.length, 1);
  assert.equal(results[0].id, id);
  assert.equal(results[0].lines[0].pv[0], "d2d4");
  await engine.analyze(initial, settings);
  assert.equal(commands.at(-3), "setoption name MultiPV value 2");
  assert.equal(commands.at(-1), "go depth 22 movetime 3000");
  assert.equal(results.length, 1, "a quick result must not replace a deeper search");
});

test("Ultra-Fast caps practice depth without overriding beginner strength", async t => {
  const { engine, commands, send } = await setup(t);
  const practice = { ...settings, preset: "ultra-fast", configuration: "legit" };
  for (const [playingStrength, depth] of [["elite-gm", 10], ["beginner", 3]]) {
    await engine.analyze(initial, { ...practice, playingStrength });
    send("bestmove e2e4");
    assert.ok(commands.at(-1).startsWith("go depth " + depth + " nodes "));
    assert.ok(commands.at(-1).endsWith("movetime 100"));
  }
});
