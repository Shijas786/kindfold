import {
  createPublicClient,
  http,
  keccak256,
  parseAbi,
  parseEventLogs,
  zeroHash,
  type Hex,
  type Address,
  type TransactionReceipt,
} from "viem";
import { bscTestnet } from "viem/chains";
import type { Result } from "./anoma";
import { checkFinality } from "./chain";

export const address = "0x0e75645b28f05e5b3d089fe8c102fdb8a9e60413";
export const runtimeHash =
  "0x7db9ddf5c6b2cc26f99de0d9b6333803d20ae492ba99cfdbecdccaca63dc4f5b";
export const abi = parseAbi([
  "function pay(bytes32 root, bytes32[3] notes, bytes32 bill, bytes32 first, bytes proof)",
  "event Paid(address indexed operator, bytes32 indexed root, bytes32[3] notes, address[3] boxes, bytes32[3] paid, bytes32 check)",
  "function verify(address operator,bytes32 root,bytes proof) view returns (bool)",
]);
export const rpc = "https://bsc-testnet-rpc.publicnode.com";
export const network = createPublicClient({
  chain: bscTestnet,
  transport: http(rpc),
  pollingInterval: 1200,
});
export const explorer = (hash: Hex) => "https://testnet.bscscan.com/tx/" + hash;
export async function validateNetwork() {
  if (
    (await network.getChainId()) !== 97 ||
    keccak256((await network.getCode({ address })) ?? "0x") !== runtimeHash
  )
    throw Error("Check the BSC testnet contract.");
}
export function notes(result: Result) {
  const at = (i: number) =>
    result.receipts.find((r) => r.line.index === i)?.line.commitment ??
    zeroHash;
  return [at(0), at(1), at(2)] as const;
}
export function readPayment(receipt: TransactionReceipt) {
  const logs = parseEventLogs({
    abi,
    logs: receipt.logs.filter((l) => l.address.toLowerCase() === address),
    eventName: "Paid",
  });
  if (
    receipt.status !== "success" ||
    receipt.to?.toLowerCase() !== address ||
    logs.length !== 1 ||
    logs[0].args.operator.toLowerCase() !== receipt.from.toLowerCase()
  )
    throw Error("Missing Kindfold payment");
  return logs[0].args;
}
export async function verifyPayment(hash: Hex, proof: Hex) {
  await validateNetwork();
  const receipt = await network.getTransactionReceipt({ hash });
  const event = readPayment(receipt);
  const [head, block, valid] = await Promise.all([
    network.getBlock({ blockTag: "finalized" }),
    network.getBlock({ blockNumber: receipt.blockNumber }),
    network.readContract({
      address,
      abi,
      functionName: "verify",
      args: [event.operator, event.root, proof],
    }),
  ]);
  if (!valid || !checkFinality(receipt, head.number, block.hash))
    throw Error("Not verified or not finalized");
  return event;
}
export type Evidence = { hash: Hex; proof: Hex };
export function match(
  event: ReturnType<typeof readPayment>,
  result: Result,
  operator: Address,
) {
  if (
    event.operator.toLowerCase() !== operator.toLowerCase() ||
    event.root !== result.root ||
    notes(result).some((n, i) => n !== event.notes[i])
  )
    throw Error("Wrong payout");
}
