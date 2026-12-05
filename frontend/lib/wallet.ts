import { createConfig, http, injected } from "@wagmi/core";
import { sepolia } from "viem/chains";
import { hederaTestnet } from "./hedera";

export const wagmiConfig = createConfig({
  chains: [hederaTestnet, sepolia],
  connectors: [injected()],
  ssr: true,
  transports: {
    [hederaTestnet.id]: http(process.env.NEXT_PUBLIC_HEDERA_RPC_URL || "https://testnet.hashio.io/api"),
    [sepolia.id]: http(process.env.NEXT_PUBLIC_SEPOLIA_RPC_URL || "https://ethereum-sepolia-rpc.publicnode.com"),
  },
});
