import { defineConfig } from "vite";

/** Use IPv4 loopback — on Windows `localhost` may resolve to ::1 while Node listens on IPv4 only, breaking the proxy and returning non-JSON error HTML. */
const API_ORIGIN = process.env.VITE_DEV_API_ORIGIN ?? "http://127.0.0.1:4000";

const apiProxy = {
  "/api": {
    target: API_ORIGIN,
    changeOrigin: true,
    rewrite: (p) => p.replace(/^\/api/, "")
  }
};

export default defineConfig({
  server: {
    proxy: apiProxy
  },
  preview: {
    proxy: apiProxy
  }
});
