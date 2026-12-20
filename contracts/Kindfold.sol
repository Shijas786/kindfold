// SPDX-License-Identifier: MIT
pragma solidity 0.8.33;

import {FHE, ebool, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

interface IFaucet {
    function mint(address to, uint256 value) external;
    function approve(address spender, uint256 amount) external returns (bool);
}

interface IWrapper {
    function wrap(address to, uint256 amount) external;
    function confidentialTransfer(address to, euint64 value) external returns (euint64);
    function confidentialBalanceOf(address owner) external view returns (euint64);
}

IWrapper constant TOKEN = IWrapper(0xbD875FBC6048461f703691793049Da082CeF9e78);

/// One fresh test account per output. The test operator controls all roles.
contract TestMailbox is ZamaBscConfig {
    address public immutable operator;
    constructor(address owner) {
        operator = owner;
    }

    function collect() external {
        require(msg.sender == operator);
        euint64 balance = TOKEN.confidentialBalanceOf(address(this));
        FHE.allowTransient(balance, address(TOKEN));
        TOKEN.confidentialTransfer(operator, balance);
    }
}

/// BSC testnet only. Anoma SDK commitments are opaque references, not ARM proofs.
contract Kindfold is ZamaBscConfig {
    IFaucet constant FAUCET = IFaucet(0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC);
    mapping(address => mapping(bytes32 => ebool)) public checks;

    event Paid(address indexed operator, bytes32 indexed root, bytes32[3] notes,
               address[3] boxes, euint64[3] paid, ebool check);

    constructor() {
        require(block.chainid == 97);
    }

    function pay(bytes32 root, bytes32[3] calldata notes, externalEuint64 bill,
                 externalEuint64 first, bytes calldata proof) external {
        require(root != 0 && ebool.unwrap(checks[msg.sender][root]) == 0, "Duplicate action");
        euint64 clinic = FHE.fromExternal(bill, proof);
        euint64 share = FHE.fromExternal(first, proof);
        ebool valid = FHE.and(FHE.gt(clinic, 0), FHE.le(clinic, 10000));
        valid = FHE.and(valid, FHE.and(FHE.gt(share, 0), FHE.lt(share, 10000)));
        euint64 change = FHE.sub(10000, clinic);
        euint64 refund = FHE.div(FHE.add(FHE.mul(change, share), 5000), 10000);
        euint64[3] memory cents = [clinic, refund, FHE.sub(change, refund)];

        // Each call funds exactly 100 test dollars; no wallet tokens or approvals.
        FAUCET.mint(address(this), 100e6);
        require(FAUCET.approve(address(TOKEN), 100e6));
        TOKEN.wrap(address(this), 100e6);
        euint64[3] memory paid;
        address[3] memory boxes;
        ebool ok = valid;
        for (uint256 i; i < 3; ++i) {
            boxes[i] = address(new TestMailbox(msg.sender));
            euint64 due = FHE.select(valid, FHE.mul(cents[i], 10000), FHE.asEuint64(0));
            FHE.allowTransient(due, address(TOKEN));
            paid[i] = TOKEN.confidentialTransfer(boxes[i], due);
            FHE.allowThis(paid[i]);
            FHE.allow(paid[i], msg.sender);
            ok = FHE.and(ok, FHE.eq(paid[i], due));
        }
        FHE.allowThis(ok);
        checks[msg.sender][root] = FHE.makePubliclyDecryptable(ok);
        emit Paid(msg.sender, root, notes, boxes, paid, ok);
    }

    function verify(address operator, bytes32 root, bytes calldata proof) external view returns (bool) {
        bytes32[] memory handles = new bytes32[](1);
        handles[0] = ebool.unwrap(checks[operator][root]);
        require(handles[0] != 0);
        return FHE.isPublicDecryptionResultValid(handles, abi.encode(true), proof);
    }
}
