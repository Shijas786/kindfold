import {
  createPublicClient,
  parseAbi,
  parseEventLogs,
  http,
  type Hex,
  type TransactionReceipt,
} from "viem";
import { bsc } from "viem/chains";

export const sample =
  "0x5f9aa8698ba389c5e6d0d073b620be52cad91ee3744c9a8b8735507a78458c80";
export const adapter = "0x96f77c57a9fd3c3bd9fa249ded3d81335bfd053b";
const events = parseAbi([
  "event TransactionExecuted(bytes32 indexed transactionId)",
  "event ActionExecuted(bytes32 actionTreeRoot, bytes32[] nullifiers, bytes32[] consumedLogicRefs, bytes32[] commitments, bytes32[] createdLogicRefs)",
]);
const client = createPublicClient({
  chain: bsc,
  transport: http("https://bsc-dataseed.bnbchain.org", {
    retryCount: 1,
    timeout: 8000,
  }),
});
export const validHash = (s: string): s is Hex => /^0x[0-9a-f]{64}$/i.test(s);
export function inspect(
  receipt: Pick<
    TransactionReceipt,
    "status" | "logs" | "blockNumber" | "transactionHash"
  >,
) {
  const logs = parseEventLogs({
    abi: events,
    logs: receipt.logs.filter((l) => l.address.toLowerCase() === adapter),
  });
  const actions = logs.flatMap((l) =>
    l.eventName === "ActionExecuted" ? [l.args] : [],
  );
  if (
    receipt.status !== "success" ||
    !actions.length ||
    !logs.some((l) => l.eventName === "TransactionExecuted")
  )
    throw Error("No successful Anoma execution from the BSC adapter.");
  return { hash: receipt.transactionHash, block: receipt.blockNumber, actions };
}
export function checkFinality(
  receipt: Pick<TransactionReceipt, "blockNumber" | "blockHash">,
  finalized: bigint,
  canonicalHash: Hex,
) {
  if (receipt.blockHash.toLowerCase() !== canonicalHash.toLowerCase())
    throw Error("Receipt block is no longer canonical. Check again later.");
  return receipt.blockNumber <= finalized;
}
export async function lookup(hash: string) {
  if (!validHash(hash))
    throw Error(
      "Paste a BSC transaction hash starting with 0x and 64 hex digits.",
    );
  const [chain, receipt, finalized] = await Promise.all([
    client.getChainId(),
    client.getTransactionReceipt({ hash }),
    client.getBlock({ blockTag: "finalized" }),
  ]).catch(() => {
    throw Error(
      "Could not read this receipt. Check the hash or try the BSC node again.",
    );
  });
  if (
    chain !== 56 ||
    receipt.transactionHash.toLowerCase() !== hash.toLowerCase()
  )
    throw Error("Wrong chain or transaction.");
  const evidence = inspect(receipt);
  const block = await client
    .getBlock({ blockNumber: receipt.blockNumber })
    .catch(() => {
      throw Error("Could not confirm the receipt block. Check again later.");
    });
  return {
    ...evidence,
    final: checkFinality(receipt, finalized.number, block.hash),
  };
}
export type Evidence = Awaited<ReturnType<typeof lookup>>;
