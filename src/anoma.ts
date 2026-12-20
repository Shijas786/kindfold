import {
  ActionTree,
  AUTH_SIGNATURE_DOMAIN,
  AuthoritySignature,
  AuthoritySigningKey,
  AuthorityVerifyingKey,
  createUserKeyringFromIkm,
  extractUserPublicKeys,
  getPayAddressFromKeyring,
  decodePayAddress,
  isValidPayAddress,
  getOwnedCreatedResources,
  getCreatedResources,
  getConsumedResources,
  ParametersDraftResolver,
  PayloadBuilder,
  TransferBuilder,
  Resource,
  NullifierKey,
  type SupportedChainConfig,
  type UserKeyring,
} from "@anomaorg/anoma-app-sdk";
import { toHex, hexToBytes, type Hex } from "viem";
import {
  digest,
  guard,
  makeBill,
  roles,
  type Terms,
  type SignedBill,
} from "./fund";

// Token, forwarder and transfer logic observed in the public sample in chain.ts.
// Local resources have no on-chain inclusion. Never fund these PUBLIC test identities.
const token = {
  network: "bsc",
  name: "Tether USD",
  symbol: "USDT",
  feeEnabled: true,
  decimals: 18,
  address: "0x55d398326f99059ff775485246999027b3197955",
} as const;
const forwarder = "0x4902fdf89caa9f5957892367fe6ef2fa65daa607" as const;
const logic =
  "bcab4a348e091a47923a602d09d79077ff8a31f227355c9acdf628b6900db9f3";
const units = (cents: number) => BigInt(cents) * 10n ** 16n;
const bytes = (s: string) => new TextEncoder().encode(s);
const fixture = (label: string) =>
  createUserKeyringFromIkm(
    bytes("PUBLIC TEST FIXTURE ONLY: " + label),
    "kindfold-demo",
  );
const clinicDomain = "KindfoldDemoInvoice";
const receiptDomain = "KindfoldDemoReceipt";
function sign(key: UserKeyring, domain: string, text: string) {
  return toHex(
    AuthoritySigningKey.fromBytes(key.authorityKeyPair.privateKey)
      .sign(domain, bytes(text))
      .toBytes(),
  );
}
function verify(
  key: UserKeyring,
  domain: string,
  text: string,
  signature: Hex,
) {
  new AuthorityVerifyingKey(key.authorityKeyPair.publicKey).verify(
    domain,
    bytes(text),
    AuthoritySignature.fromBytes(hexToBytes(signature)),
  );
}
export type Line = {
  version: 1;
  caseId: string;
  revision: number;
  index: number;
  cents: number;
  commitment: Hex;
  root: Hex;
};
export type Receipt = { line: Line; signature: Hex };
export type Result = {
  root: Hex;
  receipts: Receipt[];
  inputs: number;
  authorized: boolean;
};

export async function openDesk() {
  const builder = await TransferBuilder.init(logic);
  const sender = fixture("fund");
  const people = roles.map(fixture);
  const addresses = people.map(getPayAddressFromKeyring);
  const chain: SupportedChainConfig = {
    chainId: 56,
    network: "bsc",
    testnet: false,
    enabled: false,
    protocolAdapterAddress: "0x96f77c57a9fd3c3bd9fa249ded3d81335bfd053b",
    transferLogicVerifyingKey: logic,
    forwarderAddress: forwarder,
    genericCallForwarderAddress: "0x0000000000000000000000000000000000000000",
    genericCallLogicVerifyingKey: "",
    tokens: [token],
    feePublicKeys: extractUserPublicKeys(sender),
    percentageFee: 0,
    baseFee: 0,
    resourceFee: 0,
  };
  function issue(terms: Terms): SignedBill {
    const bill = makeBill(terms, addresses);
    return { bill, signature: sign(people[0], clinicDomain, digest(bill)) };
  }
  function check(signed: SignedBill, terms: Terms, consent: Hex) {
    guard(signed, makeBill(terms, addresses), consent);
    verify(people[0], clinicDomain, digest(signed.bill), signed.signature);
  }
  function settle(signed: SignedBill, terms: Terms, consent: Hex): Result {
    check(signed, terms, consent);
    const { bill } = signed;
    const resources = bill.contributions.map((amount, i) => {
      const { createdResource } = builder.client.createMintResources({
        userAddress: toHex(i + 1, { size: 20 }),
        forwarderAddress: forwarder,
        token: token.address,
        quantity: units(amount),
        keyring: sender,
      });
      return {
        ...createdResource.encode(),
        chainId: 56,
        network: "bsc",
        erc20TokenAddress: token.address,
        forwarder,
      };
    });
    const resolver = new ParametersDraftResolver(
      builder,
      extractUserPublicKeys(sender),
      sender.nullifierKeyPair.nk,
      chain,
    );
    for (const { address, cents } of bill.outputs) {
      if (!isValidPayAddress(address)) throw Error("Invalid AnomaPay address");
      if (cents)
        resolver.addReceiver({
          type: "AnomaAddress",
          userPublicKeys: decodePayAddress(address),
          quantity: units(cents),
          token,
        });
    }
    const draft = resolver.build(resources);
    const payload = new PayloadBuilder(draft)
      .withAuthorization(sender.authorityKeyPair.privateKey)
      .build();
    const outputs = getCreatedResources(payload),
      inputs = getConsumedResources(payload);
    const tags = payload.resources.map((item) =>
      "created" in item
        ? Resource.decode(item.created.resource).commitment()
        : Resource.decode(item.consumed.resource).nullifier(
            new NullifierKey(sender.nullifierKeyPair.nk),
          ),
    );
    const rootBytes = new ActionTree(tags).root().toBytes();
    const root = toHex(rootBytes);
    const verifier = new AuthorityVerifyingKey(
      sender.authorityKeyPair.publicKey,
    );
    for (const input of inputs) {
      const signature =
        input.witnessData.TokenTransferPersistent?.senderAuthorizationSignature;
      if (!signature) throw Error("Missing fund authorization");
      verifier.verify(
        AUTH_SIGNATURE_DOMAIN,
        rootBytes,
        AuthoritySignature.fromBytes(
          Uint8Array.from(atob(signature), (c) => c.charCodeAt(0)),
        ),
      );
    }
    if (
      inputs.length !== 2 ||
      outputs.length !== bill.outputs.filter((o) => o.cents).length
    )
      throw Error("Incomplete action");
    const receipts = bill.outputs.flatMap(({ cents }, index) => {
      const owned = getOwnedCreatedResources(
        outputs,
        people[index].encryptionKeyPair.publicKey,
      );
      if (!cents && !owned.length) return [];
      if (owned.length !== 1 || owned[0].resource.quantity !== units(cents))
        throw Error("Output reconciliation failed");
      const commitment = toHex(
        Resource.decode(owned[0].resource).commitment().toBytes(),
      );
      const line: Line = {
        version: 1,
        caseId: bill.caseId,
        revision: terms.revision,
        index,
        cents,
        commitment,
        root,
      };
      return [
        { line, signature: sign(sender, receiptDomain, JSON.stringify(line)) },
      ];
    });
    return { root, receipts, inputs: inputs.length, authorized: true };
  }
  function verifyReceipt({ line, signature }: Receipt) {
    if (
      line.version !== 1 ||
      !/^KF-(?:042|[0-9A-F]{12})$/.test(line.caseId) ||
      !roles[line.index] ||
      !Number.isSafeInteger(line.cents) ||
      line.cents <= 0
    )
      throw Error("Invalid receipt");
    verify(sender, receiptDomain, JSON.stringify(line), signature);
    return line;
  }
  const fixtures = [...addresses, getPayAddressFromKeyring(sender)];
  return { issue, check, settle, verifyReceipt, fixtures };
}
export type Desk = Awaited<ReturnType<typeof openDesk>>;
