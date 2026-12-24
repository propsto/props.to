import { vercelPreviewEnvVars } from "@propsto/constants/other";
import { type NextConfig } from "next";

export default {
  // The agent docs are written by hand; keep `next dev` from adding its block.
  agentRules: false,
  env: {
    ...vercelPreviewEnvVars,
  },
  experimental: {
    optimizePackageImports: ["lucide-react", "@radix-ui/react-icons"],
    serverActions: {},
  },
} satisfies NextConfig;
