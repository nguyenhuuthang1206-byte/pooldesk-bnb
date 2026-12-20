import { createPublicClient, fallback, http, type Address, type PublicClient } from 'viem';
import { bsc } from 'viem/chains';
import {
  ASPRegistryInteractor,
  ViemRPCInteractor,
  createEvmPoolVaultInteractor,
} from '@0xbow/privacy-pools-v2-sdk';

export const BNB_CHAIN_ID = 56 as const;

export const BNB_RPC_URLS = [
  'https://bsc-dataseed.binance.org/',
  'https://bsc-dataseed1.defibit.io/',
  'https://bsc-dataseed1.ninicoin.io/',
] as const;

export interface ContractDescriptor {
  key:
    | 'poolVault'
    | 'entrypoint'
    | 'keystore'
    | 'aspRegistry'
    | 'accessRouter'
    | 'privacyPoolRelay'
    | 'relaySwaps';
  name: string;
  address: Address;
  role: string;
}

/**
 * Deterministic Privacy Pools v2 deployments verified live on BNB Chain Mainnet (Chain ID 56).
 */
export const BNB_PRIVACY_POOLS_CONTRACTS: readonly ContractDescriptor[] = [
  {
    key: 'poolVault',
    name: 'PoolVault',
    address: '0x0Eb42804BF897662aF851370eaeAdcDBEC1b97ed',
    role: 'Shielded UTXO Merkle tree, nullifier registry & custody vault',
  },
  {
    key: 'entrypoint',
    name: 'Entrypoint',
    address: '0xca1e072236D231130059eeA6Bfceb7F4e9a1F0C3',
    role: 'Deposit router, vetting fee gate & ASP pre-screening entry',
  },
  {
    key: 'keystore',
    name: 'Keystore',
    address: '0x6E463391c79b7e1A88eF26E0B023f9A6C9938a71',
    role: 'On-chain revocable viewing-key registry & rotation anchor',
  },
  {
    key: 'aspRegistry',
    name: 'ASPRegistry',
    address: '0x259C0BEa1d783c202509BD3b2688d23b8AEf58B0',
    role: 'Association Set Provider root & IPFS compliance CID oracle',
  },
  {
    key: 'accessRouter',
    name: 'AccessRouter',
    address: '0x40a6bC296D87f71Ab31Ca3Bfb50513441fBD5160',
    role: 'Protocol permission & module access coordinator',
  },
  {
    key: 'privacyPoolRelay',
    name: 'PrivacyPoolRelay',
    address: '0x01a8Fa4dbb60187aD8d3c3d08E7Fb8C14198A461',
    role: 'Gasless relayer settlement & batch withdrawal payout router',
  },
  {
    key: 'relaySwaps',
    name: 'RelaySwaps',
    address: '0xd0395c08DD8eA7671a7A65bDca8E473e8E8260a8',
    role: 'BNB Chain shielded swap execution router (withdraw-and-swap)',
  },
] as const;

export const BNB_ADDRESS_MAP = Object.fromEntries(
  BNB_PRIVACY_POOLS_CONTRACTS.map((c) => [c.key, c.address]),
) as Record<ContractDescriptor['key'], Address>;

export interface SupportedAsset {
  symbol: 'BNB' | 'FDUSD' | 'USDT' | 'ppUSDT';
  name: string;
  address: Address;
  decimals: number;
  refUsdPrice: number;
  isNative: boolean;
  isYieldShare: boolean;
  vettingFeeBps: number;
}

export const BNB_SUPPORTED_ASSETS: readonly SupportedAsset[] = [
  {
    symbol: 'BNB',
    name: 'Native BNB',
    address: '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE',
    decimals: 18,
    refUsdPrice: 640,
    isNative: true,
    isYieldShare: false,
    vettingFeeBps: 10,
  },
  {
    symbol: 'FDUSD',
    name: 'First Digital USD (BEP-20)',
    address: '0xc5f0f7b66764F6ec8C8Dff7BA683102295E16409',
    decimals: 18,
    refUsdPrice: 1.0,
    isNative: false,
    isYieldShare: false,
    vettingFeeBps: 10,
  },
  {
    symbol: 'USDT',
    name: 'Tether USD (BEP-20)',
    address: '0x55d398326f99059fF775485246999027B3197955',
    decimals: 18,
    refUsdPrice: 1.0,
    isNative: false,
    isYieldShare: false,
    vettingFeeBps: 10,
  },
  {
    symbol: 'ppUSDT',
    name: 'Privacy Pools Yield USDT Share',
    address: '0x55d398326f99059fF775485246999027B3197955',
    decimals: 18,
    refUsdPrice: 1.0,
    isNative: false,
    isYieldShare: true,
    vettingFeeBps: 10,
  },
] as const;

export function createBnbPublicClient(rpcUrls: readonly string[] = BNB_RPC_URLS): PublicClient {
  return createPublicClient({
    chain: bsc,
    transport: fallback(rpcUrls.map((url) => http(url, { timeout: 10_000 }))),
  });
}

export function createBnbSdkInteractors(rpcUrls: readonly string[] = BNB_RPC_URLS) {
  const publicClient = createBnbPublicClient(rpcUrls);
  const rpcInteractor = new ViemRPCInteractor({
    publicClient: publicClient as unknown as ConstructorParameters<
      typeof ViemRPCInteractor
    >[0]['publicClient'],
  });
  const poolVault = createEvmPoolVaultInteractor({
    contractAddress: BNB_ADDRESS_MAP.poolVault,
    rpcInteractor,
  });
  const aspRegistry = new ASPRegistryInteractor({
    contractAddress: BNB_ADDRESS_MAP.aspRegistry,
    rpcInteractor,
  });
  return { publicClient, rpcInteractor, poolVault, aspRegistry };
}
