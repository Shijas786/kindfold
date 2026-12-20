import assert from "node:assert/strict";
import example from "../src/example.json";
import { match, verifyPayment, type Evidence } from "../src/testnet";
import type { Result } from "../src/anoma";

const { hash, proof, result } = example as Evidence & { result: Result };
const event = await verifyPayment(hash, proof);
match(event, result, event.operator);
assert.equal(new Set(event.boxes).size, 3);
console.log(
  "Finalized on BSC Testnet. Commitments and encrypted payment check verified.",
  hash,
);
