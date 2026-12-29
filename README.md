# PoolDesk

Compliant shielded treasury workbench built on `@0xbow/privacy-pools-v2-sdk@1.1.0` for BNB Smart Chain Mainnet (Chain ID `56`).

PoolDesk reads live state from all 7 deterministic Privacy Pools v2 contracts on BNB Chain and runs all five protocol flows directly in the browser or Node test suite: shielded deposits, UTXO transfers, ASP-checked withdrawals (plus emergency ragequit), private swaps through `RelaySwaps`, and `ppUSDT` yield/compliance audit export.

## Live Demo & Verification
- **Demo Video (1080p, narrated walkthrough):** [`docs/demo-1080p.mp4`](docs/demo-1080p.mp4) (83s, 1080p live 5-flow Privacy Pools v2 SDK + BNB Mainnet telemetry + BSC Testnet proof walkthrough with local Kokoro TTS narration) · YouTube mirror: https://youtu.be/EisMq93f39o
- **HackQuest Submission:** https://www.hackquest.io/projects/PoolDesk

- **Live Web App:** https://nguyenhuuthang1206-byte.github.io/pooldesk-bnb/
- **Target Network:** BNB Smart Chain Mainnet (Chain ID `56`) + BSC Testnet (`chainId: 97`) verified compliance anchor [`0xFEeF20C0282cA970fa8361F606Eda23F0607831A`](https://testnet.bscscan.com/address/0xFEeF20C0282cA970fa8361F606Eda23F0607831A) ([Sourcify Exact Match](https://repo.sourcify.dev/97/0xFEeF20C0282cA970fa8361F606Eda23F0607831A))
- **SDK Package:** `@0xbow/privacy-pools-v2-sdk@1.1.0` + `viem`

### Why This Exists

`@0xbow/privacy-pools-v2-sdk@1.1.0` ships with Sepolia (`11155111`) in its default `DEPLOYMENTS` map, while the 7 deterministic v2 contracts are already live on BNB Chain Mainnet (`56`). Teams building privacy-preserving treasury tools on BNB Chain currently have to wire up custom `ViemRPCInteractor` instances, verify contract bytecodes manually, and test Poseidon note derivations without a unified diagnostic surface.

PoolDesk provides:

1. **BNB Chain Mainnet (`56`) Deployment Adapter (`src/engine/bnbDeployment.ts`)** wrapping `ViemRPCInteractor`, `createEvmPoolVaultInteractor`, and `ASPRegistryInteractor` over public BNB Chain RPCs with automatic fallback.
2. **Live Mainnet Telemetry:** Direct `eth_getCode`, `eth_getBalance`, `PoolVault.getCurrentCursor()`, and `ASPRegistry.getLatestAssociationSetData()` verification against BNB Chain Mainnet.
3. **Interactive 5-Flow SDK Workbench (`src/engine/sdkWorkbench.ts`):**
   - **Deposit & Keystore:** EIP-712 address-bound key derivation via `CryptoService.deriveKeysFromSignature()` and BN254 Poseidon precommitment/leaf hashing via `PoseidonHashService`.
   - **Shielded Transfer:** 1-in / 2-out UTXO note split with Poseidon nullifier derivation and strict value conservation checks.
   - **Compliant Withdrawal & Ragequit:** Relayer payout math via SDK `computeBatchFees()`, anchored to the live BNB Chain `ASPRegistry` root and IPFS CID, plus a zero-fee depositor-only ragequit path.
   - **Private Swap (`RelaySwaps`):** Route planning through BNB Chain `RelaySwaps` (`0xd0395c08DD8eA7671a7A65bDca8E473e8E8260a8`, 17,152 bytes live) with `WITHDRAW_SLIPPAGE_BPS` guards.
   - **Shielded Yield (`ppUSDT`) & Compliance Export:** Deterministic `ppUSDT` yield projection paired with a downloadable JSON selective-disclosure audit bundle.

## Verified BNB Chain Mainnet Contracts (Chain ID 56)

| Contract | Address | Verified Bytecode | Role |
|---|---|---:|---|
| `PoolVault` | `0x0Eb42804BF897662aF851370eaeAdcDBEC1b97ed` | 141 B (proxy) | Shielded UTXO Merkle tree & custody vault |
| `Entrypoint` | `0xca1e072236D231130059eeA6Bfceb7F4e9a1F0C3` | 141 B (proxy) | Deposit router & vetting fee gate |
| `Keystore` | `0x6E463391c79b7e1A88eF26E0B023f9A6C9938a71` | 141 B (proxy) | Revocable viewing-key registry |
| `ASPRegistry` | `0x259C0BEa1d783c202509BD3b2688d23b8AEf58B0` | 141 B (proxy) | Live ASP Merkle root & IPFS CID oracle |
| `AccessRouter` | `0x40a6bC296D87f71Ab31Ca3Bfb50513441fBD5160` | 1,346 B | Protocol module access control |
| `PrivacyPoolRelay` | `0x01a8Fa4dbb60187aD8d3c3d08E7Fb8C14198A461` | 6,697 B | Gasless relayer settlement |
| `RelaySwaps` | `0xd0395c08DD8eA7671a7A65bDca8E473e8E8260a8` | 17,152 B | BNB Chain shielded withdraw-and-swap router |

## Run Locally & Test

```bash
npm install
npm test        # Runs 7 live BNB Chain Mainnet + SDK integration tests
npm run build   # Type-checks and produces dist/
npm run dev     # Starts local Vite server
```

## Threat Model & Real vs. Simulated Scope

See [THREAT_MODEL.md](./THREAT_MODEL.md) for ASP censorship vs. zero-fee ragequit guarantees, UTXO value conservation, viewing-key boundaries, and relayer trust assumptions.

| Component | Status | Verification |
| --- | --- | --- |
| Live BNB Chain Mainnet (`56`) verification of all 7 Privacy Pools v2 contracts + live `ASPRegistry` root/IPFS CID | **Live RPC** | `test/sdkWorkbench.test.mjs` |
| `@0xbow/privacy-pools-v2-sdk@1.1.0` EIP-712 key derivation & BN254 Poseidon commitments/nullifiers | **Real SDK** | `src/engine/sdkWorkbench.ts` |
| `contracts/PoolDeskComplianceAnchor.sol` (anchors ASP root + compliance bundle digest + commitment leaf) | **Live & Verified on BSC Testnet** (`solc 0.8.24`, `exact_match` on Sourcify) | [`0xFEeF20C0...831A`](https://testnet.bscscan.com/address/0xFEeF20C0282cA970fa8361F606Eda23F0607831A) ([Deploy Tx](https://testnet.bscscan.com/tx/0x096d57cf4fdd5fa4af27ec7be7a84afb9a2240c003bb2af493428ec0c18f2225), Block `#149,895,276`, [`deployments/bsc-testnet.json`](deployments/bsc-testnet.json)) |
| BSC Testnet (`chainId 97`) E2E flow (`anchorComplianceBundle`, `verifyComplianceBundle`, 2 negative checks) | **Live On-Chain** | [Anchor Tx](https://testnet.bscscan.com/tx/0x1c84feb29d98a52273fa86bee99df243dd566c4ed85868ae85e30e8b33d039c5) (Block `#149,895,289`) |
| `ppUSDT` Tab 5 yield accrual & full Groth16 browser `.zkey` proving | **Explicitly labeled projection / external IPFS circuit boundary** | Documented in [THREAT_MODEL.md](./THREAT_MODEL.md) |

## License

MIT
