import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ethers } from 'ethers';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DEPLOY_FILE = path.join(ROOT, 'deployments', 'bsc-testnet.json');
const ARTIFACT_FILE = path.join(ROOT, 'artifacts', 'PoolDeskComplianceAnchor.json');

const BSC_TESTNET_RPCS = [
  process.env.BSC_TESTNET_RPC,
  'https://bsc-testnet-rpc.publicnode.com',
  'https://data-seed-prebsc-1-s1.bnbchain.org:8545',
].filter(Boolean);

async function connectRpc() {
  for (const url of BSC_TESTNET_RPCS) {
    try {
      const provider = new ethers.JsonRpcProvider(url, 97, { staticNetwork: true });
      await provider.getBlockNumber();
      return { provider, url };
    } catch {}
  }
  throw new Error('No reachable BSC Testnet RPC');
}

async function main() {
  const pk = process.env.DEPLOYER_PRIVATE_KEY;
  if (!pk) throw new Error('Missing DEPLOYER_PRIVATE_KEY');
  if (!fs.existsSync(DEPLOY_FILE)) throw new Error('Run deploy:testnet first');

  const deployment = JSON.parse(fs.readFileSync(DEPLOY_FILE, 'utf8'));
  const artifact = JSON.parse(fs.readFileSync(ARTIFACT_FILE, 'utf8'));
  const { provider } = await connectRpc();
  const wallet = new ethers.Wallet(pk, provider);
  const anchor = new ethers.Contract(deployment.address, artifact.abi, wallet);

  const auditId = ethers.id(`pooldesk-e2e-${Date.now()}`);
  const aspRoot = ethers.id('asp-root-bnb-mainnet-snapshot');
  const bundleDigest = ethers.id('pputsdt-selective-disclosure-bundle');
  const leaf = ethers.id('bn254-poseidon-commitment-leaf');

  // Negative check #1: zero ASP root must revert
  let rejectedZeroAsp = false;
  try {
    await anchor.anchorComplianceBundle.staticCall(auditId, ethers.ZeroHash, bundleDigest, leaf, 2);
  } catch {
    rejectedZeroAsp = true;
  }

  const anchorTx = await anchor.anchorComplianceBundle(auditId, aspRoot, bundleDigest, leaf, 2);
  const anchorReceipt = await anchorTx.wait(1);
  const verified = await anchor.verifyComplianceBundle(auditId, aspRoot, bundleDigest);

  // Negative check #2: duplicate auditId must revert
  let rejectedDuplicateAudit = false;
  try {
    await anchor.anchorComplianceBundle.staticCall(auditId, aspRoot, bundleDigest, leaf, 2);
  } catch {
    rejectedDuplicateAudit = true;
  }

  console.log(JSON.stringify({
    anchor: deployment.address,
    auditId,
    anchorTx: `https://testnet.bscscan.com/tx/${anchorTx.hash}`,
    anchorBlock: anchorReceipt.blockNumber,
    checks: { rejectedZeroAsp, verified, rejectedDuplicateAudit },
    remainingDeployerTbnb: ethers.formatEther(await provider.getBalance(wallet.address)),
  }, null, 2));
}

main().catch((err) => {
  console.error('E2E error:', err.message);
  process.exit(1);
});
