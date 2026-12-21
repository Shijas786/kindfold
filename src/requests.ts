import { isValidPayAddress, tokenId } from "@anomaorg/anoma-app-sdk";
import bs58 from "bs58";
import {
  matchesAmount,
  paymentAmounts,
  roles,
  split,
  type Terms,
} from "./fund";

const token = tokenId({ network: "bsc", symbol: "USDT" });

export function payoutRequests(
  terms: Terms,
  payees: string[],
  fixtures: string[],
) {
  const amounts = paymentAmounts(terms);
  const cents = split(terms);
  return roles.flatMap((role, index) => {
    if (!cents[index]) return [];
    const address = payees[index];
    const amount = amounts[index];
    const valid =
      fixtures.length > 0 &&
      isValidPayAddress(address) &&
      !fixtures.includes(address) &&
      !payees.some((a, i) => i !== index && cents[i] && a === address);

    // AnomaPay Personal request: raw PayAddress followed by token ID and decimal amount.
    const payload =
      valid &&
      bs58.encode(
        new Uint8Array([
          ...bs58.decode(address),
          ...new TextEncoder().encode(token + "|" + amount),
        ]),
      );
    const url = payload
      ? "https://anomapay.app/personal/pay/" + payload
      : undefined;
    return [{ role, index, amount, address, url }];
  });
}

export type RequestId = (typeof roles)[number] | "Business";

// Business pays every recipient in one batch, so it excludes Personal requests and vice versa.
export function canRequest(requested: RequestId[], id: RequestId) {
  if (requested.includes(id)) return false;
  return id === "Business"
    ? requested.length === 0
    : !requested.includes("Business");
}

export function canEditAddress(requested: RequestId[], role: RequestId) {
  return !requested.includes("Business") && !requested.includes(role);
}

// A Business batch carries every recipient output; a Personal transfer carries one recipient plus change.
export function enoughOutputs(
  business: boolean,
  commitments: number[],
  cents: number[],
) {
  const needed = business ? cents.filter(Boolean).length : 1;
  return commitments.some((n) => n >= needed);
}

export function deltasMatch(
  business: boolean,
  deltas: string[],
  payments: string[],
  cents: number[],
  recipient: number,
) {
  const checked = cents.flatMap((c, i) =>
    c > 0 && (business || i === recipient) ? [i] : [],
  );
  return (
    checked.length > 0 &&
    checked.every((i) => matchesAmount(deltas[i], payments[i]))
  );
}
