// Pure-logic tests for the memory core -- the parts that must be correct before
// any of Rodney's data touches them. Runs under plain node, no DB, no network.
//   node api/_memory.test.mjs
import assert from "node:assert";
import { renderMemoryBlock, extractAndSaveMemories } from "./_memory.js";

// A tiny fake DB that records upserts instead of hitting Supabase.
function fakeDb() {
  const calls = [];
  return {
    calls,
    from() {
      return {
        upsert(rows, opts) {
          calls.push({ rows, opts });
          return Promise.resolve({ data: rows, error: null });
        },
      };
    },
  };
}

// renderMemoryBlock: empty vs populated
assert.match(renderMemoryBlock([]), /nothing stored yet/i);
assert.equal(
  renderMemoryBlock([{ type: "user", name: "likes-tea", content: "prefers tea over coffee" }]),
  "- (user) likes-tea: prefers tea over coffee"
);

// extractAndSaveMemories: parses a block, strips it from user-facing text, upserts it.
{
  const db = fakeDb();
  const raw =
    'Got it, I\'ll remember that.\n<remember>{"name":"project-aurora","type":"project","content":"Aurora uses Postgres"}</remember>';
  const { clean, savedCount } = await extractAndSaveMemories(db, "u1", raw);
  assert.equal(clean, "Got it, I'll remember that.", "block stripped from reply");
  assert.equal(savedCount, 1);
  assert.equal(db.calls.length, 1);
  const row = db.calls[0].rows[0];
  assert.equal(row.user_id, "u1");
  assert.equal(row.name, "project-aurora");
  assert.equal(row.type, "project");
  assert.equal(db.calls[0].opts.onConflict, "user_id,name", "upsert keyed on user+name");
}

// Multiple blocks in one reply all persist.
{
  const db = fakeDb();
  const raw =
    'ok<remember>{"name":"a","content":"one"}</remember><remember>{"name":"b","content":"two"}</remember>';
  const { clean, savedCount } = await extractAndSaveMemories(db, "u1", raw);
  assert.equal(clean, "ok");
  assert.equal(savedCount, 2);
  assert.equal(db.calls[0].rows.length, 2);
}

// Invalid type falls back to 'note'; malformed JSON is skipped, not thrown.
{
  const db = fakeDb();
  const raw =
    '<remember>{"name":"x","type":"bogus","content":"y"}</remember><remember>{not json}</remember>';
  const { savedCount } = await extractAndSaveMemories(db, "u1", raw);
  assert.equal(savedCount, 1, "malformed block skipped");
  assert.equal(db.calls[0].rows[0].type, "note", "invalid type coerced to note");
}

// A reply with no block saves nothing and passes through unchanged.
{
  const db = fakeDb();
  const { clean, savedCount } = await extractAndSaveMemories(db, "u1", "just a normal reply");
  assert.equal(clean, "just a normal reply");
  assert.equal(savedCount, 0);
  assert.equal(db.calls.length, 0);
}

console.log("OK: memory core self-tests passed");
