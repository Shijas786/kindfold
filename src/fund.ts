import { keccak256, stringToHex, type Hex } from "viem";

export const roles = ["Clinic", "Supporter A", "Supporter B"] as const;
export type Terms = {
  caseId: string;
  total: number;
  bill: number;
  first: number;
  revision: number;
};
export type Fund = { name: string; terms: Terms };
export const initial: Terms = {
  caseId: "KF-042",
  total: 10000,
  bill: 7000,
  first: 6000,
  revision: 2,
};
export const limit = 100_000_000;
export function parseCents(text: string) {
  text = text.replace(",", ".");
  if (!/^(?:\d{1,7}(?:\.\d{0,2})?|\.\d{1,2})$/.test(text)) return;
  const [whole, fraction = ""] = text.split(".");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (cents > 0 && cents <= limit) return cents;
}
export function createFund(label: string, first: number, second: number): Fund {
  const name = label.trim();
  if (!name || name.length > 42) throw Error("Enter a short fund name");
  const total = first + second;
  const terms = {
    caseId:
      "KF-" +
      crypto.randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase(),
    total,
    first,
    bill: total,
    revision: 1,
  };
  split(terms);
  return { name, terms };
}
export function split({ total, bill, first, revision }: Terms) {
  if (
    ![total, bill, first, revision].every(Number.isSafeInteger) ||
    total > limit ||
    bill < 1 ||
    bill > total ||
    first <= 0 ||
    first >= total ||
    revision < 1
  )
    throw Error("Invalid bill or contributions");
  const change = total - bill;
  // Largest remainder for two supporters. Exact ties go to A.
  const a = Number(
    (BigInt(change) * BigInt(first) + BigInt(Math.floor(total / 2))) /
      BigInt(total),
  );
  return [bill, a, change - a];
}

export function makeBill(terms: Terms, addresses: string[]) {
  const amounts = split(terms);
  if (
    addresses.length !== roles.length ||
    new Set(addresses).size !== roles.length ||
    addresses.some((a) => !a)
  )
    throw Error("Recipients must be distinct");
  return {
    caseId: terms.caseId,
    chain: 56,
    asset: "USDT",
    revision: terms.revision,
    contributions: [terms.first, terms.total - terms.first],
    outputs: roles.map((role, i) => ({
      role,
      address: addresses[i],
      cents: amounts[i],
    })),
    feePayer: "fund",
  };
}
export type Bill = ReturnType<typeof makeBill>;
export type SignedBill = { bill: Bill; signature: Hex };
export const digest = (bill: Bill) =>
  keccak256(stringToHex(JSON.stringify(bill)));
export function guard(signed: SignedBill, current: Bill, approved: Hex) {
  if (signed.bill.revision !== current.revision)
    throw Error(
      "Superseded bill. Only revision " + current.revision + " can be paid.",
    );
  if (digest(signed.bill) !== digest(current))
    throw Error("The recipients or split changed.");
  if (approved !== digest(current))
    throw Error("Approval does not cover this bill.");
}

export class Once<T> {
  private value?: T;
  run(create: () => T) {
    if (this.value === undefined) this.value = create();
    return this.value;
  }
}
export const amount = (cents: number) =>
  (cents / 100).toFixed(cents % 100 === 0 ? 0 : 2);
export const money = (cents: number) => "$" + amount(cents);
export function paymentAmounts(terms: Terms) {
  const sample = terms.caseId === initial.caseId;
  return split(terms).map((cents) =>
    sample
      ? (cents / initial.total).toFixed(4).replace(/(\.\d\d)0+$/, "$1")
      : amount(cents),
  );
}
export function matchesAmount(raw: string, expected: string) {
  // A comma followed by three digits could be a thousands separator.
  raw = raw.replace(/,(?=\d{1,2}$)/, ".");
  if (!/^(?:\d{1,8}(?:\.\d{0,18})?|\.\d{1,18})$/.test(raw)) return false;
  const normalize = (s: string) => {
    const [whole, fraction = ""] = s.split(".");
    return Number(whole) + "." + fraction.padEnd(18, "0");
  };
  return normalize(raw) === normalize(expected);
}
export const short = (id: string) => id.slice(0, 8) + "…" + id.slice(-6);
