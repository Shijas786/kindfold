import {
  createWalletClient,
  custom,
  verifyTypedData,
  type Address,
  type EIP1193Provider,
} from "viem";
import { bscTestnet } from "viem/chains";
import { digest, type Bill } from "./fund";
export type Provider = {
  name: string;
  provider: EIP1193Provider;
  binance?: boolean;
};
export type Wallet = Provider & {
  account: Address;
  disconnect?: () => Promise<void>;
};
const found = new Map<EIP1193Provider, Provider>();
window.addEventListener("eip6963:announceProvider", (event) => {
  const { info, provider } = (event as CustomEvent).detail;
  if (typeof info?.name === "string" && typeof provider?.request === "function")
    found.set(provider, {
      provider,
      name: info.name,
      binance: info.rdns === "com.binance.wallet" || !!provider.isBinance,
    });
});
export function discover() {
  window.dispatchEvent(new Event("eip6963:requestProvider"));
  const { ethereum, binancew3w } = window as Window & {
    ethereum?: EIP1193Provider & { isBinance?: boolean };
    binancew3w?: { ethereum?: EIP1193Provider };
  };
  const binance =
    binancew3w?.ethereum ?? (ethereum?.isBinance ? ethereum : undefined);
  if (
    ethereum &&
    !found.has(ethereum) &&
    ![...found.values()].some((p) => !p.binance)
  )
    found.set(ethereum, { provider: ethereum, name: "Browser wallet" });
  if (typeof binance?.request === "function")
    found.set(binance, {
      provider: binance,
      name: "Binance Web3 Wallet",
      binance: true,
    });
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
  if ((await client.getChainId()) !== bscTestnet.id)
    throw Error("Switch to BSC Testnet to sign.");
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
