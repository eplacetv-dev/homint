/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // שרת עצמאי לקונטיינר בלבד (ה-Dockerfile מגדיר NEXT_OUTPUT=standalone). במחשב המקומי: npm run build + npm start רגילים.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};

export default nextConfig;
