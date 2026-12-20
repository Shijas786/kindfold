import { privateKeyToAccount } from "viem/accounts";
import { createWalletClient, http, type Hex } from "viem";
import { bscTestnet } from "viem/chains";
import { ZamaSDK, bscTestnet as fhe } from "@zama-fhe/sdk";
import { node } from "@zama-fhe/sdk/node";
import { createConfig } from "@zama-fhe/sdk/viem";
import {
  network,
  validateNetwork,
  notes,
  match,
  address,
  abi,
  readPayment,
  rpc,
  verifyPayment,
} from "../src/testnet";
import { readFile, writeFile } from "node:fs/promises";
import { openDesk } from "../src/anoma";
import { initial, digest } from "../src/fund";
import assert from "node:assert/strict";
const original = fetch;
globalThis.fetch = async (url, opts) =>
  url instanceof URL &&
  url.protocol === "file:" &&
  url.pathname.endsWith("index_bg.wasm")
    ? new Response(await readFile(url), {
        headers: { "Content-Type": "application/wasm" },
      })
    : original(url, opts);
const account = privateKeyToAccount(process.env.TEST_DEPLOYER as Hex);
const walletClient = createWalletClient({
  account,
  transport: http(rpc),
  chain: bscTestnet,
});
const sdk = new ZamaSDK(
  createConfig({
    publicClient: network,
    walletClient,
    chains: [fhe],
    relayers: { 97: node() },
  }),
);
async function run() {
  await validateNetwork();
  const desk = await openDesk();
  const signed = desk.issue(initial);
  const result = desk.settle(signed, initial, digest(signed.bill));
  const input = await sdk.encrypt({
    contractAddress: address,
    userAddress: account.address,
    values: [7000n, 6000n].map((value) => ({
      type: "euint64" as const,
      value,
    })),
  });
  console.log("Encrypted bill and first contribution");
  const call = {
    address,
    abi,
    functionName: "pay",
    args: [
      result.root,
      notes(result),
      input.encryptedValues[0],
      input.encryptedValues[1],
      input.inputProof,
    ],
  } as const;
  const gas = await network.estimateContractGas({ ...call, account });
  console.log("Estimated gas", gas);
  assert(gas < 11000000n);
  if (!process.argv.includes("--broadcast")) return;
  const hash = await walletClient.writeContract({
    ...call,
    gas: (gas * 12n) / 10n,
    gasPrice: 150000000n,
  });
  console.log("Payment", hash);
  await writeFile("payment.local.json", JSON.stringify({ hash, result }));
  const receipt = await network.waitForTransactionReceipt({ hash });
  const event = readPayment(receipt);
  match(event, result, account.address);
  console.log("Checking encrypted outputs", event.boxes);
  const { decryptionProof: proof } = await sdk.decryption.decryptPublicValues([
    event.check,
  ]);
  await verifyPayment(hash, proof);
  console.log("KMS verified");
  const values = await sdk.decryption.decryptValues(
    event.paid.map((encryptedValue) => ({
      contractAddress: address,
      encryptedValue,
    })),
  );
  assert.deepEqual(
    event.paid.map((handle) => BigInt(values[handle])),
    [70000000n, 18000000n, 12000000n],
  );
  console.log("All three amounts verified");
  await writeFile(
    "verified.local.json",
    JSON.stringify({ hash, proof, result }, null, 2) + "\n",
  );
}
run()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(
      e.name,
      e.shortMessage ?? e.message.slice(0, 250),
      e.cause?.reason,
      e.cause?.data?.slice?.(0, 100),
    );
    process.exit(1);
  });
