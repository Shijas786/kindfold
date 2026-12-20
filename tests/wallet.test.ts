import test from "node:test";
import assert from "node:assert/strict";
import { initial, makeBill, roles } from "../src/fund";

const requests: string[] = [];
let chain = "0x38";
const binance = {
  async request({ method, params }: { method: string; params: unknown[] }) {
    requests.push(method);
    switch (method) {
      case "eth_requestAccounts":
        return ["0x0000000000000000000000000000000000000001"];
      case "eth_chainId":
        return chain;
      case "wallet_switchEthereumChain":
        assert.deepEqual(params, [{ chainId: "0x61" }]);
        return null;
      case "eth_signTypedData_v4":
        assert.equal(JSON.parse(String(params[1])).domain.chainId, 97);
        return "0x00";
      default:
        throw Error(method);
    }
  },
};
const browser = Object.assign(new EventTarget(), {
  binancew3w: { ethereum: binance },
});
Object.assign(globalThis, { window: browser });
const { discover, connect, signApproval } = await import("../src/wallet");
const extension = { request: async () => [] };
browser.addEventListener("eip6963:requestProvider", () => {
  for (const [provider, name, rdns] of [
    [extension, "Extension", "example.test"],
    [binance, "Binance Wallet", "com.binance.wallet"],
  ])
    browser.dispatchEvent(
      new CustomEvent("eip6963:announceProvider", {
        detail: { info: { name, rdns }, provider },
      }),
    );
});
test("Binance and extension discovery deduplicate announcements", () => {
  for (const found of [discover(), discover()]) {
    assert.deepEqual(
      found.map((p) => p.name).sort(),
      ["Binance Web3 Wallet", "Extension"],
    );
    assert.equal(found.filter((p) => p.binance).length, 1);
  }
});
test("an unsupported network cannot fall back to mainnet signing", async () => {
  const wallet = await connect(discover().find((p) => p.binance)!);
  const bill = makeBill(initial, [...roles]);
  await assert.rejects(signApproval(wallet, bill), /Testnet/);
  assert.deepEqual(requests, [
    "eth_requestAccounts",
    "eth_chainId",
    "wallet_switchEthereumChain",
    "eth_chainId",
  ]);
  chain = "0x61";
  requests.length = 0;
  await assert.rejects(signApproval(wallet, bill));
  assert.deepEqual(requests, [
    "eth_chainId",
    "eth_chainId",
    "eth_signTypedData_v4",
  ]);
});
