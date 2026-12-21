import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // CLAUDE.md is this project's only agent-instructions file, and stack upgrades go through an
  // ADR, so don't let `next dev` write AGENTS.md or upgrade prompts.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
};

export default nextConfig;
