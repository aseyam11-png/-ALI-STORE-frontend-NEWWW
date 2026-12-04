import { readFileSync } from "node:fs";

const files = [
  "src/app/(admin)/admin/products/visual-search/page.tsx",
  "src/components/commerce/HomeHero.tsx",
  "src/components/commerce/HomeSearchBar.tsx",
  "src/components/layout/AdminShell.tsx",
  "src/components/layout/Header.tsx",
  "src/components/search/VisualSearch.tsx",
  "tests/admin-commerce-contract.test.mjs",
  "tests/admin-visual-search-contract.test.mjs",
  "tests/frontend-experience-contract.test.mjs",
  "tests/frontend-release-gate.test.mjs",
  "tests/ui-ux-premium-v3.test.mjs",
  "scripts/emit-prettier-formatted-files.mjs",
];

for (const file of files) {
  process.stdout.write("FORMATTED_FILE_BEGIN:" + file + "\n");
  process.stdout.write(readFileSync(file).toString("base64") + "\n");
  process.stdout.write("FORMATTED_FILE_END:" + file + "\n");
}
