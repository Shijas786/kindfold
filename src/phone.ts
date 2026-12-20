import { createAppKit } from "@reown/appkit";
import { bscTestnet } from "@reown/appkit/networks";
import { isAddress, type EIP1193Provider } from "viem";
import type { Wallet } from "./wallet";

const network = "eip155:97";
const kit = createAppKit({
  projectId: import.meta.env.VITE_REOWN_PROJECT_ID,
  networks: [bscTestnet],
  metadata: {
    name: "Kindfold",
    description: "Encrypted mock payouts on BSC Testnet. Test gas only.",
    url: location.origin + location.pathname,
    icons: [new URL("../heart.svg", import.meta.url).href],
  },
  manualWCControl: true,
  enableInjected: false,
  enableEIP6963: false,
  enableCoinbase: false,
  features: {
    headless: true,
    analytics: false,
    email: false,
    socials: false,
    swaps: false,
    onramp: false,
    history: false,
  },
});

type Show = (uri: string) => void;
type Attempt = { show?: Show; uri?: string; result: Promise<Wallet> };
let pending: Attempt | undefined;

async function connectPhone(display: Show): Promise<Wallet> {
  await kit.ready();
  const provider = await kit.getUniversalProvider();
  if (!provider) throw Error("WalletConnect unavailable");
  provider.on("display_uri", display);
  try {
    const session =
      provider.session ??
      (await provider.connect({
        namespaces: {
          eip155: {
            chains: [network],
            methods: ["eth_signTypedData_v4", "eth_sendTransaction"],
            events: ["accountsChanged", "chainChanged"],
          },
        },
      }));
    const account = Object.entries(session?.namespaces ?? {})
      .filter(
        ([key, ns]) =>
          (key === "eip155" || key === network) &&
          ns.methods.includes("eth_signTypedData_v4") &&
          ns.methods.includes("eth_sendTransaction"),
      )
      .flatMap(([, ns]) => ns.accounts)
      .find((id) => id.startsWith(network + ":"))
      ?.split(":")[2];
    if (!account || !isAddress(account)) {
      if (session) await provider.disconnect();
      throw Error("BSC Testnet unavailable");
    }
    return {
      account,
      name: session?.peer.metadata.name || "WalletConnect",
      provider: provider as unknown as EIP1193Provider,
      disconnect: async () => {
        if (provider.session?.topic === session?.topic)
          await provider.disconnect();
      },
    };
  } finally {
    provider.removeListener("display_uri", display);
  }
}

// Reopening the picker reuses the outstanding proposal, not a second session.
export function pair(show: Show, signal: AbortSignal) {
  if (!pending) {
    const attempt: Attempt = {
      result: connectPhone((uri) => {
        attempt.uri = uri;
        attempt.show?.(uri);
      })
        .then(async (wallet) => {
          if (!attempt.show) await wallet.disconnect?.();
          return wallet;
        })
        .finally(() => {
          pending = undefined;
        }),
    };
    pending = attempt;
  }
  const active = pending;
  active.show = show;
  if (active.uri) show(active.uri);
  signal.addEventListener(
    "abort",
    () => {
      if (active.show === show) active.show = undefined;
    },
    { once: true },
  );
  return active.result;
}
