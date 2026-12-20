import assert from "node:assert/strict";
import test from "node:test";
import {
  encodeAbiParameters,
  encodeEventTopics,
  parseAbiParameters,
  zeroAddress,
  zeroHash,
  type TransactionReceipt,
} from "viem";
import example from "../src/example.json";
import { address, abi, match, notes, readPayment } from "../src/testnet";
import type { Result } from "../src/anoma";

const result = example.result as Result;
const operator = "0x1234567890123456789012345678901234567890";
const log = {
  address,
  topics: encodeEventTopics({
    abi,
    eventName: "Paid",
    args: { operator, root: result.root },
  }),
  data: encodeAbiParameters(
    parseAbiParameters("bytes32[3],address[3],bytes32[3],bytes32"),
    [notes(result), [address, operator, zeroAddress], notes(result), zeroHash],
  ),
};
const receipt = {
  from: operator,
  to: address,
  status: "success",
  logs: [log],
} as unknown as TransactionReceipt;
test("payment event must be unique, successful, and from the pinned contract and operator", () => {
  const event = readPayment(receipt);
  match(event, result, operator);
  for (const change of [
    { status: "reverted" },
    { from: zeroAddress },
    { to: zeroAddress },
    { logs: [log, log] },
    { logs: [{ ...log, address: zeroAddress }] },
  ])
    assert.throws(() =>
      readPayment({ ...receipt, ...change } as TransactionReceipt),
    );
  assert.throws(() => match(event, { ...result, root: zeroHash }, operator));
  assert.throws(() => match(event, result, zeroAddress));
  assert.throws(() =>
    match(event, { ...result, receipts: result.receipts.slice(1) }, operator),
  );
});
test("a missing zero refund leaves the remaining commitment in its own slot", () => {
  const [clinic, , b] = result.receipts;
  assert.deepEqual(notes({ ...result, receipts: [clinic, b] }), [
    clinic.line.commitment,
    zeroHash,
    b.line.commitment,
  ]);
});
