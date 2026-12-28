const API = process.env.API_URL || "http://127.0.0.1:8100";

const headers = (frame) => [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: frame ? "SAMEORIGIN" : "DENY" },
  { key: "Referrer-Policy", value: "same-origin" },
  { key: "Content-Security-Policy", value: `frame-ancestors ${frame ? "'self'" : "'none'"}; object-src 'none'; base-uri 'self'; form-action 'self'` },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
];

export default {
  poweredByHeader: false,
  output: "standalone",
  async rewrites() {
    return [
      { source: "/api/:path*", destination: `${API}/api/:path*` },
      { source: "/sanctum/:path*", destination: `${API}/sanctum/:path*` },
    ];
  },
  async headers() {
    return [
      // Nothing may be framed, except that our own print pages load in a hidden frame of this site to print straight away.
      { source: "/((?!print/).*)", headers: headers(false) },
      { source: "/print/:path*", headers: headers(true) },
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
    ];
  },
};
