import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  serverExternalPackages: ["mssql"],
  turbopack: { root: __dirname },
};

export default nextConfig;
