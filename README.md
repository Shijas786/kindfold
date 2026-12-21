# Kindfold

When a clinic lowers its bill, Kindfold prepares a payment to the clinic and proportional refunds to two supporters. No patient name, diagnosis or donor directory is required.

[Open the fund desk](https://shijas786.github.io/kindfold/) · [AnomaPay](https://docs.anoma.net/anoma-pay-introduction) · [BNB Smart Chain adapter](https://bscscan.com/address/0x96f77c57a9fd3c3bd9fa249ded3d81335bfd053b)

## Mainnet proof · 0.01 USDT fund

The sender made **three separate shielded transfers in the AnomaPay Personal app** on BNB Smart Chain mainnet. Kindfold did not broadcast them. This was not an atomic Business batch: deposits failed in the Business beta, so the sender used Personal instead.

| Sender-reported role | USDT, excluding fees | BscScan |
| --- | ---: | --- |
| Clinic payment | 0.007 | [0xc8f31430…ddf45](https://bscscan.com/tx/0xc8f314300ca2a2bbf39a133e37bcc1056ed515c5ce95d7a965c6d07ccd4ddf45) |
| Supporter A refund | 0.0018 | [0x493dcd50…7166b](https://bscscan.com/tx/0x493dcd50abffa96fcf9637301766905d7e27ae5094672721581fd4a54a57166b) |
| Supporter B refund | 0.0012 | [0x338edd57…d925c](https://bscscan.com/tx/0x338edd57a31a47c1582fcc9a68248e41cd1bb5e1ab82a76b189a0e2adb5d925c) |

Choose **Verify all 3 on BSC** on the [live site](https://shijas786.github.io/kindfold/) or run `npm run verify`. The verifier checks successful Anoma adapter events, canonical blocks and finality without a wallet. The public receipts cannot establish the private amounts, recipients, or that the transfers belong to one fund. The split above comes from the sender, not the chain.

This run used the 70/18/12 proportions at a sub-cent scale. The fund form below works in whole cents and is separate from this historical run.

## Create a fund

1. Give the fund a non-identifying label and record two contributions already collected (up to 1,000,000 USDT combined). This creates a local plan, not an escrow or a public fundraising page. Reloading clears it.
2. Enter the final bill. With contributions of 60 and 40 and a bill of 70, the clinic receives 70 and the refunds are 18 and 12. Integer cents and proportional rounding keep the total exact. Check the previous bill under **Revision history** to see an outdated revision rejected.
3. Prepare the payment without a wallet, or sign a summary with a browser extension, Binance Web3 Wallet or a phone via Reown AppKit. The EIP-712 message on BNB Smart Chain (56) covers the draft split, not real recipients, a payment or a token approval. Only scan a pairing code you initiated.
4. Close the batch panel to view individual draft statements. The AnomaPay SDK builds an action from two synthetic inputs, verifies input authorizations against the root and checks each output. Signed QR links disclose one amount per link and a common action root, not the fund name.

Drafts use public fixture keys. They are not broadcast and are not payment receipts. Never send money to fixture addresses. Use fictional data only. Wallet signing reveals the draft amounts to the wallet.

## Optional live batch — real USDT

**A fund you create uses its full total in USDT plus fees.** Only the secondary **Explore a sample fund** path scales its $100 example to 1 USDT (0.70, 0.18 and 0.12 by default). Both paths lead to [AnomaPay Business](https://anomapay.app/business/enter). Only proceed if authorized to spend real money.

1. Record starting balances for distinct AnomaPay addresses you control. Kindfold checks address format and rejects duplicates and fixture addresses, not proof of ownership.
2. Review the total and all positive outputs. Manually enter the recipients and amounts in a new payroll cycle. Verify each address and net amount in Business. Stop if access, minimums, fees or batching prevent one exact shielded BNB Smart Chain batch.
3. Only Business handles funding and final approval. Never retry an uncertain payment. Kindfold cannot prevent duplicate submissions in another app.
4. Paste the transaction hash into **Verify on BSC**. The verifier checks the adapter events, canonical block and finality. An actual output commitment can be checked for inclusion. The transaction alone does not prove recipients, amounts or a link to the draft. Check net balance changes independently; entered deltas are self-reported.

See [AnomaPay's privacy model](https://docs.anoma.net/anoma-pay-privacy-guarantees) for disclosure boundaries.

## Run

Use Node.js 22 or later. For phone pairing, set VITE_REOWN_PROJECT_ID to your public [Reown project ID](https://dashboard.reown.com/) before starting Vite or building. Pages reads it from the repository Actions variable. Without it, the desk, verifier and browser extensions still work. Never put private keys in Vite variables.

```sh
npm ci
npm test
npm run verify
npm run dev
```

Pass a public transaction hash with `npm run verify -- 0x…` to check a single transfer instead. `npm run build` type-checks and writes the static site to `dist/`.
