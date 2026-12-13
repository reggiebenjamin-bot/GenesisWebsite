import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /*
   * Development only: the dev server blocks its own assets for requests from
   * any origin but the one it started on, so a phone opening the site by the
   * machine's address on the network gets the page without the script that
   * makes it work. These are private network addresses, and the setting has
   * no effect on a production build.
   */
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.16.*.*", "*.local"],
  images: {
    formats: ["image/avif", "image/webp"],
    qualities: [75, 92],
  },
  /*
   * Live class sales page and thank-you page are static files in
   * public/classes. These rewrites serve each folder's index.html at its
   * clean path. Scoped to the class paths only.
   */
  async rewrites() {
    return [
      { source: "/classes", destination: "/classes/index.html" },
      { source: "/classes/ai-employees", destination: "/classes/ai-employees/index.html" },
      { source: "/classes/ai-employees/thank-you", destination: "/classes/ai-employees/thank-you/index.html" },
    ];
  },
  /*
   * The Genesis Ministry demo copies (public/ministry-demo/) show made up
   * churches. Each page there also carries a robots noindex meta, and
   * robots.txt leaves the folder crawlable so both can be read (app/robots.ts).
   */
  async headers() {
    return [
      {
        source: "/ministry-demo/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
  async redirects() {
    return [
      /* The assessment is now the free business check at /check. Permanent so
         search engines and old links follow it, and UTM params carry through. */
      { source: "/assessment", destination: "/check", statusCode: 301 },
      /* Public tool pages are retired. 301 tells search engines the move is permanent. */
      { source: "/mini", destination: "/pricing", statusCode: 301 },
      { source: "/mini/:path*", destination: "/pricing", statusCode: 301 },
      { source: "/tools", destination: "/pricing", statusCode: 301 },
      { source: "/tools/:path*", destination: "/pricing", statusCode: 301 },
      /* Pages renamed to drop broker/lender wording from the URL. Permanent so
         search engines and old links follow the neutral slugs. */
      { source: "/texas/lenders", destination: "/texas/funding-offices", statusCode: 301 },
      {
        source: "/blog/real-estate-brokerage-domain-ownership-expiration",
        destination: "/blog/real-estate-office-domain-ownership-expiration",
        statusCode: 301,
      },
      {
        source: "/blog/brokerage-client-data-security",
        destination: "/blog/real-estate-client-data-security",
        statusCode: 301,
      },
      /*
       * The Genesis Ministry demo is static files whose links are relative,
       * so a folder address (typed, or trimmed from a shared link) is sent to
       * the folder's index.html rather than served in place, where those links
       * would resolve one folder too high. Temporary: the demo may move.
       */
      { source: "/ministry-demo", destination: "/ministry-demo/index.html", permanent: false },
      { source: "/ministry-demo/platform", destination: "/ministry-demo/platform/index.html", permanent: false },
      {
        source: "/ministry-demo/templates/:look(bright-modern|bold-dark|classic-timeless|warm-community)",
        destination: "/ministry-demo/templates/:look/index.html",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
