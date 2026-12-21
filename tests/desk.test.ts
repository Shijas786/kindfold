import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { openDesk } from "../src/anoma";
import bs58 from "bs58";
import {
  canEditAddress,
  canRequest,
  deltasMatch,
  enoughOutputs,
  payoutRequests,
} from "../src/requests";
import { checkFinality, mainnetRun, validHash } from "../src/chain";
import {
  initial,
  digest,
  Once,
  split,
  createFund,
  parseCents,
  paymentAmounts,
  matchesAmount,
  limit,
} from "../src/fund";
const { total } = initial;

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
test("Personal requests encode only one recipient and the exact BSC USDT output", () => {
  const payees = desk.fixtures.slice(0, 3);
  const blocked = desk.fixtures.slice(3);
  const fund = {
    ...createFund("Private", 1501, 1500).terms,
    bill: 1500,
    revision: 2,
  };
  for (const [terms, expected] of [
    [fund, ["15", "7.51", "7.50"]],
    [initial, ["0.70", "0.18", "0.12"]],
    [{ ...initial, bill: total - 1 }, ["0.9999", "0.0001"]],
  ] as const) {
    const requests = payoutRequests(terms, payees, blocked);
    assert.equal(requests.length, expected.length);
    for (const { url, index } of requests) {
      assert.ok(url);
      assert.match(
        url,
        /^https:\/\/anomapay\.app\/personal\/pay\/[1-9A-HJ-NP-Za-km-z]+$/,
      );
      const bytes = bs58.decode(url.split("/").at(-1)!);
      assert.equal(bs58.encode(bytes.slice(0, 135)), payees[index]);
      assert.equal(
        new TextDecoder().decode(bytes.slice(135)),
        "bsc:usdt|" + expected[index],
      );
    }
  }
});
test("invalid, duplicate and public test recipients cannot launch payments", () => {
  const [a, b, c, blocked] = desk.fixtures;
  for (const fixtures of [desk.fixtures, []]) {
    assert.ok(
      payoutRequests(initial, [a, b, c], fixtures).every((r) => !r.url),
    );
  }
  for (const payees of [
    [a, a, "0x1234"],
    [blocked, "", "bad"],
  ]) {
    assert.ok(payoutRequests(initial, payees, [blocked]).every((r) => !r.url));
  }
});
test("the documented mainnet run links three distinct receipts by role", async () => {
  const readme = await readFile(
    new URL("../README.md", import.meta.url),
    "utf8",
  );
  const hashes = mainnetRun.map((t) => t.hash);
  assert.equal(new Set(hashes).size, 3);
  for (const { hash, role } of mainnetRun) {
    assert.ok(validHash(hash));
    const line = readme
      .split("\n")
      .find((row) => row.includes("https://bscscan.com/tx/" + hash));
    assert.ok(line?.startsWith("| " + role + " "));
  }
});
test("the separate 1 USDT handoff preserves even a one-cent share", () => {
  assert.deepEqual(paymentAmounts(initial), ["0.70", "0.18", "0.12"]);
  assert.deepEqual(paymentAmounts({ ...initial, bill: 9999 }), [
    "0.9999",
    "0.0001",
    "0.00",
  ]);
  assert.equal(paymentAmounts({ ...initial, bill: total })[0], "1.00");
});
test("funds are unique and use the full contribution amounts, never sample scaling", () => {
  const fund = createFund("  Green Fund ", 6000, 4000);
  const other = createFund("Green Fund", 6000, 4000);
  assert.equal(fund.name, "Green Fund");
  assert.notEqual(fund.terms.caseId, other.terms.caseId);
  const terms = { ...fund.terms, bill: 7000, revision: 2 };
  assert.deepEqual(paymentAmounts(terms), ["70", "18", "12"]);
  const old = desk.issue(fund.terms);
  assert.throws(() => desk.check(old, terms, digest(old.bill)), /Superseded/);
  const updated = desk.issue(terms);
  assert.throws(
    () =>
      desk.check(
        updated,
        { ...terms, caseId: other.terms.caseId },
        digest(updated.bill),
      ),
    /recipients/,
  );
  const result = desk.settle(updated, terms, digest(updated.bill));
  assert.ok(
    result.receipts.every((r) => desk.verifyReceipt(r).caseId === terms.caseId),
  );
  assert.ok(!JSON.stringify(result).includes("Green Fund"));
  const custom = {
    ...createFund("Private", 1501, 1500).terms,
    bill: 1500,
    revision: 2,
  };
  assert.deepEqual(paymentAmounts(custom), ["15", "7.51", "7.50"]);
  assert.ok(matchesAmount("7.510000000000000000", "7.51"));
  assert.ok(!matchesAmount("7.510000000000000001", "7.51"));
  assert.ok(matchesAmount(".70", "0.70"));
  assert.ok(matchesAmount("7,51", "7.51"));
  assert.ok(!matchesAmount("1,000", "1"));
  assert.ok(!matchesAmount("15,500", "15.50"));
  assert.ok(matchesAmount("0.0001", "0.0001"));
  assert.ok(!matchesAmount("7,5.1", "7.51"));
  assert.ok(!matchesAmount("7e1", "70"));
});
test("invalid funding amounts cannot be rounded into a payment", () => {
  for (const value of [
    "",
    "0",
    "0.0001",
    "1.999",
    "-1",
    "USD",
    "1e2",
    "1000000.01",
  ])
    assert.equal(parseCents(value), undefined);
  assert.equal(parseCents(".01"), 1);
  assert.equal(parseCents("15,01"), 1501);
  assert.equal(parseCents(",5"), 50);
  assert.equal(parseCents("1,000"), undefined);
  assert.equal(parseCents("1.2,3"), undefined);
  assert.equal(parseCents("123.45"), 12345);
  assert.equal(parseCents("1000000"), limit);
  for (const pair of [
    [1, 0],
    [0, 1],
    [1.5, 2],
    [limit, 1],
    [1, -1],
  ])
    assert.throws(() => createFund("abc", pair[0], pair[1]));
  assert.throws(() => createFund(" ", 1, 2));
  assert.deepEqual(
    split({ ...initial, total: limit, bill: 1, first: limit - 1 }),
    [1, limit - 2, 1],
  );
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
      const [clinic, a, b] = split({ ...initial, bill, first });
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
test("Personal requests leave unrequested supporter addresses editable", () => {
  for (const role of ["Supporter A", "Supporter B"] as const) {
    assert.ok(canEditAddress(["Clinic"], role));
    assert.ok(canRequest(["Clinic"], role));
  }
  assert.ok(!canEditAddress(["Clinic"], "Clinic"));
  assert.ok(!canEditAddress(["Clinic", "Supporter A"], "Supporter A"));
  // After clearing a cancelled request, the supporter can be edited and retried.
  assert.ok(canEditAddress(["Clinic"], "Supporter A"));
  assert.ok(canRequest(["Clinic"], "Supporter A"));
  assert.ok(!canRequest(["Clinic", "Supporter A"], "Supporter A"));
  for (const role of ["Clinic", "Supporter A", "Supporter B"] as const) {
    assert.ok(!canEditAddress(["Business"], role));
    assert.ok(!canRequest(["Business"], role));
  }
  assert.ok(!canRequest(["Clinic"], "Business"));
  assert.ok(!canRequest(["Business"], "Business"));
  assert.ok(canRequest([], "Business"));
});
test("a Personal transfer reconciles one recipient; Business needs every output", () => {
  const cents = split(initial);
  const payments = paymentAmounts(initial);
  assert.ok(!enoughOutputs(true, [2], cents));
  assert.ok(enoughOutputs(true, [3], cents));
  assert.ok(enoughOutputs(false, [2], cents));
  assert.ok(!enoughOutputs(false, [0], cents));
  const deltas = ["", "0.18", ""];
  assert.ok(deltasMatch(false, deltas, payments, cents, 1));
  assert.ok(!deltasMatch(false, deltas, payments, cents, 0));
  assert.ok(!deltasMatch(false, ["", "0.12", ""], payments, cents, 1));
  assert.ok(!deltasMatch(true, deltas, payments, cents, 1));
  assert.ok(deltasMatch(true, ["0.70", "0.18", "0.12"], payments, cents, 0));
  const noChange = { ...initial, bill: total };
  assert.ok(
    !deltasMatch(
      false,
      ["1", "", ""],
      paymentAmounts(noChange),
      split(noChange),
      1,
    ),
  );
});
