# Kindfold

Two supporters give $60 and $40 for a $100 clinic estimate. The corrected bill is $70. Kindfold prepares one private split: $70 for the clinic, $18 back to the first supporter and $12 to the second. No diagnosis or donor directory is required.

[Open the fund desk](https://shijas786.github.io/kindfold/) · [AnomaPay](https://docs.anoma.net/anoma-pay-introduction) · [BNB Smart Chain adapter](https://bscscan.com/address/0x96f77c57a9fd3c3bd9fa249ded3d81335bfd053b)

## Review the split

1. Edit the bill or contributions. Integer cents and proportional rounding keep the total exact. Try the previous bill to see a superseded revision rejected.
2. Prepare the split without a wallet, or sign a summary with a browser extension, Binance Web3 Wallet or a phone via Reown AppKit. The EIP-712 message on BNB Smart Chain (56) covers the draft, not a payment or token approval. Only scan a pairing code you initiated.
3. Close the live batch panel to view individual draft statements. The AnomaPay SDK builds an action from two synthetic inputs, verifies input authorizations against the root and checks each output. The public view shows commitments. The signed QR links each disclose one amount to anyone holding the link.

Drafts use public fixture keys. They are not broadcast and are not payment receipts. Never send money to fixture addresses. Use fictional data only. Wallet signing reveals the draft amounts to the wallet.

## Optional live batch — real USDT

Kindfold prepares a **separate 1 USDT batch plus fees** for [AnomaPay Business](https://anomapay.app/business/enter). Only proceed if authorized to spend real money.

1. Record starting balances for distinct AnomaPay addresses you control. Kindfold checks address format and rejects duplicates and fixture addresses, not proof of ownership.
2. Review the scaled amounts (0.70, 0.18 and 0.12 USDT by default). Manually enter the recipients and amounts in a new payroll cycle. Verify each address and net amount in Business. Stop if access, minimums, fees or batching prevent one exact shielded BNB Smart Chain batch.
3. Only Business handles funding and final approval. Never retry an uncertain payment. Kindfold cannot prevent duplicate submissions in another app.
4. Paste the transaction hash into **Verify on BSC**. The verifier checks the adapter events, canonical block and finality. An actual output commitment can be checked for inclusion. The transaction alone does not prove recipients, amounts or a link to the draft. Check net balance changes independently; entered deltas are self-reported.

The built-in public example is unrelated to Kindfold. It needs no account or funds. See [AnomaPay's privacy model](https://docs.anoma.net/anoma-pay-privacy-guarantees) for disclosure boundaries.

## Run

Use Node.js 22 or later. For phone pairing, set VITE_REOWN_PROJECT_ID to your public [Reown project ID](https://dashboard.reown.com/) before starting Vite or building. Pages reads it from the repository Actions variable. Without it, the desk, verifier and browser extensions still work. Never put private keys in Vite variables.

```sh
npm ci
npm test
npm run verify
npm run dev
```

Pass a public transaction hash with `npm run verify -- 0x…` to replace the example. `npm run build` type-checks and writes the static site to `dist/`.
