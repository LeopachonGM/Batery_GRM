import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["ssh2", "mongodb", "ws"],
};

export default nextConfig;
