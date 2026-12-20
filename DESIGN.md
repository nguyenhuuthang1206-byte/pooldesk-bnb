# PoolDesk — Design System & UI/UX Specification

**Product:** PoolDesk — Compliant Shielded Treasury & SDK Workbench for Privacy Pools v2 on BNB Chain  
**Target Track:** BNB Privacy Hackathon — Privacy Pools v2 Track ($2,500)  
**Design Context:** Context B (Warm Neutral Engineering Surface — disciplined hierarchy, zero AI slop)  
**Reference Systems:** `boardui.com` (dashboard density & tabular telemetry), `one.design` & `horizonx.so` (typographic discipline), `affectui.com` (purposeful micro-states). All visual tokens strictly follow the locked palette below.

---

## 1. Color Tokens (Locked)

| Role | Light Mode | Dark Mode | Usage Rule |
|---|---|---|---|
| Canvas background | `#F3F0EA` | `#1F1E1D` | 90–95% of viewport surface |
| Elevated surface / Card | `#ECE9E2` | `#2A2826` | Max 2 nesting levels; crisp 1px border |
| Primary text | `#1F1E1D` | `#ECE9E2` | WCAG AAA ≥ 7:1 contrast |
| Secondary / muted text | `#6B665E` | `#A9A59C` | WCAG AA ≥ 4.5:1 contrast |
| Hairline border | `#D8D4CC` | `#3A3733` | ≥ 3:1 UI boundary contrast |
| Primary accent (Terracotta) | `#B5562F` (white text) | `#D98A6C` (dark text) | < 3% screen area — primary CTA & active tab only |
| Status: PASS / Verified | `#2A7349` | `#4CAF7A` | Always paired with explicit label (`LIVE`, `VERIFIED`, `PASS`) |
| Status: WARN / Pending | `#8F5E12` | `#D49B38` | Always paired with explicit label (`PENDING`, `REVIEW`) |
| Status: FAIL / Error | `#C62828` | `#E55353` | Always paired with explicit label (`ERROR`, `REJECTED`) |

**Strict Prohibitions:**
- Zero purple/cyan/neon gradients, zero glassmorphism (`backdrop-filter`), zero drop-shadow stacks.
- Zero emoji bullet points, zero identical 3-card generic marketing grids, zero fabricated metrics.

---

## 2. Typography & Spacing Scale

- **UI Sans:** `Be Vietnam Pro`, system-ui, sans-serif (weights `400`, `600` only)
- **Data / Addresses / Proofs / Hashes:** `JetBrains Mono`, monospace (`font-variant-numeric: tabular-nums`)
- **Type Scale:** `12 · 14 · 16 · 20 · 25 · 31 · 39 px`
- **Spacing Rhythm:** `4 · 8 · 12 · 16 · 24 · 32 · 48 · 64 px`
- **Border Radius:** `6 px` (controls, badges, inputs) · `10 px` (cards, panels)
- **Touch / Click Targets:** `≥ 48 px` on mobile (`390 px`), `≥ 36 px` on desktop (`1440 px`)

---

## 3. Information Architecture & 12-Column Grid

1. **Top Command Bar (sticky, 56 px):**
   - Brand mark (`logo.svg`) + `PoolDesk` + `BNB Chain Mainnet (56)` badge
   - Live RPC telemetry pill (`Block #... · 7/7 Contracts Live` with real `bsc-dataseed.binance.org` status)
   - Theme toggle (`Light / Dark`) + `Refresh Live Chain` button
2. **Hero Conclusion Strip (Conclusion → Proof → Action):**
   - Left (8 cols): Concrete headline ("Compliant Shielded Operations on BNB Chain with `@0xbow/privacy-pools-v2-sdk`"), 1-sentence engineering summary, two primary actions (`Run Full 5-Flow SDK Proof`, `Inspect Live Contracts`).
   - Right (4 cols): Live On-Chain Verification Card showing real BNB Chain Mainnet block number, live bytecode sizes of the 7 deterministic Privacy Pools v2 contracts, and SDK version `@0xbow/privacy-pools-v2-sdk@1.1.0`.
3. **Interactive 5-Flow Workbench (Tabbed Single-Column Focus + Live Inspector Split 7/5):**
   - **Tab 1 — Deposit & Note Derivation:** Derive real deterministic master/viewing/spending keys & Poseidon commitments via `@0xbow/privacy-pools-v2-sdk` for BNB, FDUSD, or `ppUSDT`; inspect exact `Entrypoint.deposit()` calldata and commitment leaf hash.
   - **Tab 2 — Shielded Transfer & Note Split:** Construct a real 2-in/2-out shielded UTXO note split with nullifier derivation, fee breakdown, and encrypted note payload preview.
   - **Tab 3 — Compliant Withdrawal & ASP Proof:** Build a ragequit or ASP-approved withdrawal targeting `PrivacyPoolRelay` (`0x01a8Fa...8A461`) with Association Set Merkle inclusion verification and selective disclosure audit receipt.
   - **Tab 4 — Private Swap (`RelaySwaps`):** Configure BNB ↔ FDUSD / USDT private swap routing through `RelaySwaps` (`0xd0395c...60a8`) on BNB Chain with slippage guard and exact fee/output calculation.
   - **Tab 5 — Shielded Yield (`ppUSDT`) & Compliance Export:** Simulate `ppUSDT` yield accrual inside `PoolVault` (`0x0Eb428...97ed`), verify Association Set status against `ASPRegistry`, and export a verifiable JSON/Markdown Compliance Audit Bundle.
4. **Live BNB Chain Mainnet Contract Telemetry Table:**
   - All 7 deterministic Privacy Pools v2 contracts (`PoolVault`, `Entrypoint`, `Keystore`, `ASPRegistry`, `AccessRouter`, `PrivacyPoolRelay`, `RelaySwaps`) verified live via JSON-RPC `eth_getCode` + `eth_getBalance` + BscScan deep links.
5. **Architecture Flow Diagram (Clean Left-to-Right SVG, Zero Crossing Lines):**
   - User Keystore → `@0xbow/privacy-pools-v2-sdk` → Entrypoint / PoolVault / ASPRegistry → PrivacyPoolRelay / RelaySwaps → BNB Chain Mainnet (56).

---

## 4. Visual Audit Checklist (P0 → P3)

- **P0 (Release Blocker):** Zero layout overflow at `1440×900` and `390×844`; zero console errors; all buttons clickable; text contrast ≥ `4.5:1`.
- **P1 (Major):** Strictly locked tokens (no neon/gradient leakage); every status color paired with text; touch targets ≥ `48 px` on mobile.
- **P2 (Polish):** Grid alignment across 12 columns; ≤ 2 card nesting levels; spacing strictly from `4/8/12/16/24/32/48/64`.
- **P3 (Refinement):** Right-aligned tabular numerals, consistent decimal places, crisp 1px borders, zero AI-sounding copy.
