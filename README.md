# Kindfold

Private medical aid that returns the rest. Supporters raise $100 for a $100 estimate; the clinic later corrects it to $70. Kindfold pays the clinic and refunds $18 and $12 in one private AnomaPay action, without a donor list, diagnosis or public amounts.

## What works

- Edit the final bill or contributions. Integer cents use largest-remainder rounding, so every cent is assigned.
- Each clinic revision is signed. Old revisions, changed recipients, unapproved digests and repeat settlement are rejected.
- The AnomaPay SDK builds one authorized action from two inputs with an output for each payee. The app verifies every authorization signature against the action root.
- Each recipient gets a signed receipt with a QR link and output commitment. The public view lists only opaque commitments.
- Optional wallet approval signs an EIP-712 message on BSC testnet (97). It sends no transaction, uses no gas and grants no token approval. Choose a browser extension, Binance Web3 Wallet or a WalletConnect QR through Reown AppKit. Only scan your own pairing code. Some Binance versions do not support testnet: use another testnet wallet or the demo signer instead.
- Verify on BSC reads an AnomaPay adapter transaction, checks finality and matches a receipt commitment.

The fund desk is a local simulation. Its resources use public fixture keys, are never broadcast and must never receive funds. The live payout screen is an optional AnomaPay Business handoff with real USDT on BSC mainnet; use it only with explicit approval.

## Run

Node.js 22 or later is required.

For phone pairing, set `VITE_REOWN_PROJECT_ID` to your public [Reown project ID](https://dashboard.reown.com/) before starting Vite or building. Pages reads it from the repository Actions variable. Without it, the local signer and browser extensions still work. No private key belongs in a Vite variable.

```sh
npm install
npm test
npm run dev
```

`npm run build` type-checks and writes the static site to `dist/`.
