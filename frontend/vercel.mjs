// Vercel evaluates this at build time. The browser always calls /api on its own origin.
const value = process.env.RENDER_API_ORIGIN?.trim();
if (!value || !URL.canParse(value)) {
  throw new Error("Set RENDER_API_ORIGIN to the HTTPS origin of your Render web service.");
}
const api = new URL(value);
if (api.protocol !== "https:" || api.href !== api.origin + "/") {
  throw new Error("RENDER_API_ORIGIN must be an HTTPS origin without credentials, paths or queries.");
}

export const config = {
  framework: "vite",
  installCommand: "npm ci",
  buildCommand: "npm run build",
  outputDirectory: "dist",
  rewrites: [
    { source: "/api/:path*", destination: api.origin + "/api/:path*" },
  ],
};
