import type { NextConfig } from "next";
import withBundleAnalyzer from "@next/bundle-analyzer";
import { withSentryConfig } from "@sentry/nextjs";

const analyzer = withBundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
});

const isDev = process.env.NODE_ENV === "development";

const nextConfig: NextConfig = {
  // Image optimization
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**.supabase.co",
      },
    ],
    formats: ["image/avif", "image/webp"],
  },

  // Keep heavy server-only packages out of the bundle
  serverExternalPackages: ["nodemailer"],

  // Production security headers
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-DNS-Prefetch-Control", value: "on" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), interest-cohort=()",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains; preload",
          },
        ],
      },
      {
        source: "/api/(.*)",
        headers: [
          { key: "Cache-Control", value: "no-store, max-age=0" },
        ],
      },
      {
        source: "/_next/static/(.*)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },

  // Turbopack config (required for Next.js 16)
  turbopack: {
    // Avoid nested-workspace root resolution issues in local/dev environments.
    root: process.cwd(),
  },

  experimental: {
    // Let Turbopack infer side-effect-free modules for better tree-shaking
    turbopackInferModuleSideEffects: true,
    // Reduce client bundle size by rewriting package imports to per-file modules.
    optimizePackageImports: ["lucide-react", "recharts", "date-fns"],
  },

  // Powered-by header disabled
  poweredByHeader: false,

  // Strict mode for React
  reactStrictMode: true,
};

// In development, skip Sentry wrapping entirely to save ~2-3 GB memory
// and reduce compile times by 50-70%.
const configWithAnalyzer = analyzer(nextConfig);

export default isDev
  ? configWithAnalyzer
  : withSentryConfig(configWithAnalyzer, {
      // Suppress source map upload warnings when SENTRY_AUTH_TOKEN is not set
      silent: !process.env.SENTRY_AUTH_TOKEN,

      // Upload source maps for better stack traces
      org: process.env.SENTRY_ORG,
      project: process.env.SENTRY_PROJECT,

      // Tree-shake Sentry debug logs in production
      // (disableLogger is deprecated — this is the replacement)
      bundleSizeOptimizations: {
        excludeDebugStatements: true,
        excludeReplayIframe: true,
        excludeReplayShadowDom: true,
      },
    });
