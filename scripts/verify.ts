import { lookup, mainnetRun } from "../src/chain";

const hashes =
  process.argv[2] === undefined
    ? mainnetRun.map((t) => t.hash)
    : [process.argv[2]];
console.log(
  "Checking Anoma execution on BSC, not private amounts or recipients.",
);
for (const hash of hashes) {
  const evidence = await lookup(hash);
  if (!evidence.final) throw Error("Not yet finalized. Check again later.");
  console.log(hash, "Finalized at block", evidence.block.toString());
  for (const action of evidence.actions)
    console.log(
      action.actionTreeRoot,
      action.commitments.length,
      "commitments",
    );
}
