"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { SmartAutocomplete } from "@/components/search/SmartAutocomplete";
import { trackEvent } from "@/lib/ux/analytics";

// Customer-facing search remains text-only. Visual search is an admin tool
// and is intentionally not mounted from any storefront search component.
export function HomeSearchBar({
  className = "",
}: {
  className?: string;
}) {
  const router = useRouter();
  const [value, setValue] = useState("");

  const submit = (submittedQuery = value) => {
    const query = submittedQuery.trim();

    if (query) {
      trackEvent("search", {
        search_term: query,
        search_mode: "text",
      });
    }

    router.push(
      query
        ? `/shop/products?q=${encodeURIComponent(query)}`
        : "/shop/products",
    );
  };

  return (
    <div className={className}>
      <SmartAutocomplete
        value={value}
        onChange={setValue}
        onSubmit={submit}
        className="w-full"
      />
    </div>
  );
}
