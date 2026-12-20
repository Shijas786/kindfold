# Kindfold

Supporters raise $60 and $40. The clinic corrects its bill to $70. In one BSC testnet transaction, Kindfold transfers 70, 18 and 12 encrypted mock dollars into three new test accounts. The only wallet cost is test BNB for gas.

[Open Kindfold](https://shijas786.github.io/kindfold/) · [Recorded payout](https://testnet.bscscan.com/tx/0x38b2167d201c684f5bf5cf029974d251e877c00d15d745ad6fc8d5fa104d5784) · [Contract deployment](https://testnet.bscscan.com/tx/0x77e77d1a4d36fdb4b5f30cbc9c7720ee8c743e5c5afe1e58683b7914199adc77)

**No wallet:** select **Verify the $70 testnet example**. The browser checks the deployed bytecode, receipt, canonical finalized block, event commitments and Zama KMS signatures. Open a recipient receipt or compare Public view against BscScan.

**New payment:** connect an extension, Binance Web3 Wallet or a phone through Reown AppKit. Choose BSC Testnet (97), review the bill, sign the EIP-712 message, then confirm the contract call. No token allowance from the wallet. If the transaction is pending, recheck its hash, don't submit another one. Some Binance versions do not support testnet. Only scan your own pairing code.

## What works

- Edit the final bill or contributions. Integer cents use largest-remainder rounding, so every cent is assigned.
- The desk checks the clinic fixture signature, rejects stale revisions and detects changes to recipients or the approved digest. The contract rejects a repeated action root from the same operator, not new actions with identical amounts.
- The AnomaPay SDK creates one authorized action with two synthetic inputs and a resource per positive payment. The browser verifies input authorizations and matches each signed receipt to its output. The testnet event records the action root and output commitments (zero for absent refunds).
- [Kindfold.sol](contracts/Kindfold.sol) uses Zama FHE to recompute the split from the encrypted bill and contribution. It mints and wraps 100 test USDC, transfers to three fresh operator-controlled mailboxes, and compares each actual transfer with its expected amount. Zero amounts still have a mailbox. A successful transaction alone is not enough: the signed public boolean must also be true.
- **Mainnet verifier** separately checks native AnomaPay adapter transactions. AnomaPay Business is an optional mainnet handoff involving real funds, not needed for testnet.

## Trust boundary

This is **not native shielded Anoma settlement**. The [published adapter deployments](https://github.com/anoma/pa-evm/blob/main/crates/bindings/deployments.json) do not list chain 97. The SDK builds a local USDT intent; the contract treats Anoma references as opaque, not as ARM proofs. Never fund public fixture addresses. The KMS proof checks the encrypted calculation and transfers, not the correspondence between the encrypted inputs and a clinic invoice or receipt. The recorded amounts were checked separately by operator decryption.

Test account addresses, operator, fixed deposit size, timing and commitments are public. The operator plays every role. A receipt link reveals the amount to anyone holding it and uses public test keys. Use fictional data only.

## Run

Node.js 22 or later is required.

For phone pairing, set `VITE_REOWN_PROJECT_ID` to your public [Reown project ID](https://dashboard.reown.com/) before starting Vite or building. Pages reads it from the repository Actions variable. Without it, the verifier and browser extensions still work. No private key belongs in a Vite variable.

```sh
npm ci
npm test
npm run verify
npm run dev
```

`npm run build` type-checks and writes the static site to `dist/`.

`node scripts/compile.mjs` prints the runtime hash using the pinned Solidity compiler. The deployment and payment scripts require a dedicated test-only `TEST_DEPLOYER` environment variable and estimate gas unless explicitly passed `--broadcast`. The latter writes a local payment record and checks all three decrypted outputs. Never put a key in frontend code.
