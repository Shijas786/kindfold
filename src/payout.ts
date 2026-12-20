import { createWalletClient, custom, type Hex, type Address } from "viem";
import { bscTestnet } from "viem/chains";
import { ZamaSDK, bscTestnet as fhe } from "@zama-fhe/sdk";
import { web } from "@zama-fhe/sdk/web";
import { createConfig } from "@zama-fhe/sdk/viem";
import {
  abi,
  address,
  network,
  notes,
  validateNetwork,
  verifyPayment,
  match,
  readPayment,
} from "./testnet";
import type { Wallet } from "./wallet";
import type { Result } from "./anoma";
import type { Terms } from "./fund";

export type Pending = {
  hash: Hex;
  result: Result;
  operator: Address;
  terms: Terms;
};

export async function pay(
  wallet: Wallet,
  result: Result,
  terms: Terms,
  pending: Pending | undefined,
  submitted: (p?: Pending) => void,
  stage: (text: string) => void,
) {
  const { account, provider } = wallet;
  const walletClient = createWalletClient({
    chain: bscTestnet,
    account,
    transport: custom(provider, { retryCount: 0 }),
  });
  const sdk = new ZamaSDK(
    createConfig({
      publicClient: network,
      walletClient,
      chains: [fhe],
      relayers: { 97: web() },
    }),
  );
  try {
    if (!pending) {
      stage("Encrypting the bill…");
      await validateNetwork();
      const input = await sdk.encrypt({
        contractAddress: address,
        userAddress: account,
        values: [terms.bill, terms.first].map((n) => ({
          type: "euint64" as const,
          value: BigInt(n),
        })),
      });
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
      if (gas > 11000000n || (await walletClient.getChainId()) !== 97)
        throw Error("Network or gas mismatch");
      stage("Confirm in your wallet…");
      const hash = await walletClient.writeContract({
        ...call,
        gas: (gas * 12n) / 10n,
      });
      pending = { hash, result, operator: account, terms };
      submitted(pending);
    }
    const { operator } = pending;
    stage("Waiting for BSC…");
    const receipt = await network.waitForTransactionReceipt({
      hash: pending.hash,
      timeout: 90000,
    });
    const hash = receipt.transactionHash;
    if (
      receipt.status === "reverted" ||
      receipt.to?.toLowerCase() !== address
    ) {
      submitted();
      throw Error("Payout cancelled or reverted");
    }
    const event = readPayment(receipt);
    match(event, result, operator);
    if (hash !== pending.hash) submitted({ ...pending, hash });
    stage("Verifying encrypted payouts…");
    const { decryptionProof: proof } = await sdk.decryption.decryptPublicValues(
      [event.check],
    );
    const verified = await verifyPayment(hash, proof);
    match(verified, result, operator);
    return { hash, proof };
  } finally {
    await sdk.dispose();
  }
}
