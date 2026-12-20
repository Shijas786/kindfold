import { keccak256, stringToHex, type Hex } from "viem";

export const roles = ["Clinic", "Supporter A", "Supporter B"] as const;
export const total = 10000;
// The live handoff scales 10,000 example cents to exactly one USDT.
export const scaled = (cents: number) =>
  (cents / total).toFixed(4).replace(/(\.\d\d)0+$/, "$1");
export const caseId = "KF-042";
export type Terms = { bill: number; first: number; revision: number };
export const initial: Terms = { bill: 7000, first: 6000, revision: 2 };
export function split({ bill, first, revision }: Terms) {
  if (
    ![bill, first, revision].every(Number.isSafeInteger) ||
    bill < 1 ||
    bill > total ||
    first <= 0 ||
    first >= total ||
    revision < 1
  )
    throw Error("Invalid bill or contributions");
  const change = total - bill;
  // Largest remainder for two supporters. Exact ties go to A.
  const a = Math.floor((change * first + total / 2) / total);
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
    caseId,
    chain: 56,
    asset: "USDT",
    revision: terms.revision,
    contributions: [terms.first, total - terms.first],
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
export const money = (cents: number) =>
  "$" + (cents / 100).toFixed(cents % 100 === 0 ? 0 : 2);
export const short = (id: string) => id.slice(0, 8) + "…" + id.slice(-6);
