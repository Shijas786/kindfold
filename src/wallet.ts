import {
  createWalletClient,
  custom,
  verifyTypedData,
  type Address,
  type EIP1193Provider,
} from "viem";
import { bscTestnet } from "viem/chains";
import { digest, type Bill } from "./fund";
export type Provider = { name: string; provider: EIP1193Provider };
export type Wallet = Provider & { account: Address };
const found = new Map<EIP1193Provider, Provider>();
window.addEventListener("eip6963:announceProvider", (event) => {
  const { info, provider } = (event as CustomEvent).detail;
  if (typeof info?.name === "string" && typeof provider?.request === "function")
    found.set(provider, { provider, name: info.name });
});
export function discover() {
  window.dispatchEvent(new Event("eip6963:requestProvider"));
  const { ethereum } = window as Window & { ethereum?: EIP1193Provider };
  if (!found.size && ethereum)
    found.set(ethereum, { provider: ethereum, name: "Browser wallet" });
  return Array.from(found.values());
}
discover();
export async function connect(p: Provider): Promise<Wallet> {
  const [account] = await createWalletClient({
    transport: custom(p.provider),
  }).requestAddresses();
  if (!account) throw Error("No account selected.");
  return { ...p, account };
}
export async function signApproval({ provider, account }: Wallet, bill: Bill) {
  const client = createWalletClient({
    account,
    chain: bscTestnet,
    transport: custom(provider),
  });
  if ((await client.getChainId()) !== bscTestnet.id)
    await client.switchChain({ id: bscTestnet.id });
  const data = {
    domain: {
      name: "Kindfold demo • No funds moved",
      version: "1",
      chainId: bscTestnet.id,
    },
    types: {
      Preview: [
        { name: "reference", type: "string" },
        { name: "revision", type: "uint32" },
        { name: "clinicCents", type: "uint32" },
        { name: "refundACents", type: "uint32" },
        { name: "refundBCents", type: "uint32" },
        { name: "billHash", type: "bytes32" },
      ],
    },
    primaryType: "Preview",
    message: {
      reference: bill.caseId,
      revision: bill.revision,
      clinicCents: bill.outputs[0].cents,
      refundACents: bill.outputs[1].cents,
      refundBCents: bill.outputs[2].cents,
      billHash: digest(bill),
    },
  } as const;
  const signature = await client.signTypedData(data);
  if (!(await verifyTypedData({ ...data, signature, address: account })))
    throw Error("Invalid approval.");
  return data.message.billHash;
}
