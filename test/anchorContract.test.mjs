import test from 'node:test';
import assert from 'node:assert/strict';
import { ethers } from 'ethers';
import { compileAnchor } from '../scripts/compile-anchor.mjs';

test('PoolDeskComplianceAnchor.sol compiles cleanly with solc 0.8.24 (0 errors, 0 warnings)', () => {
  const { artifact, warnings } = compileAnchor({ writeArtifact: false });
  assert.equal(warnings.length, 0, `Unexpected compiler warnings: ${warnings.map((w) => w.message).join('; ')}`);
  assert.ok(artifact.bytecode.startsWith('0x') && artifact.bytecode.length > 200);

  const iface = new ethers.Interface(artifact.abi);
  for (const fn of ['anchorComplianceBundle', 'revokeComplianceBundle', 'verifyComplianceBundle']) {
    assert.ok(iface.getFunction(fn), `Missing function ${fn}`);
  }
  for (const err of ['InvalidAspRoot', 'AuditAlreadyAnchored', 'AuditAlreadyRevoked', 'UnauthorizedOperator']) {
    assert.ok(iface.getError(err), `Missing custom error ${err}`);
  }
});

test('PoolDeskComplianceAnchor ABI encodes compliance bundle anchoring and verification cleanly', () => {
  const { artifact } = compileAnchor({ writeArtifact: false });
  const iface = new ethers.Interface(artifact.abi);
  const auditId = ethers.id('pooldesk-01');
  const aspRoot = ethers.id('asp-root-01');
  const digest = ethers.id('bundle-01');
  const leaf = ethers.id('poseidon-leaf-01');

  const d1 = iface.encodeFunctionData('anchorComplianceBundle', [auditId, aspRoot, digest, leaf, 2]);
  const d2 = iface.encodeFunctionData('verifyComplianceBundle', [auditId, aspRoot, digest]);
  assert.ok(d1.startsWith('0x') && d2.startsWith('0x'));
});
