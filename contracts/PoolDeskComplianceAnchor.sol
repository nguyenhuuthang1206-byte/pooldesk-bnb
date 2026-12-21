// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title PoolDeskComplianceAnchor
 * @notice Anchors Privacy Pools v2 ASP root snapshots and selective-disclosure compliance
 *         audit digests on BNB Smart Chain without exposing UTXO note preimages, nullifiers,
 *         or counterparty addresses on-chain.
 */
contract PoolDeskComplianceAnchor {
    enum FlowKind {
        DEPOSIT,
        SHIELDED_TRANSFER,
        ASP_WITHDRAWAL,
        RAGEQUIT,
        RELAY_SWAP
    }

    struct ComplianceRecord {
        address operator;
        bytes32 aspRoot;
        bytes32 bundleDigest;
        bytes32 commitmentLeaf;
        FlowKind flow;
        uint64 anchoredAt;
        bool revoked;
    }

    mapping(bytes32 => ComplianceRecord) public records;
    mapping(address => uint256) public operatorRecordCount;

    event ComplianceAnchored(
        bytes32 indexed auditId,
        address indexed operator,
        bytes32 aspRoot,
        bytes32 bundleDigest,
        bytes32 commitmentLeaf,
        FlowKind flow,
        uint64 anchoredAt
    );

    event ComplianceRevoked(bytes32 indexed auditId, address indexed operator, uint64 revokedAt);

    error InvalidAuditId();
    error InvalidAspRoot();
    error InvalidBundleDigest();
    error InvalidCommitmentLeaf();
    error AuditAlreadyAnchored(bytes32 auditId);
    error AuditNotFound(bytes32 auditId);
    error AuditAlreadyRevoked(bytes32 auditId);
    error UnauthorizedOperator(address caller, address expected);

    function anchorComplianceBundle(
        bytes32 auditId,
        bytes32 aspRoot,
        bytes32 bundleDigest,
        bytes32 commitmentLeaf,
        FlowKind flow
    ) external {
        if (auditId == bytes32(0)) revert InvalidAuditId();
        if (aspRoot == bytes32(0)) revert InvalidAspRoot();
        if (bundleDigest == bytes32(0)) revert InvalidBundleDigest();
        if (commitmentLeaf == bytes32(0)) revert InvalidCommitmentLeaf();
        if (records[auditId].anchoredAt != 0) revert AuditAlreadyAnchored(auditId);

        uint64 ts = uint64(block.timestamp);
        records[auditId] = ComplianceRecord({
            operator: msg.sender,
            aspRoot: aspRoot,
            bundleDigest: bundleDigest,
            commitmentLeaf: commitmentLeaf,
            flow: flow,
            anchoredAt: ts,
            revoked: false
        });

        unchecked {
            operatorRecordCount[msg.sender] += 1;
        }

        emit ComplianceAnchored(auditId, msg.sender, aspRoot, bundleDigest, commitmentLeaf, flow, ts);
    }

    function revokeComplianceBundle(bytes32 auditId) external {
        ComplianceRecord storage r = records[auditId];
        if (r.anchoredAt == 0) revert AuditNotFound(auditId);
        if (r.operator != msg.sender) revert UnauthorizedOperator(msg.sender, r.operator);
        if (r.revoked) revert AuditAlreadyRevoked(auditId);
        r.revoked = true;
        emit ComplianceRevoked(auditId, msg.sender, uint64(block.timestamp));
    }

    function verifyComplianceBundle(
        bytes32 auditId,
        bytes32 expectedAspRoot,
        bytes32 expectedDigest
    ) external view returns (bool) {
        ComplianceRecord storage r = records[auditId];
        if (r.anchoredAt == 0 || r.revoked) return false;
        return r.aspRoot == expectedAspRoot && r.bundleDigest == expectedDigest;
    }
}
