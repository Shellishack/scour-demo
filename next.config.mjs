export default {
  devIndicators: false,
  poweredByHeader: false,
  async rewrites() {
    return {
      fallback: [
        { source: '/market/items.json', destination: '/market-sample.json' },
      ],
    }
  },
}
