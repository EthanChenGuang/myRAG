/** @type {import('next').NextConfig} */
// Dynamically include remote image hosts used in production (Supabase storage, custom logos)
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
let supabaseHost = null;
try {
  if (SUPABASE_URL) supabaseHost = new URL(SUPABASE_URL).hostname;
} catch { }

function parseHost(url) {
  try { return url ? new URL(url).hostname : null; } catch { return null; }
}
const headerLogoHost = parseHost(process.env.NEXT_PUBLIC_HEADER_LOGO_URL);
const aiLogoHost = parseHost(process.env.NEXT_PUBLIC_AI_RESPONSE_LOGO_URL);

const remotePatterns = [
  { protocol: 'https', hostname: 'replicate.delivery', port: '', pathname: '/xezq/**' },
];
if (supabaseHost) {
  remotePatterns.push({ protocol: 'https', hostname: supabaseHost, port: '', pathname: '/storage/v1/object/public/**' });
}
if (headerLogoHost) {
  remotePatterns.push({ protocol: 'https', hostname: headerLogoHost, port: '', pathname: '/**' });
}
if (aiLogoHost) {
  remotePatterns.push({ protocol: 'https', hostname: aiLogoHost, port: '', pathname: '/**' });
}

const nextConfig = {
  // React Compiler is now a top-level option in Next.js 16
  reactCompiler: true,
  turbopack: {
    root: __dirname,
  },
  // tiktoken loads tiktoken_bg.wasm from its own package directory; bundled, the file is missing at runtime
  // LangChain carries its own zod 4 and openai 7; kept out of the bundle so they never meet the app's zod 3
  serverExternalPackages: ['tiktoken', '@langchain/core', '@langchain/classic', '@langchain/openai', 'langsmith'],
  // Read at runtime with readFileSync from fixed paths (tuning-params, feedback-loop/config, lang/confidence)
  outputFileTracingIncludes: {
    '/**/*': [
      './eval/config/dup-cluster-params.json',
      './config/rag/feedback-mining.json',
      './eval/config/language-confidence-calibration.json',
    ],
  },
  experimental: {
    serverActions: {
      allowedOrigins: ["localhost:3000"]
    }
  },
  // Note: eslint.ignoreDuringBuilds removed (deprecated in Next.js 16)
  // Configure ESLint ignoring via .eslintrc or eslint.config.js instead
  // Allow cross-origin requests from ngrok for development
  allowedDevOrigins: ["b5c771ad2e29.ngrok-free.app"],
  typescript: {
    // Type errors fail the build
    ignoreBuildErrors: false,
  },
  images: {
    remotePatterns,
    dangerouslyAllowSVG: true,
    contentDispositionType: 'attachment',
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
  },
};

module.exports = nextConfig; 
