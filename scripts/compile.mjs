import solc from "solc";
import { readFileSync } from "node:fs";
import { keccak256 } from "viem";

const file = "contracts/Kindfold.sol";
const input = {
  language: "Solidity",
  sources: { [file]: { content: readFileSync(file, "utf8") } },
  settings: {
    optimizer: { enabled: true, runs: 200 },
    viaIR: true,
    evmVersion: "cancun",
    outputSelection: {
      "*": {
        "*": ["abi", "evm.bytecode.object", "evm.deployedBytecode.object"],
      },
    },
  },
};
const output = JSON.parse(
  solc.compile(JSON.stringify(input), {
    import: (path) => ({
      contents: readFileSync("node_modules/" + path, "utf8"),
    }),
  }),
);
for (const e of output.errors ?? [])
  if (e.severity === "error") throw Error(e.formattedMessage);
const { abi, evm } = output.contracts[file].Kindfold;
export { abi };
export const bytecode = "0x" + evm.bytecode.object;
export const runtimeHash = keccak256("0x" + evm.deployedBytecode.object);
console.log("Kindfold runtime", runtimeHash);
