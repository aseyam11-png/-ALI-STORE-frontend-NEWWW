"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  MapPin,
  MessageCircle,
  Package,
} from "lucide-react";

import { AppShell } from "@/components/layout/AppShell";
import { LocalizedPrice } from "@/components/localization/LocalizedPrice";
import { formatCurrency } from "@/features/localization/services/currency.service";
import { useCartStore } from "@/stores/cart-store";
import type { CustomerAddress } from "@/features/addresses/types/address.types";
import { getMyAddresses } from "@/features/addresses/services/address-api.service";
import { useSession } from "@/features/auth/session";
import { useRouter } from "next/navigation";
import { CheckoutAddressSelector } from "@/components/checkout/CheckoutAddressSelector";
import { CouponInput } from "@/components/checkout/CouponInput";
import { trackEcommerceEvent } from "@/lib/ux/analytics";
import type { AppliedCoupon } from "@/features/coupons/types/coupon.types";
import {
  buildWhatsAppUrl,
  normalizeWhatsAppPhoneNumber,
} from "@/features/whatsapp/services/whatsapp-link.service";
import {
  createBackendOrder,
  getBackendCart,
  mapBackendCartToLocal,
  replaceBackendCart,
} from "@/features/commerce/services/checkout-api.service";

interface FormState {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  apartment: string;
  city: string;
  country: string;
  postalCode: string;
}

function requireSarCurrency(value: string | null | undefined): string {
  const normalized = value?.trim().toUpperCase();
  if (normalized !== "SAR") {
    throw new Error(
      "ALI STORE requires an explicit SAR currency from the backend; missing or unsupported currency was returned.",
    );
  }
  return normalized;
}

const initialForm: FormState = {
  fullName: "",
  email: "",
  phone: "",
  address: "",
  apartment: "",
  city: "",
  country: "",
  postalCode: "",
};

export default function CheckoutPage() {
  const items = useCartStore((state) => state.items);

  const clearCart = useCartStore((state) => state.clearCart);
  const replaceItems = useCartStore((state) => state.replaceItems);

  const session = useSession();
  const router = useRouter();

  const [form, setForm] = useState<FormState>(initialForm);

  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(
    null,
  );

  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(
    null,
  );
  const [serverCartTotal, setServerCartTotal] = useState<number | null>(null);
  const [serverCartCurrency, setServerCartCurrency] = useState<
    string | undefined
  >(undefined);

  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [successOrderId, setSuccessOrderId] = useState("");
  const [whatsAppHref, setWhatsAppHref] = useState("");
  const idempotencyKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (session.status !== "authenticated") {
      return;
    }

    let active = true;

    const syncBackendCart = async () => {
      try {
        const localItems = useCartStore.getState().items;
        const backend = await getBackendCart();

        if (!active) return;

        if (backend.items.length === 0 && localItems.length > 0) {
          const migrated = await replaceBackendCart(localItems);
          if (!active) return;
          const mapped = mapBackendCartToLocal(migrated, localItems);
          replaceItems(mapped);
          setServerCartTotal(migrated.totalPrice);
          setServerCartCurrency(
            requireSarCurrency(migrated.currency ?? mapped[0]?.currency),
          );
          return;
        }

        const mapped = mapBackendCartToLocal(backend, localItems);
        replaceItems(mapped);
        setServerCartTotal(backend.totalPrice);
        setServerCartCurrency(
          requireSarCurrency(backend.currency ?? mapped[0]?.currency),
        );
      } catch (caughtError) {
        if (active) {
          setError(
            caughtError instanceof Error
              ? caughtError.message
              : "تعذر مزامنة السلة مع الخادم.",
          );
        }
      }
    };

    void syncBackendCart();

    return () => {
      active = false;
    };
  }, [session.status, replaceItems]);

  useEffect(() => {
    if (session.status === "unauthenticated") {
      router.replace("/login?next=/shop/checkout");
      return;
    }

    if (session.status !== "authenticated") return;

    getMyAddresses()
      .then((nextAddresses) => {
        setAddresses(nextAddresses);
        const defaultAddress =
          nextAddresses.find((address) => address.isDefault) ??
          nextAddresses[0];
        if (!defaultAddress) return;
        setSelectedAddressId(defaultAddress.id);
        setForm((current) => ({
          ...current,
          fullName: defaultAddress.recipientName,
          phone: defaultAddress.phone,
          address: [
            defaultAddress.street,
            defaultAddress.building,
            defaultAddress.area,
          ]
            .filter(Boolean)
            .join(", "),
          apartment: defaultAddress.apartment ?? "",
          city: defaultAddress.city,
          country: defaultAddress.country,
          postalCode: defaultAddress.postalCode ?? "",
        }));
      })
      .catch(() => {
        setAddresses([]);
      });
  }, [router, session.status, session.user?.email]);

  const effectiveEmail = form.email || session.user?.email || "";

  if (session.status !== "authenticated") {
    return (
      <AppShell>
        <main className="min-h-screen bg-background">
          <div className="mx-auto max-w-3xl px-4 py-16 text-center text-body-sm text-muted-foreground">
            جارٍ التحقق من الحساب...
          </div>
        </main>
      </AppShell>
    );
  }

  const subtotal = items.reduce(
    (total, item) => total + item.price * item.quantity,
    0,
  );

  const cartSubtotal = serverCartTotal ?? subtotal;

  const couponDiscount = appliedCoupon?.finalDiscount ?? 0;

  const total = Math.max(0, cartSubtotal - couponDiscount);

  const setField = (key: keyof FormState, value: string) => {
    setForm((current) => ({
      ...current,
      [key]: value,
    }));
  };

  const validate = (): string | null => {
    const required: Array<keyof FormState> = [
      "fullName",
      "email",
      "phone",
      "address",
      "city",
      "country",
    ];

    const missingField = required.find((field) =>
      field === "email"
        ? effectiveEmail.trim().length === 0
        : form[field].trim().length === 0,
    );
    if (missingField) {
      return "أكمل جميع بيانات التوصيل المطلوبة.";
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(effectiveEmail.trim())) {
      return "أدخل بريدًا إلكترونيًا صحيحًا.";
    }

    const phone = form.phone.trim();
    const phoneDigits = phone.replace(/\D/g, "");
    const phonePattern = /^\+?[0-9\s().-]+$/;
    if (
      !phonePattern.test(phone) ||
      phoneDigits.length < 7 ||
      phoneDigits.length > 15
    ) {
      return "أدخل رقم هاتف صحيحًا يتكوّن من 7 إلى 15 رقمًا.";
    }

    return null;
  };

  const placeOrder = async () => {
    if (submitting) return;
    setError("");

    if (items.length === 0) {
      setError("سلتك فارغة.");
      return;
    }

    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    const whatsappPhone = normalizeWhatsAppPhoneNumber(
      process.env.NEXT_PUBLIC_WHATSAPP_BUSINESS_PHONE,
    );
    if (!whatsappPhone) {
      setError(
        "رقم WhatsApp الخاص بالمتجر غير مُعدّ بشكل صحيح. لم يتم إنشاء الطلب؛ يرجى المحاولة لاحقاً.",
      );
      return;
    }

    // Reserve a tab during the click gesture to avoid popup blocking after await.
    const whatsappWindow = window.open("about:blank", "_blank");
    if (whatsappWindow) whatsappWindow.opener = null;
    setSubmitting(true);

    trackEcommerceEvent("begin_checkout", {
      currency: serverCartCurrency,
      value: total,
      items: items.map((item) => ({
        item_id: item.productId,
        item_name: item.name,
        price: item.price,
        quantity: item.quantity,
      })),
    });

    try {
      const synchronizedCart = await replaceBackendCart(items);
      const synchronizedItems = mapBackendCartToLocal(synchronizedCart, items);
      replaceItems(synchronizedItems);
      setServerCartTotal(synchronizedCart.totalPrice);
      setServerCartCurrency(
        requireSarCurrency(
          synchronizedCart.currency ?? synchronizedItems[0]?.currency,
        ),
      );

      idempotencyKeyRef.current ??= crypto.randomUUID();

      const order = await createBackendOrder({
        idempotencyKey: idempotencyKeyRef.current,
        shippingAddress: [
          form.fullName,
          form.phone,
          form.address,
          form.apartment.trim() ? "Apt " + form.apartment.trim() : "",
          form.city,
          form.country,
          form.postalCode,
        ]
          .filter(Boolean)
          .join(", "),
        couponCode: appliedCoupon?.coupon.code,
      });

      const orderCurrency = requireSarCurrency(
        order.currency ?? serverCartCurrency,
      );
      const orderLines = order.items.map(
        (item) =>
          "• " +
          item.productName +
          " — الكمية: " +
          item.quantity +
          " — سعر الوحدة: " +
          formatCurrency(item.price, orderCurrency) +
          " — الإجمالي: " +
          formatCurrency(item.subTotal, orderCurrency),
      );

      const message = [
        "مرحباً ALI STORE، أريد تأكيد الطلب التالي:",
        "رقم الطلب: #" + order.id,
        "اسم العميل: " + form.fullName.trim(),
        "رقم الهاتف: " + form.phone.trim(),
        "البريد الإلكتروني: " + effectiveEmail.trim(),
        "عنوان التوصيل: " + order.shippingAddress,
        "",
        "تفاصيل المنتجات:",
        ...orderLines,
        "",
        "الإجمالي قبل الشحن: " +
          formatCurrency(order.totalAmount, orderCurrency),
        "طريقة الدفع: عند الاستلام بعد تأكيد الطلب.",
        "يرجى تأكيد توفر المنتجات وتكلفة التوصيل قبل بدء التجهيز.",
      ].join("\n");

      const whatsappUrl = buildWhatsAppUrl(whatsappPhone, message);
      if (!whatsappUrl) {
        throw new Error(
          "تعذر تجهيز رسالة WhatsApp. احتفظ برقم الطلب ولا تنشئ طلباً مكرراً.",
        );
      }

      // The backend saves the order and COD record atomically; WhatsApp is a
      // manual confirmation channel, not a payment gateway or automatic sender.
      replaceItems([]);
      clearCart();
      setWhatsAppHref(whatsappUrl);
      setSuccessOrderId(String(order.id));

      if (whatsappWindow && !whatsappWindow.closed) {
        whatsappWindow.location.href = whatsappUrl;
      }
    } catch (caughtError) {
      if (whatsappWindow && !whatsappWindow.closed) whatsappWindow.close();
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "تعذر إنشاء الطلب. حاول مرة أخرى.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (successOrderId) {
    return (
      <AppShell>
        <main className="min-h-screen bg-background">
          <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
            <section className="rounded-3xl border border-neutral-200 bg-surface p-8 text-center shadow-sm sm:p-12">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-success-surface text-success-600">
                <CheckCircle2 className="h-8 w-8" />
              </div>

              <p className="mt-6 text-[10px] font-bold uppercase tracking-[0.18em] text-success-600">
                تم حفظ الطلب
              </p>

              <h1 className="mt-2 text-3xl font-bold tracking-tight text-brand-ink">
                شكرًا لطلبك
              </h1>

              <p className="mt-3 text-sm leading-6 text-neutral-500">
                تم حفظ طلبك في المتجر. ستفتح محادثة WhatsApp برسالة جاهزة تتضمن
                رقم الطلب وتفاصيله. راجع الرسالة واضغط إرسال حتى نتمكن من تأكيد
                الطلب معك.
              </p>

              <div className="mx-auto mt-7 max-w-md rounded-2xl bg-neutral-50 p-5 text-start">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-neutral-400">رقم الطلب</span>
                  <span className="text-sm font-bold text-brand-ink">
                    #{successOrderId}
                  </span>
                </div>
                <p className="mt-3 text-xs leading-5 text-neutral-500">
                  الطلب محفوظ وبانتظار تأكيد التواصل عبر WhatsApp. لم يتم تنفيذ
                  أي دفع إلكتروني.
                </p>
              </div>

              {whatsAppHref && (
                <a
                  href={whatsAppHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-6 inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-success-600 px-6 text-sm font-bold text-white transition hover:bg-success-700"
                >
                  <MessageCircle className="h-4 w-4" />
                  إرسال تفاصيل الطلب عبر WhatsApp
                </a>
              )}

              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
                <Link
                  href="/buyer"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand px-5 text-sm font-bold text-white"
                >
                  عرض طلباتي
                  <ArrowRight className="h-4 w-4" />
                </Link>

                <Link
                  href="/shop/products"
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-neutral-200 px-5 text-sm font-bold text-neutral-700"
                >
                  متابعة التسوق
                </Link>
              </div>
            </section>
          </div>
        </main>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <main className="min-h-screen bg-background">
        <section className="border-b border-neutral-200 bg-surface">
          <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
            <Link
              href="/shop/cart"
              className="inline-flex items-center gap-2 text-xs font-bold text-brand"
            >
              <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
              العودة إلى السلة
            </Link>

            <h1 className="mt-4 text-3xl font-bold tracking-tight text-brand-ink sm:text-4xl">
              إتمام الطلب
            </h1>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-neutral-500">
              أكمل بيانات التوصيل، ثم أرسل تفاصيل الطلب عبر WhatsApp لتأكيده.
            </p>
          </div>
        </section>

        <div className="mx-auto max-w-[1440px] px-4 py-7 sm:px-6 lg:px-8">
          {items.length === 0 ? (
            <section className="rounded-2xl border border-dashed border-neutral-300 bg-surface p-12 text-center">
              <Package className="mx-auto h-8 w-8 text-neutral-300" />

              <h2 className="mt-5 text-xl font-bold text-foreground">
                سلتك فارغة
              </h2>

              <Link
                href="/shop/products"
                className="mt-6 inline-flex h-11 items-center gap-2 rounded-xl bg-brand px-5 text-sm font-bold text-white"
              >
                تصفح المنتجات
                <ArrowRight className="h-4 w-4" />
              </Link>
            </section>
          ) : (
            <div className="grid gap-7 xl:grid-cols-[minmax(0,1fr)_380px]">
              <div className="space-y-6">
                {/* Saved addresses */}
                <CheckoutAddressSelector
                  addresses={addresses}
                  selectedAddressId={selectedAddressId}
                  onSelect={(selected) => {
                    setSelectedAddressId(selected.id);
                    setForm((current) => ({
                      ...current,
                      fullName: selected.recipientName,
                      phone: selected.phone,
                      address: [
                        selected.street,
                        selected.building,
                        selected.area,
                      ]
                        .filter(Boolean)
                        .join(", "),
                      apartment: selected.apartment ?? "",
                      city: selected.city,
                      country: selected.country,
                      postalCode: selected.postalCode ?? "",
                    }));
                  }}
                />

                {/* Contact */}
                <section className="rounded-2xl border border-neutral-200 bg-surface p-6 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-info-surface text-brand">
                      <MapPin className="h-5 w-5" />
                    </div>

                    <div>
                      <h2 className="text-lg font-bold text-foreground">
                        بيانات التوصيل
                      </h2>

                      <p className="mt-1 text-xs text-neutral-400">
                        أين تريد استلام طلبك؟
                      </p>
                    </div>
                  </div>

                  <div className="mt-6 grid gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="full-name"
                        className="text-xs font-bold text-neutral-600"
                      >
                        الاسم الكامل *
                      </label>

                      <input
                        id="full-name"
                        value={form.fullName}
                        onChange={(event) =>
                          setField("fullName", event.target.value)
                        }
                        className="mt-2 h-11 w-full rounded-xl border border-neutral-200 bg-surface px-3 text-sm outline-none focus:border-brand focus:ring-4 focus:ring-primary-100"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="email"
                        className="text-xs font-bold text-neutral-600"
                      >
                        البريد الإلكتروني *
                      </label>

                      <input
                        id="email"
                        type="email"
                        value={form.email || session.user?.email || ""}
                        onChange={(event) =>
                          setField("email", event.target.value)
                        }
                        className="mt-2 h-11 w-full rounded-xl border border-neutral-200 bg-surface px-3 text-sm outline-none focus:border-brand focus:ring-4 focus:ring-primary-100"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="phone"
                        className="text-xs font-bold text-neutral-600"
                      >
                        رقم الهاتف *
                      </label>

                      <input
                        id="phone"
                        type="tel"
                        value={form.phone}
                        onChange={(event) =>
                          setField("phone", event.target.value)
                        }
                        className="mt-2 h-11 w-full rounded-xl border border-neutral-200 bg-surface px-3 text-sm outline-none focus:border-brand focus:ring-4 focus:ring-primary-100"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        htmlFor="address"
                        className="text-xs font-bold text-neutral-600"
                      >
                        العنوان *
                      </label>

                      <input
                        id="address"
                        value={form.address}
                        onChange={(event) =>
                          setField("address", event.target.value)
                        }
                        className="mt-2 h-11 w-full rounded-xl border border-neutral-200 bg-surface px-3 text-sm outline-none focus:border-brand focus:ring-4 focus:ring-primary-100"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        htmlFor="apartment"
                        className="text-xs font-bold text-neutral-600"
                      >
                        رقم الشقة (اختياري)
                      </label>
                      <input
                        id="apartment"
                        value={form.apartment}
                        onChange={(event) =>
                          setField("apartment", event.target.value)
                        }
                        className="mt-2 h-11 w-full rounded-xl border border-neutral-200 bg-surface px-3 text-sm outline-none focus:border-brand focus:ring-4 focus:ring-primary-100"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="city"
                        className="text-xs font-bold text-neutral-600"
                      >
                        المدينة *
                      </label>

                      <input
                        id="city"
                        value={form.city}
                        onChange={(event) =>
                          setField("city", event.target.value)
                        }
                        className="mt-2 h-11 w-full rounded-xl border border-neutral-200 bg-surface px-3 text-sm outline-none focus:border-brand focus:ring-4 focus:ring-primary-100"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="country"
                        className="text-xs font-bold text-neutral-600"
                      >
                        الدولة *
                      </label>

                      <input
                        id="country"
                        value={form.country}
                        onChange={(event) =>
                          setField("country", event.target.value)
                        }
                        className="mt-2 h-11 w-full rounded-xl border border-neutral-200 bg-surface px-3 text-sm outline-none focus:border-brand focus:ring-4 focus:ring-primary-100"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="postal-code"
                        className="text-xs font-bold text-neutral-600"
                      >
                        الرمز البريدي
                      </label>

                      <input
                        id="postal-code"
                        value={form.postalCode}
                        onChange={(event) =>
                          setField("postalCode", event.target.value)
                        }
                        className="mt-2 h-11 w-full rounded-xl border border-neutral-200 bg-surface px-3 text-sm outline-none focus:border-brand focus:ring-4 focus:ring-primary-100"
                      />
                    </div>
                  </div>
                </section>

                <section className="rounded-2xl border border-success-200 bg-success-surface p-6 shadow-sm">
                  <div className="flex items-center gap-3">
                    <MessageCircle className="h-5 w-5 text-success-700" />
                    <div>
                      <h2 className="text-lg font-bold text-foreground">
                        تأكيد الطلب عبر WhatsApp
                      </h2>
                      <p className="mt-1 text-xs leading-5 text-neutral-600">
                        بعد حفظ الطلب، ستفتح محادثة برسالة جاهزة تحتوي على رقم
                        الطلب والمنتجات وبيانات التوصيل. راجع الرسالة واضغط
                        إرسال.
                      </p>
                    </div>
                  </div>
                  <p className="mt-4 text-sm font-semibold text-success-800">
                    لا يتوفر دفع إلكتروني. يتم الاتفاق على الدفع عند الاستلام
                    بعد تأكيد الطلب.
                  </p>
                </section>

                {error && (
                  <div
                    role="alert"
                    className="rounded-xl border border-danger-100 bg-danger-surface px-4 py-3 text-sm font-bold text-danger-700"
                  >
                    {error}
                  </div>
                )}
              </div>

              {/* Summary */}
              <aside className="h-fit rounded-2xl border border-neutral-200 bg-surface p-6 shadow-sm xl:sticky xl:top-24">
                <div className="flex items-center gap-3">
                  <Package className="h-5 w-5 text-brand" />

                  <h2 className="text-lg font-bold text-foreground">
                    ملخص طلبك
                  </h2>
                </div>

                <div className="mt-6 space-y-2">
                  {items.map((item) => (
                    <div
                      key={`${item.productId}-${item.variantId ?? "default"}`}
                      className="flex items-center justify-between gap-3 rounded-xl bg-neutral-50 p-3"
                    >
                      <p className="min-w-0 truncate text-xs font-bold text-neutral-700">
                        {item.name}{" "}
                        <span className="text-neutral-400">
                          × {item.quantity}
                        </span>
                      </p>

                      <p className="shrink-0 text-xs font-bold text-foreground">
                        <LocalizedPrice
                          amountUSD={item.price * item.quantity}
                          currency={item.currency ?? serverCartCurrency}
                        />
                      </p>
                    </div>
                  ))}
                </div>

                <div className="mt-5 rounded-xl bg-neutral-50 p-3 text-[11px] text-neutral-400">
                  تكلفة الشحن غير متاحة كقيمة مؤكدة في هذه المرحلة، وتُحدد عند
                  توفر بيانات الشحن النهائية.
                </div>

                <div className="mt-5">
                  <CouponInput
                    subtotal={cartSubtotal}
                    onApply={setAppliedCoupon}
                    onRemove={() => setAppliedCoupon(null)}
                  />
                </div>

                <div className="mt-6 space-y-3 border-t border-neutral-100 pt-5">
                  <div className="flex justify-between text-sm">
                    <span className="text-neutral-500">المجموع الفرعي</span>

                    <LocalizedPrice
                      amountUSD={cartSubtotal}
                      currency={serverCartCurrency}
                      className="font-bold text-neutral-800"
                    />
                  </div>

                  <div className="flex justify-between text-sm">
                    <span className="text-neutral-500">الشحن</span>

                    <span className="font-bold text-neutral-800">
                      تُحدد عند تأكيد بيانات الشحن
                    </span>
                  </div>

                  {couponDiscount > 0 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-neutral-500">الخصم</span>

                      <span className="font-bold text-success-600">
                        −
                        <LocalizedPrice
                          amountUSD={couponDiscount}
                          currency={serverCartCurrency}
                        />
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-5 border-t border-neutral-100 pt-5">
                  <div className="flex items-end justify-between">
                    <span className="text-sm font-bold text-neutral-500">
                      الإجمالي قبل الشحن
                    </span>

                    <LocalizedPrice
                      amountUSD={total}
                      currency={serverCartCurrency}
                      className="text-3xl font-bold text-brand-ink"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={placeOrder}
                  disabled={submitting}
                  className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand text-sm font-bold text-white transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary-100"
                >
                  <MessageCircle className="h-4 w-4" />
                  {submitting
                    ? "جارٍ حفظ الطلب..."
                    : "حفظ الطلب والمتابعة إلى WhatsApp"}
                </button>

                <div className="mt-4 rounded-xl bg-info-surface p-3">
                  <p className="text-[11px] leading-5 text-neutral-700">
                    الطلب يُحفظ أولاً في المتجر، ثم تتواصل معنا عبر WhatsApp
                    لتأكيد المنتجات والعنوان والدفع عند الاستلام.
                  </p>
                </div>
              </aside>
            </div>
          )}
        </div>
      </main>
    </AppShell>
  );
}
