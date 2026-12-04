import { redirect } from "next/navigation";

export default function AskAliRedirectPage(): never {
  // Preserve old bookmarks while removing the customer-facing AI assistant.
  redirect("/shop/products");
}
