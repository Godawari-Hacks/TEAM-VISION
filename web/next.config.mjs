import { fileURLToPath } from "node:url";

/** The site is built into plain files in "out". server.py serves them together with the API. */
export default {
  output: "export",
  images: { unoptimized: true },
  reactStrictMode: true,
  poweredByHeader: false,
  turbopack: { root: fileURLToPath(new URL(".", import.meta.url)) },
};
