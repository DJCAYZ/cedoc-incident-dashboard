import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      // Allow Server Actions from VS Code dev tunnel and localhost
      allowedOrigins: [
        "localhost:3000",
        "*.asse.devtunnels.ms",
        "dnhv8f7h-3000.asse.devtunnels.ms",
      ],
    },
  },
};

export default nextConfig;
