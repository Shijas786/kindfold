import { abi, bytecode, runtimeHash } from "./compile.mjs";
import { createWalletClient, http, publicActions, keccak256 } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";
import assert from "node:assert/strict";

const account = privateKeyToAccount(process.env.TEST_DEPLOYER);
const client = createWalletClient({
  chain: bscTestnet,
  transport: http("https://bsc-testnet-rpc.publicnode.com"),
  account,
}).extend(publicActions);
assert.equal(await client.getChainId(), 97);
const gas = await client.estimateGas({ data: bytecode });
const gasPrice = 150000000n;
assert(gas < 5000000n);
console.log("estimated gas", gas);
if (process.argv.includes("--broadcast")) {
  const hash = await client.deployContract({
    abi,
    bytecode,
    gas: (gas * 11n) / 10n,
    gasPrice,
  });
  console.log("deployment", hash);
  const { status, contractAddress } = await client.waitForTransactionReceipt({
    hash,
  });
  assert.equal(status, "success");
  console.log("address", contractAddress);
  assert.equal(
    keccak256(await client.getCode({ address: contractAddress })),
    runtimeHash,
  );
}
