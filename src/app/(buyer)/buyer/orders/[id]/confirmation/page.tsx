"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Package,
  Tag,
} from "lucide-react";

import { AppShell } from "@/components/layout/AppShell";
import { LocalizedPrice } from "@/components/localization/LocalizedPrice";
import {
  getOrder,
  type BackendOrder,
} from "@/features/orders/services/order.service";

function orderStatusLabel(status: BackendOrder["status"]): string {
  switch (status) {
    case "PENDING":
      return "بانتظار تأكيد الطلب عبر WhatsApp";
    case "PROCESSING":
      return "تم تأكيد الطلب وبدأ التجهيز";
    case "SHIPPED":
      return "تم شحن الطلب";
    case "DELIVERED":
      return "تم استلام الطلب";
    case "CANCELLED":
      return "تم إلغاء الطلب";
    default:
      return "حالة الطلب قيد التحديث";
  }
}

function orderStatusDescription(status: BackendOrder["status"]): string {
  switch (status) {
    case "PENDING":
      return "تم حفظ طلبك. راجع محادثة WhatsApp واضغط إرسال للرسالة الجاهزة حتى تتمكن الإدارة من تأكيد المنتجات والعنوان. لن يبدأ التجهيز قبل التأكيد.";
    case "PROCESSING":
      return "تم تأكيد طلبك وبدأ التجهيز. الدفع يكون عند الاستلام.";
    case "SHIPPED":
      return "تم شحن طلبك. يمكنك متابعة تفاصيل الشحنة من صفحة تتبع الطلب.";
    case "DELIVERED":
      return "تم تسجيل استلام الطلب.";
    case "CANCELLED":
      return "تم إلغاء هذا الطلب. تواصل مع المتجر عبر WhatsApp عند الحاجة.";
    default:
      return "حالة الطلب قيد التحديث.";
  }
}

export default function OrderConfirmationPage() {
  const params = useParams<{ id: string }>();
  const orderId = params?.id ?? "";

  const [order, setOrder] = useState<BackendOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    getOrder(orderId)
      .then((nextOrder) => {
        if (active) setOrder(nextOrder);
      })
      .catch((caughtError: unknown) => {
        if (!active) return;
        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "تعذر تحميل تأكيد الطلب.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [orderId]);

  if (loading) {
    return (
      <AppShell>
        <main className="min-h-screen bg-background p-8">
          <div className="mx-auto h-96 max-w-[1200px] animate-pulse rounded-3xl bg-surface" />
        </main>
      </AppShell>
    );
  }

  if (error || !order) {
    return (
      <AppShell>
        <main className="min-h-screen bg-background">
          <div className="mx-auto max-w-3xl px-4 py-16 text-center">
            <Package className="mx-auto h-9 w-9 text-neutral-300" />
            <h1 className="mt-5 text-2xl font-black text-foreground">
              تعذر العثور على الطلب
            </h1>
            <p className="mt-2 text-sm text-neutral-500">
              {error || "هذا الطلب غير متاح لحسابك."}
            </p>
            <Link
              href="/buyer/orders"
              className="mt-6 inline-flex h-11 items-center gap-2 rounded-xl bg-brand px-5 text-sm font-black text-white"
            >
              طلباتي
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </main>
      </AppShell>
    );
  }

  const isPending = order.status === "PENDING";

  return (
    <AppShell>
      <main className="min-h-screen bg-background">
        <section className="border-b border-neutral-200 bg-surface">
          <div className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6 lg:px-8">
            <Link
              href="/buyer/orders"
              className="inline-flex items-center gap-2 text-xs font-black text-brand"
            >
              <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
              طلباتي
            </Link>

            <div className="mt-6 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
              <div
                className={
                  "flex h-14 w-14 items-center justify-center rounded-2xl " +
                  (isPending
                    ? "bg-warning-surface text-warning-700"
                    : "bg-info-surface text-brand")
                }
              >
                {isPending ? (
                  <AlertCircle className="h-8 w-8" />
                ) : (
                  <CheckCircle2 className="h-8 w-8" />
                )}
              </div>
              <div>
                <p
                  className={
                    "text-[10px] font-black uppercase tracking-[0.18em] " +
                    (isPending ? "text-warning-700" : "text-brand")
                  }
                >
                  {orderStatusLabel(order.status)}
                </p>
                <h1 className="mt-1 text-3xl font-black tracking-tight text-foreground">
                  الطلب #{order.id}
                </h1>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-neutral-500">
                  {orderStatusDescription(order.status)}
                </p>
              </div>
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-[1200px] px-4 py-7 sm:px-6 lg:px-8">
          <div className="grid gap-7 lg:grid-cols-[minmax(0,1fr)_360px]">
            <div className="space-y-6">
              <section className="rounded-2xl border border-neutral-200 bg-surface p-6 shadow-sm">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-wide text-neutral-400">
                      رقم الطلب
                    </p>
                    <p className="mt-1 text-xl font-black text-brand-ink">
                      #{order.id}
                    </p>
                  </div>
                  <span
                    className={
                      "inline-flex items-center rounded-full px-3 py-1.5 text-[10px] font-black " +
                      (isPending
                        ? "bg-warning-surface text-warning-700"
                        : "bg-success-surface text-success-700")
                    }
                  >
                    {orderStatusLabel(order.status)}
                  </span>
                </div>
              </section>

              <section className="rounded-2xl border border-neutral-200 bg-surface p-6 shadow-sm">
                <div className="flex items-center gap-3">
                  <Package className="h-5 w-5 text-brand" />
                  <div>
                    <h2 className="text-lg font-black text-foreground">
                      منتجات الطلب
                    </h2>
                    <p className="mt-1 text-xs text-neutral-400">
                      {order.items.length} منتج في هذا الطلب.
                    </p>
                  </div>
                </div>

                <div className="mt-5 space-y-2">
                  {order.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 rounded-xl bg-neutral-50 p-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-neutral-800">
                          {item.productName}
                        </p>
                        <p className="mt-1 text-[10px] text-neutral-400">
                          الكمية: {item.quantity}
                        </p>
                      </div>
                      <LocalizedPrice
                        amountUSD={Number(item.subTotal)}
                        currency={order.currency}
                        className="shrink-0 text-xs font-black text-neutral-700"
                      />
                    </div>
                  ))}
                </div>
              </section>
            </div>

            <aside className="h-fit space-y-5 lg:sticky lg:top-24">
              <section className="rounded-2xl border border-neutral-200 bg-surface p-6 shadow-sm">
                <h2 className="text-lg font-black text-foreground">
                  ملخص الطلب
                </h2>

                <div className="mt-5 space-y-4">
                  <div className="flex justify-between text-sm">
                    <span className="text-neutral-500">إجمالي الطلب</span>
                    <LocalizedPrice
                      amountUSD={Number(order.totalAmount)}
                      currency={order.currency}
                      className="font-bold text-neutral-800"
                    />
                  </div>

                  {Number(order.discountAmount) > 0 && (
                    <div className="flex justify-between text-sm">
                      <span className="inline-flex items-center gap-1 font-bold text-success-600">
                        <Tag className="h-3.5 w-3.5" />
                        الخصم
                      </span>
                      <LocalizedPrice
                        amountUSD={-Number(order.discountAmount)}
                        currency={order.currency}
                        className="font-black text-success-600"
                      />
                    </div>
                  )}

                  <div className="rounded-xl bg-info-surface p-3 text-xs leading-5 text-neutral-700">
                    طريقة الدفع: عند الاستلام بعد تأكيد الطلب عبر WhatsApp.
                    لا تتم معالجة أي دفعة إلكترونية.
                  </div>
                </div>
              </section>

              <Link
                href={`/buyer/orders/${order.id}`}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand text-sm font-black text-white"
              >
                تتبع الطلب
                <ArrowRight className="h-4 w-4" />
              </Link>
            </aside>
          </div>
        </div>
      </main>
    </AppShell>
  );
}
