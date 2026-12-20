import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { openDesk } from "../src/anoma";
import { checkFinality } from "../src/chain";
import { initial, digest, Once, scaled, split, total } from "../src/fund";

// The browser bindings fetch their own file: URL in Node.
const original = globalThis.fetch;
globalThis.fetch = async (url, opts) =>
  url instanceof URL &&
  url.protocol === "file:" &&
  url.pathname.endsWith("index_bg.wasm")
    ? new Response(await readFile(url), {
        headers: { "Content-Type": "application/wasm" },
      })
    : original(url, opts);
const desk = await openDesk();
const signed = desk.issue(initial);
const consent = digest(signed.bill);
test("the separate 1 USDT handoff preserves even a one-cent share", () => {
  assert.deepEqual(split(initial).map(scaled), ["0.70", "0.18", "0.12"]);
  assert.deepEqual(split({ ...initial, bill: 9999 }).map(scaled), [
    "0.9999",
    "0.0001",
    "0.00",
  ]);
  assert.equal(scaled(total), "1.00");
});
test("finality requires the canonical block at the receipt height", () => {
  const receipt = { blockNumber: 100n, blockHash: "0xaaa" } as const;
  assert.throws(() => checkFinality(receipt, 101n, "0xbbb"), /canonical/);
  assert.equal(checkFinality(receipt, 99n, "0xaaa"), false);
  assert.equal(checkFinality(receipt, 100n, "0xAAA"), true);
});
test("every cent goes to the clinic or back to a contributor", () => {
  for (let bill = 1; bill <= total; bill++)
    for (const first of [1, 5000, 6023, 9999]) {
      const [clinic, a, b] = split({ bill, first, revision: 2 });
      assert.equal(clinic + a + b, total);
      assert.ok(a >= 0 && a <= first && b >= 0 && b <= total - first);
      assert.ok(Math.abs(a - (first * (total - bill)) / total) <= 0.5);
    }
  for (const bill of [-1, 0, 1.1, NaN, total + 1])
    assert.throws(() => split({ ...initial, bill }));
});
test("superseded, tampered, unsigned and unapproved bills fail closed", () => {
  const old = desk.issue({ ...initial, bill: total, revision: 1 });
  assert.throws(
    () => desk.settle(old, initial, digest(old.bill)),
    /Superseded/,
  );
  assert.throws(
    () => desk.settle(signed, initial, digest(old.bill)),
    /Approval/,
  );
  assert.throws(() =>
    desk.settle({ ...signed, signature: old.signature }, initial, consent),
  );
  const swapped = structuredClone(signed);
  swapped.bill.outputs[1].address = swapped.bill.outputs[2].address;
  assert.throws(() => desk.settle(swapped, initial, consent), /recipients/);
});
test("two SDK resources resolve to one authorized action; retry returns same receipts", () => {
  const once = new Once<ReturnType<typeof desk.settle>>();
  const result = once.run(() => desk.settle(signed, initial, consent));
  assert.equal(result.inputs, 2);
  assert.ok(result.authorized);
  assert.equal(new Set(desk.fixtures).size, 4);
  assert.deepEqual(
    result.receipts.map((r) => desk.verifyReceipt(r).cents),
    [7000, 1800, 1200],
  );
  assert.equal(new Set(result.receipts.map((r) => r.line.commitment)).size, 3);
  assert.equal(
    once.run(() => {
      throw Error("replayed");
    }),
    result,
  );
  const edited = structuredClone(result.receipts[1]);
  edited.line.cents++;
  assert.throws(() => desk.verifyReceipt(edited));
});
test("no change generates no zero-value outputs", () => {
  const terms = { ...initial, bill: total };
  const draft = desk.issue(terms);
  assert.equal(
    desk.settle(draft, terms, digest(draft.bill)).receipts.length,
    1,
  );
});
