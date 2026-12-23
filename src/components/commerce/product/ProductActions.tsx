"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  CheckCircle2,
  MessageCircle,
  Minus,
  Plus,
  ShoppingCart,
  Zap,
} from "lucide-react";

import { useCartStore } from "@/stores/cart-store";
import {
  addBackendCartItem,
  mapBackendCartToLocal,
} from "@/features/cart/services/cart-api.service";
import { useSession } from "@/features/auth/session";
import { formatCurrency } from "@/features/localization/services/currency.service";
import type {
  B2CProduct,
  B2CProductVariant,
} from "@/features/products/types/b2c-product.types";
import {
  getVariantPrice,
  getVariantStock,
} from "@/features/products/services/variant.utils";
import { useTranslation } from "@/lib/i18n/dictionary";
import { trackEcommerceEvent } from "@/lib/ux/analytics";
import {
  buildProductInquiryMessage,
  buildWhatsAppUrl,
} from "@/features/whatsapp/services/whatsapp-link.service";

interface ProductActionsProps {
  product: B2CProduct;
  selectedVariant?: B2CProductVariant;
}

export function ProductActions({
  product,
  selectedVariant,
}: ProductActionsProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const session = useSession();
  const addLocalItem = useCartStore((state) => state.addItem);
  const replaceItems = useCartStore((state) => state.replaceItems);

  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [inquiryError, setInquiryError] = useState("");

  const price = getVariantPrice(product, selectedVariant);
  const stock = getVariantStock(product, selectedVariant);
  const available = selectedVariant
    ? selectedVariant.available && stock > 0
    : product.stockStatus === "in_stock" || product.stockStatus === "low_stock";

  const subtotal = price * quantity;

  useEffect(() => {
    trackEcommerceEvent("view_item", {
      currency: product.currency,
      value: price,
      items: [
        {
          item_id: product.id,
          item_name: product.name,
          price,
          quantity: 1,
          item_category: product.category,
          item_brand: product.brand,
        },
      ],
    });
  }, [
    product.id,
    product.name,
    product.category,
    product.brand,
    product.currency,
    price,
  ]);

  const increase = () => {
    if (quantity < stock) {
      setQuantity((current) => current + 1);
      setMessage("");
    }
  };

  const decrease = () => {
    setQuantity((current) => Math.max(1, current - 1));
    setMessage("");
  };

  const addToCart = async (): Promise<boolean> => {
    if (!available || busy) return false;

    setBusy(true);
    setMessage("");

    try {
      const localLine = {
        productId: product.id,
        name: product.name,
        price,
        currency: product.currency,
        priceUnit: "unit",
        quantity,
        image: selectedVariant?.image ?? product.images[0]?.url,
        minOrderQuantity: 1,
        variantId: selectedVariant?.id,
        variantLabel: selectedVariant?.name
          ? `${selectedVariant.name}: ${selectedVariant.value}`
          : undefined,
      };

      if (session.status === "authenticated") {
        if (selectedVariant) {
          throw new Error(t("variantCartUnsupported"));
        }
        const numericId = Number(product.id);
        if (!Number.isInteger(numericId) || numericId < 1) {
          throw new Error(t("invalidProductId"));
        }

        const currentItems = useCartStore.getState().items;
        const backend = await addBackendCartItem(numericId, quantity);

        replaceItems(
          mapBackendCartToLocal(backend, [...currentItems, localLine]),
        );
      } else {
        addLocalItem(localLine);
      }

      setMessage(t("productAddedToCart"));
      trackEcommerceEvent("add_to_cart", {
        currency: product.currency,
        value: subtotal,
        items: [
          {
            item_id: product.id,
            item_name: product.name,
            price,
            quantity,
            item_category: product.category,
            item_brand: product.brand,
          },
        ],
      });
      return true;
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : t("unableToAddToCart"),
      );
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleBuyNow = async () => {
    if (await addToCart()) {
      router.push("/shop/checkout");
    }
  };

  const handleProductInquiry = () => {
    setInquiryError("");

    const productUrl = new URL(
      "/shop/products/" + encodeURIComponent(product.id),
      window.location.origin,
    ).toString();
    const rawImageUrl = selectedVariant?.image ?? product.images[0]?.url;
    let imageUrl: string | undefined;
    if (rawImageUrl) {
      try {
        const parsedImageUrl = new URL(rawImageUrl, window.location.origin);
        if (
          parsedImageUrl.protocol === "https:" ||
          parsedImageUrl.protocol === "http:"
        ) {
          imageUrl = parsedImageUrl.toString();
        }
      } catch {
        imageUrl = undefined;
      }
    }
    const variantLabel = selectedVariant
      ? selectedVariant.name + ": " + selectedVariant.value
      : undefined;

    const message = buildProductInquiryMessage({
      productName: product.name,
      productId: product.id,
      sku: product.sku || product.id,
      priceLabel: formatCurrency(price, product.currency),
      productUrl,
      imageUrl,
      variantLabel,
    });
    const whatsappUrl = buildWhatsAppUrl(
      process.env.NEXT_PUBLIC_WHATSAPP_BUSINESS_PHONE,
      message,
    );

    if (!whatsappUrl) {
      setInquiryError(
        "رقم WhatsApp الخاص بالمتجر غير مُعدّ بشكل صحيح حالياً. يرجى التواصل مع الإدارة.",
      );
      return;
    }

    window.open(whatsappUrl, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="mt-7 rounded-2xl border border-neutral-200 bg-surface p-5 shadow-sm sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-black text-foreground">{t("quantity")}</p>
          <p className="mt-1 text-xs text-neutral-400">
            {product.stockStatus === "unknown"
              ? t("availabilityChecking")
              : available
                ? `${stock} ${t("available")}`
                : t("unavailable")}
          </p>
        </div>

        <div className="flex w-fit items-center overflow-hidden rounded-xl border border-neutral-200">
          <button
            type="button"
            onClick={decrease}
            disabled={busy || quantity <= 1}
            aria-label={t("decreaseQuantity")}
            className="flex h-11 w-11 items-center justify-center text-neutral-600 transition hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Minus className="h-4 w-4" />
          </button>

          <span
            className="flex h-11 min-w-16 items-center justify-center border-x border-neutral-200 px-4 text-sm font-black"
            aria-live="polite"
          >
            {quantity}
          </span>

          <button
            type="button"
            onClick={increase}
            disabled={busy || !available || quantity >= stock}
            aria-label={t("increaseQuantity")}
            className="flex h-11 w-11 items-center justify-center text-neutral-600 transition hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between rounded-xl bg-neutral-50 px-4 py-4">
        <span className="text-sm text-neutral-500">
          {t("estimatedSubtotal")}
        </span>
        <span className="text-2xl font-black text-foreground">
          {formatCurrency(subtotal, product.currency)}
        </span>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <button
          id="primary-product-add-to-cart"
          type="button"
          onClick={() => void addToCart()}
          disabled={busy || !available}
          aria-busy={busy}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-surface text-sm font-black text-neutral-800 transition hover:border-primary-200 hover:bg-info-surface hover:text-brand disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary-100"
        >
          <ShoppingCart className="h-4 w-4" />
          {busy
            ? t("adding")
            : product.stockStatus === "unknown"
              ? t("checkingAvailability")
              : t("addToCart")}
        </button>

        <button
          type="button"
          onClick={() => void handleBuyNow()}
          disabled={busy || !available}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-brand text-sm font-black text-white transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:bg-neutral-300 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary-100"
        >
          <Zap className="h-4 w-4" />
          {t("buyNow")}
        </button>
      </div>

      <button
        type="button"
        onClick={handleProductInquiry}
        className="mt-3 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-success-600 bg-surface text-sm font-black text-success-700 transition hover:bg-success-surface focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-success-100"
      >
        <MessageCircle className="h-4 w-4" />
        استفسر عن هذا المنتج عبر WhatsApp
      </button>

      {inquiryError && (
        <p
          role="alert"
          className="mt-3 rounded-xl bg-danger-surface px-4 py-3 text-sm font-semibold text-danger-700"
        >
          {inquiryError}
        </p>
      )}

      {message && (
        <div
          role="status"
          className="mt-4 flex items-center gap-2 rounded-xl bg-success-surface px-4 py-3 text-sm font-semibold text-success-700"
        >
          <CheckCircle2 className="h-4 w-4" />
          {message}
        </div>
      )}
    </div>
  );
}
