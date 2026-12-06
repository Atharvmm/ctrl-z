import { createPublicClient, http } from "viem";
import { mainnet, sepolia } from "viem/chains";
import { normalize } from "viem/ens";

const KEYS = [
  "description",
  "agent.endpoint",
  "agent.capabilities",
  "agent.payment.chain",
  "agent.payment.address",
  "agent.version",
  "agent.fee.bps",
  "agent-context",
  "agent-endpoint[a2a]",
  "agent-endpoint[web]",
] as const;

function client() {
  const chainId = Number(process.env.NEXT_PUBLIC_ENS_CHAIN_ID || 1);
  const chain = chainId === 11155111 ? sepolia : mainnet;
  return {
    chainId,
    publicClient: createPublicClient({
      chain,
      transport: http(process.env.NEXT_PUBLIC_ENS_RPC_URL || "https://ethereum.publicnode.com"),
    }),
  };
}

/** Reads agent text records through the ENS Universal Resolver. Missing names return nulls. */
export async function readAgentRecords(name: string) {
  const { chainId, publicClient } = client();
  const normalized = normalize(name);
  const records: Record<string, string | null> = {};
  for (const key of KEYS) {
    records[key] = await publicClient.getEnsText({ name: normalized, key });
  }
  return { name: normalized, chainId, records };
}
