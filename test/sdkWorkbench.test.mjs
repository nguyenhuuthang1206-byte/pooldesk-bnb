import test from 'node:test';
import assert from 'node:assert/strict';
import { toBytes, toHex } from 'viem';
import {
  BNB_CHAIN_ID,
  BNB_PRIVACY_POOLS_CONTRACTS,
  BNB_SUPPORTED_ASSETS,
} from '../src/engine/bnbDeployment.ts';
import {
  buildDepositPlan,
  buildPrivateSwapPlan,
  buildShieldedTransferPlan,
  buildWithdrawalPlan,
  buildYieldAndAuditPlan,
  fetchLiveBnbTelemetry,
  runFullFiveFlowProof,
} from '../src/engine/sdkWorkbench.ts';

const TEST_SIGNER = '0xF09230db86A38e6fA8bB47e4736E6370Cfd0e064';

test('BNB Chain deployment registry contains all 7 deterministic Privacy Pools v2 contracts', () => {
  assert.equal(BNB_CHAIN_ID, 56);
  assert.equal(BNB_PRIVACY_POOLS_CONTRACTS.length, 7);
  assert.equal(BNB_SUPPORTED_ASSETS.length, 4);
  const names = BNB_PRIVACY_POOLS_CONTRACTS.map((c) => c.name);
  for (const expected of [
    'PoolVault',
    'Entrypoint',
    'Keystore',
    'ASPRegistry',
    'AccessRouter',
    'PrivacyPoolRelay',
    'RelaySwaps',
  ]) {
    assert.ok(names.includes(expected), `Missing contract ${expected}`);
  }
});

test('Live BNB Chain Mainnet telemetry verifies all 7 contracts and live ASP root', async () => {
  const t = await fetchLiveBnbTelemetry();
  assert.equal(t.chainId, 56);
  assert.ok(t.blockNumber > 100_000_000, 'Expected live mainnet block number');
  assert.equal(t.liveCount, 7, 'All 7 deterministic contracts must have non-empty bytecode');
  assert.ok(t.aspRoot.startsWith('0x') && t.aspRoot.length === 66);
  assert.ok(t.aspIpfsCid.length > 20);
});

test('Flow 1: Deposit plan derives deterministic keys and BN254 Poseidon commitment leaf', async () => {
  const a = await buildDepositPlan({
    assetSymbol: 'BNB',
    amount: 2.5,
    signerAddress: TEST_SIGNER,
    revocableKeyIndex: 0,
  });
  const b = await buildDepositPlan({
    assetSymbol: 'BNB',
    amount: 2.5,
    signerAddress: TEST_SIGNER,
    revocableKeyIndex: 0,
  });
  assert.equal(a.commitmentLeaf, b.commitmentLeaf, 'Deterministic derivation must match');
  assert.ok(BigInt(a.netShieldedWei) < BigInt(a.grossAmountWei));
  assert.ok(a.precommitment.startsWith('0x'));
  assert.equal(a.executionMode, 'SDK_LIVE_CRYPTO');
});

test('Flow 2: Shielded transfer enforces UTXO conservation and rejects overspend', async () => {
  const dep = await buildDepositPlan({
    assetSymbol: 'FDUSD',
    amount: 500,
    signerAddress: TEST_SIGNER,
  });
  const tr = await buildShieldedTransferPlan({
    assetSymbol: 'FDUSD',
    inputNoteAmount: 499.5,
    sendAmount: 200,
    recipientViewingKeyHex: toHex(toBytes('test-recipient-vk')),
    relayFeeBps: 15,
    inputCommitment: dep.commitmentLeaf,
  });
  assert.equal(tr.conservationVerified, true);
  assert.ok(tr.spentNullifier.startsWith('0x'));
  assert.ok(tr.changeAmount > 299);

  await assert.rejects(
    () =>
      buildShieldedTransferPlan({
        assetSymbol: 'FDUSD',
        inputNoteAmount: 100,
        sendAmount: 100,
        recipientViewingKeyHex: toHex(toBytes('test-recipient-vk')),
        relayFeeBps: 25,
        inputCommitment: dep.commitmentLeaf,
      }),
    /exceeds available/,
  );
});

test('Flow 3: Withdrawal supports ASP-relayed fees and zero-fee emergency ragequit', async () => {
  const leaf = '0x0e7732d89e6939c0ff03d5e58dab6302f3230e269dc5b968f725df34ab36d732';
  const aspRoot = '0x0225584f07df6333269f201fb035b8bed315c49abc09732f26cba2710b161b59';
  const relayed = await buildWithdrawalPlan({
    assetSymbol: 'BNB',
    amount: 1.5,
    recipientAddress: TEST_SIGNER,
    mode: 'asp-relayed',
    aspRoot,
    aspIpfsCid: 'bafkreie2tqnm34rqnx65c5g4vih3nbf3gfd5dgowgspgysymbchzcsrolq',
    relayFeeBps: 25,
    commitmentLeaf: leaf,
  });
  assert.equal(relayed.complianceStatus, 'ASP_VERIFIED_ROOT');
  assert.ok(BigInt(relayed.relayFeeWei) > 0n);

  const ragequit = await buildWithdrawalPlan({
    assetSymbol: 'BNB',
    amount: 1.5,
    recipientAddress: TEST_SIGNER,
    mode: 'emergency-ragequit',
    aspRoot,
    aspIpfsCid: 'bafkreie2tqnm34rqnx65c5g4vih3nbf3gfd5dgowgspgysymbchzcsrolq',
    commitmentLeaf: leaf,
  });
  assert.equal(ragequit.complianceStatus, 'DIRECT_DEPOSITOR_RAGEQUIT');
  assert.equal(ragequit.relayFeeWei, '0');
  assert.equal(ragequit.netPayoutWei, ragequit.grossAmountWei);
});

test('Flow 4: RelaySwaps enforces slippage bounds and rejects identical asset pairs', async () => {
  const sw = await buildPrivateSwapPlan({
    fromAsset: 'BNB',
    toAsset: 'FDUSD',
    amountIn: 2,
    slippageBps: 50,
    relayFeeBps: 30,
  });
  assert.equal(sw.validPair, true);
  assert.ok(sw.minAmountOut > 0 && sw.minAmountOut < sw.estimatedAmountOut);
  assert.ok(sw.swapRouteCommitment.startsWith('0x'));

  await assert.rejects(
    () => buildPrivateSwapPlan({ fromAsset: 'BNB', toAsset: 'BNB', amountIn: 1 }),
    /must differ/,
  );
});

test('Flow 5 & Full Suite: ppUSDT audit bundle and end-to-end 5-flow proof pass 7/7 checks', async () => {
  const suite = await runFullFiveFlowProof(TEST_SIGNER);
  assert.equal(suite.checksPassed, suite.checksTotal);
  assert.equal(suite.checksTotal, 7);
  const parsed = JSON.parse(suite.yieldAudit.auditBundleJson);
  assert.equal(parsed.schema, 'pooldesk.bnb.compliance.v1');
  assert.equal(parsed.network.chainId, 56);
});
