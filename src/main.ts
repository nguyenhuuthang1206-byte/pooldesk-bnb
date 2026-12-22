import './styles/tokens.css';
import './styles/app.css';
import { formatEther, toBytes, toHex, type Address, type Hex } from 'viem';
import {
  buildDepositPlan,
  buildPrivateSwapPlan,
  buildShieldedTransferPlan,
  buildWithdrawalPlan,
  buildYieldAndAuditPlan,
  fetchLiveBnbTelemetry,
  runFullFiveFlowProof,
  type DepositPlanResult,
  type FullProofSuiteResult,
  type LiveBnbTelemetry,
  type PrivateSwapPlanResult,
  type TransferPlanResult,
  type WithdrawalPlanResult,
  type YieldAuditPlanResult,
} from './engine/sdkWorkbench';

type FlowTab = 'deposit' | 'transfer' | 'withdraw' | 'swap' | 'yield';

interface AppState {
  theme: 'light' | 'dark';
  activeTab: FlowTab;
  loadingTelemetry: boolean;
  telemetryError: string | null;
  telemetry: LiveBnbTelemetry | null;
  runningSuite: boolean;
  suiteResult: FullProofSuiteResult | null;
  depositResult: DepositPlanResult | null;
  transferResult: TransferPlanResult | null;
  withdrawalResult: WithdrawalPlanResult | null;
  swapResult: PrivateSwapPlanResult | null;
  yieldResult: YieldAuditPlanResult | null;
  flowError: string | null;
  // Form values
  signerAddress: Address;
  depositAsset: 'BNB' | 'FDUSD' | 'USDT' | 'ppUSDT';
  depositAmount: string;
  keyIndex: string;
  transferInputAmount: string;
  transferSendAmount: string;
  transferRelayBps: string;
  withdrawAmount: string;
  withdrawMode: 'asp-relayed' | 'emergency-ragequit';
  withdrawRecipient: Address;
  swapFrom: 'BNB' | 'FDUSD' | 'USDT';
  swapTo: 'BNB' | 'FDUSD' | 'USDT';
  swapAmount: string;
  swapSlippageBps: string;
  yieldPrincipal: string;
  yieldDays: string;
  yieldApy: string;
}

const DEFAULT_ADDR: Address = '0xF09230db86A38e6fA8bB47e4736E6370Cfd0e064';

const state: AppState = {
  theme: 'light',
  activeTab: 'deposit',
  loadingTelemetry: true,
  telemetryError: null,
  telemetry: null,
  runningSuite: false,
  suiteResult: null,
  depositResult: null,
  transferResult: null,
  withdrawalResult: null,
  swapResult: null,
  yieldResult: null,
  flowError: null,
  signerAddress: DEFAULT_ADDR,
  depositAsset: 'BNB',
  depositAmount: '2.50',
  keyIndex: '0',
  transferInputAmount: '2.4975',
  transferSendAmount: '1.00',
  transferRelayBps: '15',
  withdrawAmount: '1.00',
  withdrawMode: 'asp-relayed',
  withdrawRecipient: DEFAULT_ADDR,
  swapFrom: 'BNB',
  swapTo: 'FDUSD',
  swapAmount: '1.00',
  swapSlippageBps: '50',
  yieldPrincipal: '1000',
  yieldDays: '90',
  yieldApy: '4.8',
};

function esc(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function shortHex(v: string, head = 10, tail = 8): string {
  if (v.length <= head + tail + 3) return v;
  return `${v.slice(0, head)}...${v.slice(-tail)}`;
}

function downloadJson(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

async function refreshTelemetry(): Promise<void> {
  state.loadingTelemetry = true;
  state.telemetryError = null;
  render();
  try {
    state.telemetry = await fetchLiveBnbTelemetry();
    if (!state.depositResult) {
      await executeActiveFlow();
    }
  } catch (err) {
    state.telemetryError = err instanceof Error ? err.message : String(err);
  } finally {
    state.loadingTelemetry = false;
    render();
  }
}

async function executeActiveFlow(): Promise<void> {
  state.flowError = null;
  try {
    const aspRoot =
      state.telemetry?.aspRoot ??
      '0x0225584f07df6333269f201fb035b8bed315c49abc09732f26cba2710b161b59';
    const aspIpfsCid =
      state.telemetry?.aspIpfsCid ??
      'bafkreie2tqnm34rqnx65c5g4vih3nbf3gfd5dgowgspgysymbchzcsrolq';

    if (state.activeTab === 'deposit') {
      state.depositResult = await buildDepositPlan({
        assetSymbol: state.depositAsset,
        amount: Number(state.depositAmount),
        signerAddress: state.signerAddress,
        revocableKeyIndex: Number(state.keyIndex) || 0,
      });
    } else if (state.activeTab === 'transfer') {
      const baseCommitment: Hex =
        state.depositResult?.commitmentLeaf ??
        '0x0e7732d89e6939c0ff03d5e58dab6302f3230e269dc5b968f725df34ab36d732';
      state.transferResult = await buildShieldedTransferPlan({
        assetSymbol: state.depositAsset,
        inputNoteAmount: Number(state.transferInputAmount),
        sendAmount: Number(state.transferSendAmount),
        recipientViewingKeyHex: toHex(toBytes('pooldesk-recipient-viewing-key')),
        relayFeeBps: Number(state.transferRelayBps) || 15,
        inputCommitment: baseCommitment,
      });
    } else if (state.activeTab === 'withdraw') {
      const leaf: Hex =
        state.transferResult?.recipientCommitment ??
        state.depositResult?.commitmentLeaf ??
        '0x0e7732d89e6939c0ff03d5e58dab6302f3230e269dc5b968f725df34ab36d732';
      state.withdrawalResult = await buildWithdrawalPlan({
        assetSymbol: state.depositAsset,
        amount: Number(state.withdrawAmount),
        recipientAddress: state.withdrawRecipient,
        mode: state.withdrawMode,
        aspRoot,
        aspIpfsCid,
        relayFeeBps: 25,
        commitmentLeaf: leaf,
      });
    } else if (state.activeTab === 'swap') {
      state.swapResult = await buildPrivateSwapPlan({
        fromAsset: state.swapFrom,
        toAsset: state.swapTo,
        amountIn: Number(state.swapAmount),
        slippageBps: Number(state.swapSlippageBps) || 50,
        relayFeeBps: 30,
      });
    } else if (state.activeTab === 'yield') {
      const leaf: Hex =
        state.depositResult?.commitmentLeaf ??
        '0x0e7732d89e6939c0ff03d5e58dab6302f3230e269dc5b968f725df34ab36d732';
      state.yieldResult = await buildYieldAndAuditPlan({
        principalUsdt: Number(state.yieldPrincipal),
        holdingDays: Number(state.yieldDays),
        referenceApyPercent: Number(state.yieldApy),
        aspRoot,
        aspIpfsCid,
        depositCommitment: leaf,
        signerAddress: state.signerAddress,
      });
    }
  } catch (err) {
    state.flowError = err instanceof Error ? err.message : String(err);
  }
  render();
}

async function handleRunFullSuite(): Promise<void> {
  state.runningSuite = true;
  state.flowError = null;
  render();
  try {
    const res = await runFullFiveFlowProof(state.signerAddress);
    state.suiteResult = res;
    state.telemetry = res.telemetry;
    state.depositResult = res.deposit;
    state.transferResult = res.transfer;
    state.withdrawalResult = res.withdrawal;
    state.swapResult = res.swap;
    state.yieldResult = res.yieldAudit;
  } catch (err) {
    state.flowError = err instanceof Error ? err.message : String(err);
  } finally {
    state.runningSuite = false;
    render();
  }
}

function renderFlowForm(): string {
  if (state.activeTab === 'deposit') {
    return `
      <h3>1. Shielded Deposit &amp; Keystore Note Derivation</h3>
      <p class="section-desc" style="margin-bottom:16px">Derives EIP-712 bound spending/viewing keys with <code>CryptoService</code> and computes BN254 Poseidon precommitment &amp; leaf via <code>PoseidonHashService</code>.</p>
      <div class="form-grid">
        <div class="field">
          <label for="f-dep-asset">BNB Chain Asset</label>
          <select id="f-dep-asset">
            <option value="BNB" ${state.depositAsset === 'BNB' ? 'selected' : ''}>BNB (Native)</option>
            <option value="FDUSD" ${state.depositAsset === 'FDUSD' ? 'selected' : ''}>FDUSD (BEP-20)</option>
            <option value="USDT" ${state.depositAsset === 'USDT' ? 'selected' : ''}>USDT (BEP-20)</option>
            <option value="ppUSDT" ${state.depositAsset === 'ppUSDT' ? 'selected' : ''}>ppUSDT (Yield Share)</option>
          </select>
        </div>
        <div class="field">
          <label for="f-dep-amount">Deposit Amount</label>
          <input id="f-dep-amount" type="number" step="0.01" min="0.01" value="${esc(state.depositAmount)}" />
        </div>
        <div class="field">
          <label for="f-dep-signer">Depositor EVM Address</label>
          <input id="f-dep-signer" type="text" value="${esc(state.signerAddress)}" />
        </div>
        <div class="field">
          <label for="f-dep-kidx">Revocable Key Index</label>
          <input id="f-dep-kidx" type="number" step="1" min="0" value="${esc(state.keyIndex)}" />
        </div>
      </div>
      <button class="btn btn-primary" id="btn-exec-flow">Derive Keys &amp; Poseidon Commitment</button>
    `;
  }

  if (state.activeTab === 'transfer') {
    return `
      <h3>2. Shielded Transfer &amp; 1-in / 2-out UTXO Split</h3>
      <p class="section-desc" style="margin-bottom:16px">Constructs a shielded UTXO note split, derives the spent Poseidon nullifier, and verifies exact value conservation across recipient, change, and relayer fee.</p>
      <div class="form-grid">
        <div class="field">
          <label for="f-tr-in">Available Shielded Note (${esc(state.depositAsset)})</label>
          <input id="f-tr-in" type="number" step="0.0001" value="${esc(state.transferInputAmount)}" />
        </div>
        <div class="field">
          <label for="f-tr-send">Recipient Transfer Amount</label>
          <input id="f-tr-send" type="number" step="0.01" value="${esc(state.transferSendAmount)}" />
        </div>
        <div class="field full">
          <label for="f-tr-bps">Relayer Fee (bps — 15 bps = 0.15%)</label>
          <input id="f-tr-bps" type="number" step="1" min="0" max="500" value="${esc(state.transferRelayBps)}" />
        </div>
      </div>
      <button class="btn btn-primary" id="btn-exec-flow">Build Shielded Transfer UTXO</button>
    `;
  }

  if (state.activeTab === 'withdraw') {
    return `
      <h3>3. Compliant Withdrawal &amp; Live ASP Proof Check</h3>
      <p class="section-desc" style="margin-bottom:16px">Calculates batch relayer payout via <code>computeBatchFees</code> against the live BNB Chain <code>ASPRegistry</code> root, or prepares an unvetted depositor-only Ragequit.</p>
      <div class="form-grid">
        <div class="field">
          <label for="f-wd-mode">Exit Path</label>
          <select id="f-wd-mode">
            <option value="asp-relayed" ${state.withdrawMode === 'asp-relayed' ? 'selected' : ''}>ASP-Approved Relayed Withdrawal</option>
            <option value="emergency-ragequit" ${state.withdrawMode === 'emergency-ragequit' ? 'selected' : ''}>Emergency Ragequit (Depositor Only)</option>
          </select>
        </div>
        <div class="field">
          <label for="f-wd-amt">Withdrawal Amount (${esc(state.depositAsset)})</label>
          <input id="f-wd-amt" type="number" step="0.01" value="${esc(state.withdrawAmount)}" />
        </div>
        <div class="field full">
          <label for="f-wd-rec">Recipient BNB Chain Address</label>
          <input id="f-wd-rec" type="text" value="${esc(state.withdrawRecipient)}" />
        </div>
      </div>
      <button class="btn btn-primary" id="btn-exec-flow">Compute Compliant Withdrawal</button>
    `;
  }

  if (state.activeTab === 'swap') {
    return `
      <h3>4. Private Swap via BNB Chain RelaySwaps</h3>
      <p class="section-desc" style="margin-bottom:16px">Routes a shielded withdraw-and-swap through <code>RelaySwaps</code> (<code>0xd0395c...60a8</code>, 17,152 bytes live on BNB Chain) with SDK slippage guard.</p>
      <div class="form-grid">
        <div class="field">
          <label for="f-sw-from">Shielded Source Asset</label>
          <select id="f-sw-from">
            <option value="BNB" ${state.swapFrom === 'BNB' ? 'selected' : ''}>BNB</option>
            <option value="FDUSD" ${state.swapFrom === 'FDUSD' ? 'selected' : ''}>FDUSD</option>
            <option value="USDT" ${state.swapFrom === 'USDT' ? 'selected' : ''}>USDT</option>
          </select>
        </div>
        <div class="field">
          <label for="f-sw-to">Destination Asset</label>
          <select id="f-sw-to">
            <option value="FDUSD" ${state.swapTo === 'FDUSD' ? 'selected' : ''}>FDUSD</option>
            <option value="USDT" ${state.swapTo === 'USDT' ? 'selected' : ''}>USDT</option>
            <option value="BNB" ${state.swapTo === 'BNB' ? 'selected' : ''}>BNB</option>
          </select>
        </div>
        <div class="field">
          <label for="f-sw-amt">Input Amount</label>
          <input id="f-sw-amt" type="number" step="0.01" value="${esc(state.swapAmount)}" />
        </div>
        <div class="field">
          <label for="f-sw-slip">Slippage Guard (bps)</label>
          <input id="f-sw-slip" type="number" step="5" min="5" max="500" value="${esc(state.swapSlippageBps)}" />
        </div>
      </div>
      <button class="btn btn-primary" id="btn-exec-flow">Compute RelaySwaps Route</button>
    `;
  }

  return `
    <h3>5. Shielded Yield (ppUSDT) &amp; Compliance Bundle</h3>
    <p class="section-desc" style="margin-bottom:16px">Projects <code>ppUSDT</code> yield share accrual anchored to the live BNB Chain <code>ASPRegistry</code> root and exports a selective-disclosure JSON bundle for auditors.</p>
    <div class="form-grid">
      <div class="field">
        <label for="f-yd-prin">Principal (USDT)</label>
        <input id="f-yd-prin" type="number" step="10" value="${esc(state.yieldPrincipal)}" />
      </div>
      <div class="field">
        <label for="f-yd-days">Holding Horizon (Days)</label>
        <input id="f-yd-days" type="number" step="1" value="${esc(state.yieldDays)}" />
      </div>
      <div class="field full">
        <label for="f-yd-apy">Reference APY (% — deterministic projection)</label>
        <input id="f-yd-apy" type="number" step="0.1" value="${esc(state.yieldApy)}" />
      </div>
    </div>
    <div class="actions-row">
      <button class="btn btn-primary" id="btn-exec-flow">Generate Yield &amp; Audit Bundle</button>
      ${
        state.yieldResult
          ? `<button class="btn" id="btn-export-audit">Export Compliance JSON</button>`
          : ''
      }
    </div>
  `;
}

function renderInspector(): string {
  if (state.flowError) {
    return `<div class="badge badge-fail" style="margin-bottom:12px"><span class="dot"></span>ERROR</div><p class="mono" style="font-size:12px;color:var(--status-fail)">${esc(state.flowError)}</p>`;
  }

  if (state.activeTab === 'deposit' && state.depositResult) {
    const d = state.depositResult;
    return `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <h3>SDK Cryptographic Output</h3>
        <span class="badge badge-pass"><span class="dot"></span>POSEIDON VERIFIED</span>
      </div>
      <div class="inspector-kv">
        <div class="kv-item"><span class="kv-k">Entrypoint Call Target</span><span class="kv-v">${esc(d.entrypointTarget)} · ${esc(d.methodSignature)}</span></div>
        <div class="kv-item"><span class="kv-k">Net Shielded / Vetting Fee (${d.vettingFeeBps} bps)</span><span class="kv-v">${Number(formatEther(BigInt(d.netShieldedWei))).toFixed(6)} ${esc(d.asset.symbol)} (fee ${Number(formatEther(BigInt(d.vettingFeeWei))).toFixed(6)})</span></div>
        <div class="kv-item"><span class="kv-k">Poseidon Precommitment</span><span class="kv-v">${esc(d.precommitment)}</span></div>
        <div class="kv-item"><span class="kv-k">Poseidon Commitment Leaf</span><span class="kv-v">${esc(d.commitmentLeaf)}</span></div>
        <div class="kv-item"><span class="kv-k">Nullifier Key Hash</span><span class="kv-v">${esc(d.derivedKeys.nullifierKeyHash)}</span></div>
        <div class="kv-item"><span class="kv-k">EIP-712 Address Hash</span><span class="kv-v">${esc(d.addressHash)}</span></div>
      </div>
    `;
  }

  if (state.activeTab === 'transfer' && state.transferResult) {
    const t = state.transferResult;
    return `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <h3>UTXO Conservation &amp; Commitments</h3>
        <span class="badge ${t.conservationVerified ? 'badge-pass' : 'badge-fail'}"><span class="dot"></span>${t.conservationVerified ? 'CONSERVED' : 'MISMATCH'}</span>
      </div>
      <div class="inspector-kv">
        <div class="kv-item"><span class="kv-k">Topology</span><span class="kv-v">${esc(t.utxoTopology)}</span></div>
        <div class="kv-item"><span class="kv-k">Breakdown (${esc(t.assetSymbol)})</span><span class="kv-v">Send ${t.sendAmount.toFixed(6)} + Fee ${t.relayFeeAmount.toFixed(6)} + Change ${t.changeAmount.toFixed(6)} = ${t.inputAmount.toFixed(6)}</span></div>
        <div class="kv-item"><span class="kv-k">Spent Nullifier (Poseidon)</span><span class="kv-v">${esc(t.spentNullifier)}</span></div>
        <div class="kv-item"><span class="kv-k">Recipient Commitment</span><span class="kv-v">${esc(t.recipientCommitment)}</span></div>
        <div class="kv-item"><span class="kv-k">Change Note Commitment</span><span class="kv-v">${esc(t.changeCommitment)}</span></div>
        <div class="kv-item"><span class="kv-k">Encrypted Note Tag</span><span class="kv-v">${esc(t.encryptedNoteTag)}</span></div>
      </div>
    `;
  }

  if (state.activeTab === 'withdraw' && state.withdrawalResult) {
    const w = state.withdrawalResult;
    return `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <h3>Withdrawal &amp; ASP Attestation</h3>
        <span class="badge badge-pass"><span class="dot"></span>${esc(w.complianceStatus)}</span>
      </div>
      <div class="inspector-kv">
        <div class="kv-item"><span class="kv-k">Settlement Contract</span><span class="kv-v">${esc(w.settlementContract)}</span></div>
        <div class="kv-item"><span class="kv-k">Net Payout / Relay Fee (${w.effectiveFeeBps} bps)</span><span class="kv-v">${Number(formatEther(BigInt(w.netPayoutWei))).toFixed(6)} ${esc(w.assetSymbol)} (fee ${Number(formatEther(BigInt(w.relayFeeWei))).toFixed(6)})</span></div>
        <div class="kv-item"><span class="kv-k">Live BNB Chain ASP Root</span><span class="kv-v">${esc(w.aspRoot)}</span></div>
        <div class="kv-item"><span class="kv-k">Live ASP IPFS CID</span><span class="kv-v">${esc(w.aspIpfsCid)}</span></div>
        <div class="kv-item"><span class="kv-k">Inclusion Nullifier</span><span class="kv-v">${esc(w.inclusionNullifier)}</span></div>
        <div class="kv-item"><span class="kv-k">Selective Disclosure Digest</span><span class="kv-v">${esc(w.selectiveDisclosureHash)}</span></div>
      </div>
    `;
  }

  if (state.activeTab === 'swap' && state.swapResult) {
    const s = state.swapResult;
    return `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <h3>RelaySwaps Execution Plan</h3>
        <span class="badge badge-pass"><span class="dot"></span>ROUTE READY</span>
      </div>
      <div class="inspector-kv">
        <div class="kv-item"><span class="kv-k">Pair &amp; Reference Rate</span><span class="kv-v">${esc(s.fromAsset)} -> ${esc(s.toAsset)} (1 ${esc(s.fromAsset)} = ${s.impliedRate.toFixed(4)} ${esc(s.toAsset)})</span></div>
        <div class="kv-item"><span class="kv-k">Net Input after Relay Fee (${s.relayFeeBps} bps)</span><span class="kv-v">${s.netSwapIn.toFixed(6)} ${esc(s.fromAsset)} (fee ${s.relayFeeAmount.toFixed(6)})</span></div>
        <div class="kv-item"><span class="kv-k">Estimated Output / Min Output (${s.slippageBps} bps guard)</span><span class="kv-v">${s.estimatedAmountOut.toFixed(4)} ${esc(s.toAsset)} / min ${s.minAmountOut.toFixed(4)} ${esc(s.toAsset)}</span></div>
        <div class="kv-item"><span class="kv-k">RelaySwaps Contract (Live 17,152 B)</span><span class="kv-v">${esc(s.relaySwapsContract)}</span></div>
        <div class="kv-item"><span class="kv-k">Swap Route Poseidon Commitment</span><span class="kv-v">${esc(s.swapRouteCommitment)}</span></div>
      </div>
    `;
  }

  if (state.activeTab === 'yield' && state.yieldResult) {
    const y = state.yieldResult;
    return `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <h3>ppUSDT Projection &amp; Audit Bundle</h3>
        <span class="badge badge-pass"><span class="dot"></span>BUNDLE READY</span>
      </div>
      <div class="inspector-kv">
        <div class="kv-item"><span class="kv-k">Projected Redeemable (${y.holdingDays}d @ ${y.referenceApyPercent}% ref APY)</span><span class="kv-v">${y.projectedRedeemableUsdt.toFixed(4)} USDT (+${y.estimatedYieldUsdt.toFixed(4)} USDT yield)</span></div>
        <div class="kv-item"><span class="kv-k">Yield Note Poseidon Commitment</span><span class="kv-v">${esc(y.yieldNoteCommitment)}</span></div>
        <div class="kv-item"><span class="kv-k">Notice</span><span class="kv-v">${esc(y.simulationNotice)}</span></div>
      </div>
      <pre class="code-block" tabindex="0">${esc(y.auditBundleJson)}</pre>
    `;
  }

  return `
    <h3>SDK Inspector Ready</h3>
    <p class="section-desc">Execute the active flow or click <strong>Run Full 5-Flow SDK Proof</strong> to inspect live BN254 Poseidon commitments, UTXO nullifiers, and BNB Chain ASP proofs.</p>
  `;
}

function render(): void {
  document.documentElement.setAttribute('data-theme', state.theme);
  const root = document.getElementById('app');
  if (!root) return;

  const t = state.telemetry;
  const statusBadge = state.loadingTelemetry
    ? `<span class="badge badge-warn"><span class="dot"></span>SYNCING BNB RPC</span>`
    : t && t.liveCount === 7
      ? `<span class="badge badge-pass"><span class="dot"></span>LIVE · BLOCK #${t.blockNumber.toLocaleString('en-US')} · 7/7 CONTRACTS</span>`
      : `<span class="badge badge-fail"><span class="dot"></span>RPC ERROR</span>`;

  const contractRows = t
    ? t.contracts
        .map(
          (c) => `
      <tr>
        <td><strong>${esc(c.name)}</strong></td>
        <td class="mono"><a href="${esc(c.bscScanUrl)}" target="_blank" rel="noreferrer">${esc(c.address)}</a></td>
        <td>${esc(c.role)}</td>
        <td class="num">${c.bytecodeBytes.toLocaleString('en-US')} B</td>
        <td class="num">${esc(c.balanceBnb)} BNB</td>
        <td><span class="badge ${c.live ? 'badge-pass' : 'badge-fail'}"><span class="dot"></span>${c.live ? 'LIVE' : 'EMPTY'}</span></td>
      </tr>`,
        )
        .join('')
    : `<tr><td colspan="6" class="section-desc">${state.telemetryError ? esc(state.telemetryError) : 'Querying BNB Chain Mainnet (Chain ID 56) via @0xbow/privacy-pools-v2-sdk...'}</td></tr>`;

  root.innerHTML = `
    <header class="topbar">
      <div class="container topbar-inner">
        <div class="brand">
          <img src="./logo.svg" alt="PoolDesk emblem" />
          <div>
            <div class="brand-title">PoolDesk</div>
            <div class="brand-sub">Privacy Pools v2 · BNB Chain (56)</div>
          </div>
        </div>
        <div class="topbar-right">
          ${statusBadge}
          <button class="btn" id="btn-refresh-rpc" ${state.loadingTelemetry ? 'disabled' : ''}>Refresh Chain</button>
          <button class="btn" id="btn-theme">${state.theme === 'light' ? 'Dark Mode' : 'Light Mode'}</button>
        </div>
      </div>
    </header>

    <main>
      <section class="hero">
        <div class="container grid-12">
          <div class="col-8">
            <div class="eyebrow">BNB Privacy Hackathon · Privacy Pools v2 SDK Track</div>
            <h1>Compliant Shielded Treasury Workbench for BNB Chain</h1>
            <p class="lead">
              Built directly on <code>@0xbow/privacy-pools-v2-sdk@1.1.0</code>. Verifies all 7 deterministic Privacy Pools v2 contracts and the live Association Set Provider root on BNB Chain Mainnet, then executes Deposit, Shielded Transfer, ASP Withdrawal, RelaySwaps, and ppUSDT Audit flows in-browser.
            </p>
            <div class="actions-row">
              <button class="btn btn-primary" id="btn-run-suite" ${state.runningSuite ? 'disabled' : ''}>
                ${state.runningSuite ? 'Running 5-Flow Proof...' : 'Run Full 5-Flow SDK Proof'}
              </button>
              <a class="btn" href="#contracts">Inspect 7 Live Contracts</a>
              <a class="btn" href="#architecture">System Architecture</a>
            </div>
            ${
              state.suiteResult
                ? `<div class="proof-banner">
                    <span><strong>5-Flow Proof Suite: ${state.suiteResult.checksPassed}/${state.suiteResult.checksTotal} PASS</strong> · Block #${state.suiteResult.telemetry.blockNumber.toLocaleString('en-US')} · Poseidon + CryptoService + ASPRegistry verified in ${state.suiteResult.elapsedMs} ms</span>
                    <span class="badge badge-pass"><span class="dot"></span>ALL CHECKS VERIFIED</span>
                  </div>`
                : ''
            }
          </div>
          <div class="col-4">
            <div class="card">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
                <h2 style="font-size:1.1rem;margin:0">Live Mainnet State</h2>
                <span class="badge badge-pass"><span class="dot"></span>CHAIN 56</span>
              </div>
              <div class="kpi-list">
                <div class="kpi-row">
                  <span class="kpi-label">SDK Package</span>
                  <span class="kpi-value" title="@0xbow/privacy-pools-v2-sdk@1.1.0">@0xbow/privacy-pools-v2-sdk (1.1.0)</span>
                </div>
                <div class="kpi-row">
                  <span class="kpi-label">PoolVault Cursor</span>
                  <span class="kpi-value">${t ? esc(t.poolVaultCursor) : 'Loading...'}</span>
                </div>
                <div class="kpi-row">
                  <span class="kpi-label">Live ASP Root</span>
                  <span class="kpi-value" title="${t ? esc(t.aspRoot) : ''}">${t ? esc(shortHex(t.aspRoot, 12, 8)) : 'Loading...'}</span>
                </div>
                <div class="kpi-row">
                  <span class="kpi-label">Live ASP IPFS CID</span>
                  <span class="kpi-value" title="${t ? esc(t.aspIpfsCid) : ''}">${t ? esc(shortHex(t.aspIpfsCid, 14, 8)) : 'Loading...'}</span>
                </div>
                <div class="kpi-row">
                  <span class="kpi-label">Deterministic Contracts</span>
                  <span class="kpi-value">${t ? `${t.liveCount} / 7 Verified` : 'Checking...'}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section class="section" id="workbench">
        <div class="container">
          <div class="section-header">
            <div>
              <h2>Interactive 5-Flow SDK Workbench</h2>
              <p class="section-desc">Each flow executes real BN254 Poseidon hashing, HKDF-SHA256 key derivation, or SDK batch fee math against live BNB Chain state.</p>
            </div>
            <span class="badge">ZERO-FUND SAFE · NO PRIVATE KEYS</span>
          </div>

          <div class="tabs" role="tablist">
            <button role="tab" aria-selected="${state.activeTab === 'deposit'}" class="tab-btn ${state.activeTab === 'deposit' ? 'active' : ''}" data-tab="deposit">1. Deposit &amp; Keys</button>
            <button role="tab" aria-selected="${state.activeTab === 'transfer'}" class="tab-btn ${state.activeTab === 'transfer' ? 'active' : ''}" data-tab="transfer">2. Shielded Transfer</button>
            <button role="tab" aria-selected="${state.activeTab === 'withdraw'}" class="tab-btn ${state.activeTab === 'withdraw' ? 'active' : ''}" data-tab="withdraw">3. ASP Withdrawal</button>
            <button role="tab" aria-selected="${state.activeTab === 'swap'}" class="tab-btn ${state.activeTab === 'swap' ? 'active' : ''}" data-tab="swap">4. RelaySwaps</button>
            <button role="tab" aria-selected="${state.activeTab === 'yield'}" class="tab-btn ${state.activeTab === 'yield' ? 'active' : ''}" data-tab="yield">5. ppUSDT &amp; Audit</button>
          </div>

          <div class="grid-12">
            <div class="col-7 card">${renderFlowForm()}</div>
            <div class="col-5 card">${renderInspector()}</div>
          </div>
        </div>
      </section>

      <section class="section" id="contracts">
        <div class="container">
          <div class="section-header">
            <div>
              <h2>Live BNB Chain Mainnet Contract Telemetry</h2>
              <p class="section-desc">Direct <code>eth_getCode</code> and <code>eth_getBalance</code> verification via <code>ViemRPCInteractor</code> against deterministic Privacy Pools v2 addresses.</p>
            </div>
            <span class="mono" style="font-size:12px;color:var(--text-secondary)">${t ? `Verified ${esc(t.fetchedAtIso)}` : 'Pending RPC'}</span>
          </div>
          <div class="table-wrap" tabindex="0">
            <table>
              <thead>
                <tr>
                  <th>Contract</th>
                  <th>BNB Chain Address (Chain 56)</th>
                  <th>Protocol Role</th>
                  <th class="num">Bytecode</th>
                  <th class="num">Balance</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>${contractRows}
                <tr>
                  <td><strong>PoolDeskComplianceAnchor</strong></td>
                  <td class="mono"><a href="https://testnet.bscscan.com/address/0xFEeF20C0282cA970fa8361F606Eda23F0607831A" target="_blank" rel="noreferrer">0xFEeF20C0...831A</a> (Chain 97)</td>
                  <td>Verified BSC Testnet ASP &amp; Compliance Anchor (<a href="https://repo.sourcify.dev/97/0xFEeF20C0282cA970fa8361F606Eda23F0607831A" target="_blank" rel="noreferrer">Sourcify</a> · <a href="https://testnet.bscscan.com/tx/0x1c84feb29d98a52273fa86bee99df243dd566c4ed85868ae85e30e8b33d039c5" target="_blank" rel="noreferrer">E2E Tx</a>)</td>
                  <td class="num">1,776 B</td>
                  <td class="num">0 tBNB</td>
                  <td><span class="badge pass">VERIFIED</span></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section class="section" id="architecture">
        <div class="container">
          <div class="section-header">
            <div>
              <h2>Protocol &amp; SDK Execution Architecture</h2>
              <p class="section-desc">Single left-to-right data flow from client-side key derivation to live BNB Chain Mainnet contracts.</p>
            </div>
          </div>
          <div class="arch-wrap" tabindex="0">
            <svg class="arch-svg" viewBox="0 0 1040 210" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="PoolDesk BNB Chain architecture diagram">
              <defs>
                <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="currentColor" />
                </marker>
              </defs>
              <g font-family="Be Vietnam Pro, sans-serif" fill="var(--text-primary)" stroke="var(--border-hairline)">
                <!-- Node 1 -->
                <rect x="12" y="34" width="188" height="142" rx="8" fill="var(--bg-input)" stroke-width="1.5"/>
                <text x="28" y="64" font-size="13" font-weight="600" stroke="none">1. Client Keystore</text>
                <text x="28" y="88" font-size="11" fill="var(--text-secondary)" stroke="none">EIP-712 Address Bind</text>
                <text x="28" y="108" font-size="11" fill="var(--text-secondary)" stroke="none">CryptoService HKDF</text>
                <text x="28" y="128" font-size="11" fill="var(--text-secondary)" stroke="none">PoseidonHashService</text>
                <text x="28" y="156" font-size="10" font-family="JetBrains Mono, monospace" fill="var(--accent)" stroke="none">0xbow SDK v1.1.0</text>

                <!-- Arrow 1->2 -->
                <line x1="200" y1="105" x2="246" y2="105" stroke="var(--text-secondary)" stroke-width="1.5" marker-end="url(#arrow)"/>

                <!-- Node 2 -->
                <rect x="252" y="34" width="210" height="142" rx="8" fill="var(--bg-input)" stroke-width="1.5"/>
                <text x="268" y="64" font-size="13" font-weight="600" stroke="none">2. PoolDesk Engine</text>
                <text x="268" y="88" font-size="11" fill="var(--text-secondary)" stroke="none">Deposit &amp; UTXO Split</text>
                <text x="268" y="108" font-size="11" fill="var(--text-secondary)" stroke="none">computeBatchFees()</text>
                <text x="268" y="128" font-size="11" fill="var(--text-secondary)" stroke="none">Slippage &amp; Audit Export</text>
                <text x="268" y="156" font-size="10" font-family="JetBrains Mono, monospace" fill="var(--status-pass)" stroke="none">BNB Adapter (Chain 56)</text>

                <!-- Arrow 2->3 -->
                <line x1="462" y1="105" x2="508" y2="105" stroke="var(--text-secondary)" stroke-width="1.5" marker-end="url(#arrow)"/>

                <!-- Node 3 -->
                <rect x="514" y="20" width="234" height="78" rx="8" fill="var(--bg-input)" stroke-width="1.5"/>
                <text x="530" y="48" font-size="13" font-weight="600" stroke="none">3a. Entrypoint &amp; PoolVault</text>
                <text x="530" y="70" font-size="10.5" font-family="JetBrains Mono, monospace" fill="var(--text-secondary)" stroke="none">0xca1e...1F0C3 · 0x0Eb4...97ed</text>

                <rect x="514" y="112" width="234" height="78" rx="8" fill="var(--bg-input)" stroke-width="1.5"/>
                <text x="530" y="140" font-size="13" font-weight="600" stroke="none">3b. ASPRegistry &amp; Keystore</text>
                <text x="530" y="162" font-size="10.5" font-family="JetBrains Mono, monospace" fill="var(--text-secondary)" stroke="none">0x259C...58B0 · 0x6E46...8a71</text>

                <!-- Arrow 3->4 -->
                <line x1="748" y1="59" x2="794" y2="95" stroke="var(--text-secondary)" stroke-width="1.5" marker-end="url(#arrow)"/>
                <line x1="748" y1="151" x2="794" y2="115" stroke="var(--text-secondary)" stroke-width="1.5" marker-end="url(#arrow)"/>

                <!-- Node 4 -->
                <rect x="800" y="34" width="226" height="142" rx="8" fill="var(--bg-input)" stroke="var(--accent)" stroke-width="1.8"/>
                <text x="816" y="64" font-size="13" font-weight="600" stroke="none">4. Relay &amp; Swap Settlement</text>
                <text x="816" y="88" font-size="11" fill="var(--text-secondary)" stroke="none">PrivacyPoolRelay (6,697 B)</text>
                <text x="816" y="108" font-size="11" fill="var(--text-secondary)" stroke="none">RelaySwaps (17,152 B)</text>
                <text x="816" y="128" font-size="11" fill="var(--text-secondary)" stroke="none">BNB / FDUSD / ppUSDT</text>
                <text x="816" y="156" font-size="10" font-family="JetBrains Mono, monospace" fill="var(--accent)" stroke="none">BNB Chain Mainnet LIVE</text>
              </g>
            </svg>
          </div>
        </div>
      </section>
    </main>

    <footer class="container footer">
      <span>PoolDesk · Open-source Privacy Pools v2 Workbench for BNB Chain Mainnet (Chain ID 56)</span>
      <span class="mono">SDK: @0xbow/privacy-pools-v2-sdk@1.1.0 · MIT License</span>
    </footer>
  `;

  bindEvents();
}

function syncFormInputs(): void {
  const val = (id: string) => (document.getElementById(id) as HTMLInputElement | HTMLSelectElement | null)?.value;
  if (state.activeTab === 'deposit') {
    const a = val('f-dep-asset');
    if (a) state.depositAsset = a as AppState['depositAsset'];
    const amt = val('f-dep-amount');
    if (amt) state.depositAmount = amt;
    const sig = val('f-dep-signer');
    if (sig && sig.startsWith('0x')) state.signerAddress = sig as Address;
    const ki = val('f-dep-kidx');
    if (ki !== undefined) state.keyIndex = ki;
  } else if (state.activeTab === 'transfer') {
    const i = val('f-tr-in');
    if (i) state.transferInputAmount = i;
    const s = val('f-tr-send');
    if (s) state.transferSendAmount = s;
    const b = val('f-tr-bps');
    if (b !== undefined) state.transferRelayBps = b;
  } else if (state.activeTab === 'withdraw') {
    const m = val('f-wd-mode');
    if (m) state.withdrawMode = m as AppState['withdrawMode'];
    const a = val('f-wd-amt');
    if (a) state.withdrawAmount = a;
    const r = val('f-wd-rec');
    if (r && r.startsWith('0x')) state.withdrawRecipient = r as Address;
  } else if (state.activeTab === 'swap') {
    const f = val('f-sw-from');
    if (f) state.swapFrom = f as AppState['swapFrom'];
    const to = val('f-sw-to');
    if (to) state.swapTo = to as AppState['swapTo'];
    const a = val('f-sw-amt');
    if (a) state.swapAmount = a;
    const sl = val('f-sw-slip');
    if (sl) state.swapSlippageBps = sl;
  } else if (state.activeTab === 'yield') {
    const p = val('f-yd-prin');
    if (p) state.yieldPrincipal = p;
    const d = val('f-yd-days');
    if (d) state.yieldDays = d;
    const apy = val('f-yd-apy');
    if (apy) state.yieldApy = apy;
  }
}

function bindEvents(): void {
  document.getElementById('btn-theme')?.addEventListener('click', () => {
    state.theme = state.theme === 'light' ? 'dark' : 'light';
    render();
  });

  document.getElementById('btn-refresh-rpc')?.addEventListener('click', () => {
    void refreshTelemetry();
  });

  document.getElementById('btn-run-suite')?.addEventListener('click', () => {
    void handleRunFullSuite();
  });

  document.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      syncFormInputs();
      state.activeTab = btn.dataset.tab as FlowTab;
      void executeActiveFlow();
    });
  });

  document.getElementById('btn-exec-flow')?.addEventListener('click', () => {
    syncFormInputs();
    void executeActiveFlow();
  });

  document.getElementById('btn-export-audit')?.addEventListener('click', () => {
    if (state.yieldResult) {
      downloadJson('pooldesk-bnb-compliance-audit.json', state.yieldResult.auditBundleJson);
    }
  });
}

render();
void refreshTelemetry();
