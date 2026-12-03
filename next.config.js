/** The shop front is the static app in public/ (index.html + app.js). Next.js only adds the /api routes. */
module.exports = {
  reactStrictMode: true,
  poweredByHeader: false,
  async rewrites() { return { beforeFiles: [{ source: '/', destination: '/index.html' }] }; },
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' }
      ]
    }];
  },
  experimental: {
    serverComponentsExternalPackages: ['@resvg/resvg-js'],
    /* files the API reads from disk at runtime: caption fonts for print files, and the house-style examples for drawing */
    outputFileTracingIncludes: { '/api/**/*': ['./node_modules/@fontsource/*/files/*-latin-*-normal.woff', './public/examples/*.svg'] }
  }
};
