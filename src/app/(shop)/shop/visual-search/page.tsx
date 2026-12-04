import { redirect } from "next/navigation";

export default function VisualSearchRedirectPage(): never {
  // Visual search is an administrator capability, not a storefront feature.
  // Keep the old URL non-breaking while removing the customer-facing tool.
  redirect("/shop/products");
}
