import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  // Monorepo: trace files from the repo root so server.js lands at apps/pda/server.js
  outputFileTracingRoot: path.join(__dirname, "../../"),
  transpilePackages: ["@pzh/api-client"],
  reactStrictMode: true,
  poweredByHeader: false,
};

export default nextConfig;
