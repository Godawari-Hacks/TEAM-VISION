// The scam rules live in extension/rules.js, because the browser extension cannot import modules.
// This makes a copy with exports for the website, so both always use the same rules.
import { readFileSync, writeFileSync } from "node:fs";

const source = readFileSync(new URL("../../extension/rules.js", import.meta.url), "utf8");
const names = [...source.matchAll(/^(?:const|function) (\w+)/gm)].map(([, name]) => name);
writeFileSync(
  new URL("../lib/rules.js", import.meta.url),
  `// Made by scripts/copy-rules.mjs. Change extension/rules.js instead.\n${source}\nexport { ${names.join(", ")} };\n`
);
console.log(`Copied ${names.length} rules and helpers from the extension.`);
