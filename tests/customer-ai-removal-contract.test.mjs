import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";

async function read(path) {
  return readFile(path, "utf8");
}

async function exists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

test("customer storefront no longer exposes Ask Ali or AI product discovery", async () => {
  const header = await read("src/components/layout/Header.tsx");
  const home = await read("src/app/page.tsx");
  const legacyRoute = await read("src/app/(shop)/shop/ask-ali/page.tsx");

  assert.doesNotMatch(header, /\/shop\/ask-ali|اسأل علي|Sparkles/);
  assert.doesNotMatch(home, /AliAiPanel|AI Discovery|discoverWithAli/);
  assert.match(legacyRoute, /redirect\(["']\/shop\/products["']\)/);
  assert.doesNotMatch(legacyRoute, /AliAiPanel/);

  assert.equal(
    await exists("src/components/commerce/AliAiPanel.tsx"),
    false,
    "the customer AI panel must be removed",
  );
  assert.equal(
    await exists("src/features/ai/services/ask-ali.service.ts"),
    false,
    "the customer AI API client must be removed",
  );
});

test("ordinary product search and customer support remain available", async () => {
  const autocomplete = await read(
    "src/components/search/SmartAutocomplete.tsx",
  );
  const home = await read("src/app/page.tsx");
  const productDiscovery = await read(
    "src/components/commerce/ProductDiscovery.tsx",
  );
  const header = await read("src/components/layout/Header.tsx");

  assert.match(autocomplete, /getAutocompleteSuggestions/);
  assert.match(home, /<ProductDiscovery \/>/);
  assert.match(productDiscovery, /getProducts\(/);
  assert.match(header, /SmartAutocomplete/);
  assert.match(header, /\/shop\/products\?q=/);
  assert.match(header, /بحث بالاسم أو SKU أو القسم/);
  assert.match(header, /\/buyer\/support/);
});
