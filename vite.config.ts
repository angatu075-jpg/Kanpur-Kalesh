export default { build: { rollupOptions: { output: { manualChunks: { three: ['three'] } } } }, server: { proxy: { '/ws': { target: 'ws://localhost:3001', ws: true } } } };
