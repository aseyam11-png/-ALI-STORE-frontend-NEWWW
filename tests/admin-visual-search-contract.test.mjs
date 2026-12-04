import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const header = await readFile("src/components/layout/Header.tsx", "utf8");
const homeSearch = await readFile(
  "src/components/commerce/HomeSearchBar.tsx",
  "utf8",
);
const adminShell = await readFile(
  "src/components/layout/AdminShell.tsx",
  "utf8",
);
const adminPage = await readFile(
  "src/app/(admin)/admin/products/visual-search/page.tsx",
  "utf8",
);
const publicRoute = await readFile(
  "src/app/(shop)/shop/visual-search/page.tsx",
  "utf8",
);
const homeHero = await readFile("src/components/commerce/HomeHero.tsx", "utf8");
const globalNavigation = await readFile(
  "src/components/navigation/GlobalNavigation.tsx",
  "utf8",
);
const footer = await readFile("src/components/layout/Footer.tsx", "utf8");
const mobileNavigation = await readFile(
  "src/components/navigation/MobileStoreBar.tsx",
  "utf8",
);
const visualSearch = await readFile(
  "src/components/search/VisualSearch.tsx",
  "utf8",
);

test("customer-facing search remains text autocomplete without image-search entry points", () => {
  assert.match(header, /SmartAutocomplete/);
  assert.doesNotMatch(
    header,
    /\/shop\/visual-search|البحث بالصور|البحث بصورة|Camera/,
  );
  assert.match(homeSearch, /SmartAutocomplete/);
  assert.match(homeSearch, /search_mode: "text"/);
  assert.doesNotMatch(
    homeSearch,
    /VisualSearch|imageSearch|Camera|Dialog|\/shop\/visual-search/,
  );
  for (const customerSurface of [
    homeHero,
    globalNavigation,
    footer,
    mobileNavigation,
  ]) {
    assert.doesNotMatch(
      customerSurface,
      /\/shop\/visual-search|البحث بالصور|بحث بالصورة|البحث بصورة|Camera/,
    );
  }
});

test("visual search is discoverable only from the guarded admin navigation and page", () => {
  assert.match(adminShell, /href: "\/admin\/products\/visual-search"/);
  assert.match(adminPage, /<AdminShell>/);
  assert.match(adminPage, /<VisualSearch \/>/);
  assert.match(adminPage, /لحسابات الإدارة فقط/);
});

test("the old storefront visual-search URL redirects back to normal products", () => {
  assert.match(publicRoute, /redirect\("\/shop\/products"\)/);
  assert.doesNotMatch(publicRoute, /<VisualSearch/);
});

test("visual-search results remain inside product administration", () => {
  assert.match(visualSearch, /href=\{`\/admin\/products\//);
  assert.doesNotMatch(visualSearch, /href=\{`\/shop\/products\//);
});
