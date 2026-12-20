import { lookup, sample } from "../src/chain";

const evidence = await lookup(process.argv[2] ?? sample);
if (!evidence.final) throw Error("Not yet finalized. Check again later.");
console.log(
  evidence.hash.toLowerCase() === sample
    ? "Unrelated public example."
    : evidence.hash,
  "Finalized Anoma execution on BSC. No private amounts or recipients verified.",
);
for (const action of evidence.actions)
  console.log(action.actionTreeRoot, action.commitments.length, "commitments");
