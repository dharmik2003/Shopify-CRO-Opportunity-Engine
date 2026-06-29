/** @type {import('next').NextConfig} */
const nextConfig = {
  // The Mistral SDK ships as pure ESM; transpiling it keeps the route handler
  // import working across Next's server build.
  transpilePackages: ["@mistralai/mistralai"],
};

export default nextConfig;
