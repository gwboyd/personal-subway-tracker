let userConfig = undefined
try {
  // try to import ESM first
  userConfig = await import('./v0-user-next.config.mjs')
} catch (e) {
  try {
    // fallback to CJS import
    userConfig = await import("./v0-user-next.config");
  } catch (innerError) {
    // ignore error
  }
}

/** @type {import('next').NextConfig} */
import withPWA from 'next-pwa'
import runtimeCaching from 'next-pwa/cache.js'
const nextConfig = {
  devIndicators: false,
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: {
    unoptimized: true,
  },
  experimental: {
    webpackBuildWorker: true,
    parallelServerBuildTraces: true,
    parallelServerCompiles: true,
  },
}

if (userConfig) {
  // ESM imports will have a "default" property
  const config = userConfig.default || userConfig

  for (const key in config) {
    if (
      typeof nextConfig[key] === 'object' &&
      !Array.isArray(nextConfig[key])
    ) {
      nextConfig[key] = {
        ...nextConfig[key],
        ...config[key],
      }
    } else {
      nextConfig[key] = config[key]
    }
  }
}

// Export the Next.js config wrapped with PWA support
const pwaOptions = {
  dest: 'public',
  // next-pwa injects registration into the Pages Router entry. The App
  // Router registers the generated worker in the root layout instead.
  register: false,
  // The static home shell is the same for every rider and station. Session
  // data and train times are fetched separately and never precached.
  dynamicStartUrl: false,
  ignoreURLParametersMatching: [/^station$/, /^direction$/],
  // Next emits this server-side manifest but does not serve it over HTTP.
  // One 404 in the precache rejects the entire service worker installation.
  buildExcludes: [/^app-build-manifest\.json$/],
  skipWaiting: true,
  // Reconnecting in a tunnel should refresh predictions, not discard edits.
  reloadOnOnline: false,
  publicExcludes: ['!noprecache/**/*', '!placeholder*', '!subway_icon.png'],
  // Disable service worker in development to avoid repeated generation and reload loops
  disable: process.env.NODE_ENV === 'development',
  // Never replay cached departure predictions or another session's stations.
  runtimeCaching: [
    {
      urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/api/'),
      handler: 'NetworkOnly',
    },
    ...runtimeCaching,
  ],
}

export default withPWA(pwaOptions)(nextConfig)
