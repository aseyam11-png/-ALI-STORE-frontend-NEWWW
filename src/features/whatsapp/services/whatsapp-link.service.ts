export function normalizeWhatsAppPhoneNumber(
  rawPhone: string | undefined,
): string | null {
  if (!rawPhone) return null;
  const candidate = rawPhone.trim();
  if (!/^(?:\+|00)?[0-9\s().-]+$/.test(candidate)) return null;
  // wa.me expects digits only; strip a leading international 00 prefix.
  const digits = candidate.replace(/\D/g, "").replace(/^00/, "");
  if (!/^[1-9]\d{6,14}$/.test(digits)) return null;
  return digits;
}

export function buildWhatsAppUrl(
  rawPhone: string | undefined,
  message: string,
): string | null {
  const phone = normalizeWhatsAppPhoneNumber(rawPhone);
  const normalizedMessage = message.trim();
  if (!phone || !normalizedMessage) return null;
  return (
    "https://wa.me/" + phone + "?text=" + encodeURIComponent(normalizedMessage)
  );
}

export interface ProductInquiryMessageInput {
  productName: string;
  productId: string;
  sku: string;
  priceLabel: string;
  productUrl: string;
  imageUrl?: string;
  variantLabel?: string;
}

export function buildProductInquiryMessage(
  input: ProductInquiryMessageInput,
): string {
  return [
    "مرحباً ALI STORE، أريد الاستفسار عن هذا المنتج:",
    "اسم المنتج: " + input.productName,
    "رقم المنتج: " + input.productId,
    "رمز المنتج (SKU): " + input.sku,
    "السعر الظاهر: " + input.priceLabel,
    input.variantLabel ? "الخيار المحدد: " + input.variantLabel : "",
    "رابط المنتج والصورة: " + input.productUrl,
    input.imageUrl ? "رابط صورة المنتج: " + input.imageUrl : "",
    "أرجو تزويدي بمزيد من التفاصيل حول المنتج والتوفر.",
  ]
    .filter(Boolean)
    .join("\n");
}
