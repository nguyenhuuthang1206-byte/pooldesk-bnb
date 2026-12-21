# PoolDesk — Threat Model & Privacy Boundaries

## 1. Exposure Matrix: Privacy Pools v2 on BNB Chain

| Data Item | Public BNB Chain State | Shielded / Private Boundary |
|---|---|---|
| Deposit / Withdrawal linkage | **Broken** via BN254 Poseidon UTXO commitments & nullifiers | Note preimage (`secret`, `nullifier`) never leaves client memory |
| Compliance / Association Set membership | **Public ASP Merkle root** (`ASPRegistry` `0x259C...58B0`) | Depositor proves inclusion in ASP set without revealing which deposit leaf is theirs |
| Emergency Ragequit (if excluded from ASP) | Depositor-only public recovery path (0% relayer fee) | Preserves non-custodial funds even if ASP operator censors a deposit |
| Selective-disclosure compliance export | Only `aspRoot`, `bundleDigest`, and `commitmentLeaf` anchored in `PoolDeskComplianceAnchor.sol` | Viewing keys remain revocable via `Keystore` (`0x6E46...8a71`) |

## 2. Attack Vectors & Mitigations

1. **ASP Censorship / Frozen Funds:**
   - *Mitigation:* PoolDesk explicitly models and tests the zero-fee depositor-only **Ragequit** escape hatch alongside standard ASP-relayed withdrawals.
2. **UTXO Value Inflation / Overspend in Transfers:**
   - *Mitigation:* `src/engine/sdkWorkbench.ts` strictly enforces UTXO value conservation (`sum(inputs) == sum(outputs)`) and rejects overspend before proof generation.
3. **Swap Slippage / Identical Asset Griefing (`RelaySwaps`):**
   - *Mitigation:* Enforces `WITHDRAW_SLIPPAGE_BPS` bounds and rejects identical input/output asset pairs.
4. **Secret / Viewing-Key Leakage:**
   - *Mitigation:* `PoolDeskComplianceAnchor.sol` stores only opaque hashes (`aspRoot`, `bundleDigest`, `commitmentLeaf`); no spend keys, nullifier preimages, or plaintext recipient amounts are ever committed on-chain or persisted in `localStorage`.

## 3. Known Limitations & Honest Scope

- **In-Browser Groth16 Proving:** Production Groth16 proving requires fetching large `.wasm`/`.zkey` artifacts via IPFS gateways; PoolDesk focuses on live BNB Chain Mainnet (`56`) state verification, deterministic BN254 Poseidon key/note derivation, fee/conservation checks, and compliance bundle anchoring.
- **Yield Projection Label:** `ppUSDT` yield figures in Tab 5 are explicitly labeled as deterministic projections from a configurable APY.
- **BSC Testnet Deployment Status:** `PoolDeskComplianceAnchor.sol` compiles cleanly with `solc 0.8.24` (0 warnings) and is ready for BSC Testnet (`chainId 97`) deployment via `scripts/deploy-bsc-testnet.mjs` once testnet `tBNB` is funded.
