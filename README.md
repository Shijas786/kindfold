# Kindfold

When a clinic lowers its bill, Kindfold prepares a payment to the clinic and proportional refunds to two supporters. No patient name, diagnosis or donor directory is required.

[Open the fund desk](https://shijas786.github.io/kindfold/) · [AnomaPay](https://docs.anoma.net/anoma-pay-introduction) · [BNB Smart Chain adapter](https://bscscan.com/address/0x96f77c57a9fd3c3bd9fa249ded3d81335bfd053b)

## Mainnet proof · AnomaPay Personal

For this run, the organizer sent **three separate shielded transfers directly in AnomaPay Personal**, outside Kindfold. The labels below come from the organizer’s records.

| Payment | BscScan |
| --- | --- |
| Clinic payment | [0xc8f31430…ddf45](https://bscscan.com/tx/0xc8f314300ca2a2bbf39a133e37bcc1056ed515c5ce95d7a965c6d07ccd4ddf45) |
| Supporter A refund | [0x493dcd50…7166b](https://bscscan.com/tx/0x493dcd50abffa96fcf9637301766905d7e27ae5094672721581fd4a54a57166b) |
| Supporter B refund | [0x338edd57…d925c](https://bscscan.com/tx/0x338edd57a31a47c1582fcc9a68248e41cd1bb5e1ab82a76b189a0e2adb5d925c) |

Choose **Verify all 3 on BSC** on the [live site](https://shijas786.github.io/kindfold/) or run `npm run verify`. The verifier checks successful Anoma adapter events, canonical blocks and finality without a wallet. The public receipts cannot establish the private amounts, recipients, or that the transfers belong to one fund. The examples below are separate from this run.

## Create a fund

1. Give the fund a non-identifying label and record two contributions already collected (up to 1,000,000 USDT combined). This creates a local plan, not an escrow or a public fundraising page. Reloading clears it.
2. Enter the final bill. With contributions of 60 and 40 and a bill of 70, the clinic receives 70 and the refunds are 18 and 12. Integer cents and proportional rounding keep the total exact. Check the previous bill under **Revision history** to see an outdated revision rejected.
3. Prepare the payment without a wallet, or sign a summary with a browser extension, Binance Web3 Wallet or a phone via Reown AppKit. The EIP-712 message on BNB Smart Chain (56) covers the draft split, not real recipients, a payment or a token approval. Only scan a pairing code you initiated.
4. Close the payment panel to view individual draft statements. The AnomaPay SDK builds an action from two synthetic inputs, verifies input authorizations against the root and checks each output. Signed QR links disclose one amount per link and a common action root, not the fund name.

Drafts use public fixture keys. They are not broadcast and are not payment receipts. Never send money to fixture addresses. Use fictional data only. Wallet signing reveals the draft amounts to the wallet.

## Pay with AnomaPay — real USDT

**A fund you create uses its full total in USDT plus fees.** Only **Try a sample fund** scales its $100 example to 1 USDT. Both paths prepare real payment requests. Stop before approving in AnomaPay unless you intend to spend.

1. Record starting balances for distinct AnomaPay addresses you control. Kindfold checks address format and rejects duplicates and fixture addresses, not proof of ownership.
2. Review all positive outputs. Each **Pay** button opens a separate [AnomaPay Personal payment request](https://anoma.net/blog/anomapay-v1-is-live) for BSC USDT. Check the full address, token, net amount and fees in AnomaPay before approving. Stop if the request doesn't load as expected. Alternatively, enter the split manually in [AnomaPay Business](https://anomapay.app/business/enter) for a single payroll cycle. Never use both paths.
3. Only AnomaPay signs and submits. Kindfold marks requests in this tab, not successful payments. Check AnomaPay history before retrying a blocked window or cancelled request. Never retry an uncertain payment. Reloading clears these reminders.
4. Paste each transaction hash into **Verify on BSC**. The verifier checks adapter events, the canonical block and finality. An actual output commitment can be checked for inclusion. The transaction alone does not prove recipients, amounts or a link to the draft. Check net balance changes independently; entered deltas are self-reported.

**Privacy boundary:** A Personal request URL contains a Base58-encoded PayAddress plus `bsc:usdt|decimalAmount`. This is encoding, not encryption. The URL goes to AnomaPay when opened and may persist in browser history or logs. Keep it private. No fund label, other recipients or wallet credentials are included. This uses the Personal web client's request format, not a versioned transfer API. Kindfold cannot access an existing AnomaPay account's passkey or confirm an external approval.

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
