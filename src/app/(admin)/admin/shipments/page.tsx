"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  PackageCheck,
  RefreshCcw,
  Search,
  Truck,
} from "lucide-react";

import { AdminShell } from "@/components/layout/AdminShell";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminMetricCard } from "@/components/admin/AdminMetricCard";
import { AdminStatusPill } from "@/components/admin/AdminStatusPill";
import {
  getAdminOrders,
  type AdminOrder,
} from "@/features/admin/orders/services/admin-order-api.service";
import { updateAdminShipmentStatus } from "@/features/admin/shipments/services/admin-shipment-api.service";
import type { BackendShipment } from "@/features/orders/services/order.service";

const PAGE_SIZE = 50;

const transitions: Record<BackendShipment["status"], BackendShipment["status"][]> = {
  PENDING: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["SHIPPED", "IN_TRANSIT", "CANCELLED"],
  SHIPPED: ["IN_TRANSIT", "DELIVERED", "CANCELLED"],
  IN_TRANSIT: ["DELIVERED", "CANCELLED"],
  DELIVERED: [],
  CANCELLED: [],
};

const labels: Record<BackendShipment["status"], string> = {
  PENDING: "قيد الانتظار",
  PROCESSING: "قيد التجهيز",
  SHIPPED: "تم الشحن",
  IN_TRANSIT: "في الطريق",
  DELIVERED: "تم التوصيل",
  CANCELLED: "ملغاة",
};

const actionLabels: Record<BackendShipment["status"], string> = {
  PENDING: "قيد الانتظار",
  PROCESSING: "بدء التجهيز",
  SHIPPED: "تأكيد الشحن",
  IN_TRANSIT: "في الطريق",
  DELIVERED: "تأكيد التسليم",
  CANCELLED: "إلغاء الشحنة",
};

type ShipmentRow = { order: AdminOrder; shipment: BackendShipment };
type StatusFilter = "ALL" | BackendShipment["status"];

function statusTone(status: BackendShipment["status"]) {
  if (status === "DELIVERED") return "success" as const;
  if (status === "CANCELLED") return "danger" as const;
  if (status === "SHIPPED" || status === "IN_TRANSIT") return "warning" as const;
  return "neutral" as const;
}

function dateLabel(value?: string | null) {
  if (!value) return "غير متاح";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat("ar", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export default function AdminShipmentsPage() {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [page, setPage] = useState(0);
  const [totalOrders, setTotalOrders] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function loadPage(nextPage: number) {
    setLoading(true);
    setError("");
    try {
      const result = await getAdminOrders(nextPage, PAGE_SIZE);
      setOrders(result.content);
      setPage(result.pageNumber);
      setTotalOrders(result.totalElements);
      setTotalPages(result.totalPages);
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر تحميل الطلبات والشحنات.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    getAdminOrders(0, PAGE_SIZE)
      .then((result) => {
        if (!active) return;
        setOrders(result.content);
        setPage(result.pageNumber);
        setTotalOrders(result.totalElements);
        setTotalPages(result.totalPages);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "تعذر تحميل الطلبات والشحنات.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const rows = useMemo<ShipmentRow[]>(
    () => orders.flatMap((order) => (order.shipments ?? []).map((shipment) => ({ order, shipment }))),
    [orders],
  );

  const filtered = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase("ar");
    return rows.filter(({ order, shipment }) => {
      if (statusFilter !== "ALL" && shipment.status !== statusFilter) return false;
      if (!needle) return true;
      return [
        order.id, order.customerName, order.customerPhone ?? "",
        shipment.id, shipment.carrier ?? "", shipment.trackingNumber ?? "",
      ].join(" ").toLocaleLowerCase("ar").includes(needle);
    });
  }, [rows, search, statusFilter]);

  const activeCount = rows.filter(({ shipment }) => ["PENDING", "PROCESSING"].includes(shipment.status)).length;
  const transitCount = rows.filter(({ shipment }) => ["SHIPPED", "IN_TRANSIT"].includes(shipment.status)).length;
  const deliveredCount = rows.filter(({ shipment }) => shipment.status === "DELIVERED").length;

  async function changeStatus(orderId: number, shipmentId: number, next: BackendShipment["status"]) {
    if (busyId !== null) return;
    const consequence = next === "DELIVERED"
      ? "قد يصبح الطلب كله «تم التوصيل» بعد تسليم جميع شحناته."
      : next === "CANCELLED"
        ? "إلغاء الشحنة نهائي، وقد يصبح الطلب «ملغي» إذا أُلغيت كل شحناته."
        : "قد تتغير حالة الطلب الإجمالية وفق حالات الشحنات الأخرى.";
    if (!window.confirm(
      `هل تريد «${actionLabels[next]}» للشحنة #${shipmentId} التابعة للطلب #${orderId}؟\n\n${consequence}\n\nسيتحقق الخادم من انتقال الحالة المسموح.`,
    )) return;

    setBusyId(shipmentId);
    setError("");
    setNotice("");
    try {
      await updateAdminShipmentStatus(shipmentId, next);
      const refreshed = await getAdminOrders(page, PAGE_SIZE);
      setOrders(refreshed.content);
      setPage(refreshed.pageNumber);
      setTotalOrders(refreshed.totalElements);
      setTotalPages(refreshed.totalPages);
      setNotice(`تم تحديث الشحنة #${shipmentId} وتحديث حالة الطلب من الخادم.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر تحديث حالة الشحنة.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <AdminShell>
      <main dir="rtl" className="min-h-screen bg-background">
        <AdminPageHeader
          eyebrow="الطلبات والتوصيل"
          title="إدارة الشحنات"
          description="متابعة الشحنات التابعة للطلبات وتحديث انتقالاتها وفق آلة الحالات المعتمدة في Backend."
          actions={
            <button type="button" onClick={() => void loadPage(page)} disabled={loading || busyId !== null}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-neutral-200 bg-surface px-4 text-body-sm font-medium text-neutral-700 transition hover:border-primary-200 hover:bg-primary-50 hover:text-brand disabled:opacity-50">
              <RefreshCcw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
              تحديث
            </button>
          }
        />
        <div className="container-shell space-y-6 py-8">
          {error ? <div role="alert" className="rounded-xl border border-danger-100 bg-danger-surface p-4 text-body-sm font-medium text-danger-700">{error}</div> : null}
          {notice ? <div role="status" className="rounded-xl border border-success-100 bg-success-surface p-4 text-body-sm font-medium text-success-700">{notice}</div> : null}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <AdminMetricCard icon={Truck} label="الشحنات المحمّلة" value={String(rows.length)} detail={`ضمن ${orders.length} طلباً من أصل ${totalOrders}`} />
            <AdminMetricCard icon={Clock3} label="قيد التجهيز" value={String(activeCount)} detail="في الصفحة الحالية" tone="warning" />
            <AdminMetricCard icon={PackageCheck} label="في الطريق" value={String(transitCount)} detail="تم الشحن أو قيد النقل" tone="warning" />
            <AdminMetricCard icon={CheckCircle2} label="تم التوصيل" value={String(deliveredCount)} detail="في الصفحة الحالية" tone="success" />
          </div>

          <section className="overflow-hidden rounded-2xl border border-neutral-200 bg-surface shadow-raised">
            <div className="space-y-4 border-b border-neutral-100 p-5 sm:p-6">
              <div>
                <h2 className="text-h3 font-bold text-foreground">الشحنات المرتبطة بالطلبات</h2>
                <p className="mt-1 text-caption text-muted-foreground">البيانات من صفحات الطلبات الإدارية. البحث والتصفية ضمن الصفحة الحالية فقط.</p>
              </div>
              <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_220px]">
                <label className="relative block">
                  <span className="sr-only">البحث في الشحنات</span>
                  <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
                  <input value={search} onChange={(event) => setSearch(event.target.value)}
                    placeholder="رقم الطلب أو الشحنة أو العميل أو رقم التتبع"
                    className="h-11 w-full rounded-xl border border-neutral-200 bg-surface ps-10 pe-3 text-body-sm text-foreground outline-none transition focus:border-primary-300 focus:ring-2 focus:ring-primary-100" />
                </label>
                <label className="block">
                  <span className="sr-only">تصفية حالة الشحنة</span>
                  <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
                    className="h-11 w-full rounded-xl border border-neutral-200 bg-surface px-3 text-body-sm text-foreground outline-none focus:border-primary-300 focus:ring-2 focus:ring-primary-100">
                    <option value="ALL">كل الحالات</option>
                    {Object.entries(labels).map(([status, label]) => <option key={status} value={status}>{label}</option>)}
                  </select>
                </label>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-caption text-muted-foreground">{filtered.length} شحنة مطابقة في الصفحة الحالية</span>
                <div className="flex items-center gap-2">
                  <button type="button" disabled={page <= 0 || loading || busyId !== null} onClick={() => void loadPage(page - 1)}
                    aria-label="الصفحة السابقة" className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-200 text-neutral-700 disabled:opacity-40">
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <span className="min-w-16 text-center text-caption tabular-nums text-muted-foreground">{totalPages ? `${page + 1} / ${totalPages}` : "—"}</span>
                  <button type="button" disabled={page + 1 >= totalPages || loading || busyId !== null} onClick={() => void loadPage(page + 1)}
                    aria-label="الصفحة التالية" className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-200 text-neutral-700 disabled:opacity-40">
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            {loading ? (
              <div className="p-10 text-center text-body-sm text-muted-foreground" role="status">جارٍ تحميل الطلبات والشحنات…</div>
            ) : filtered.length === 0 ? (
              <div className="p-12 text-center text-body-sm text-muted-foreground">لا توجد شحنات مطابقة في الطلبات المحمّلة.</div>
            ) : (
              <div className="divide-y divide-neutral-100">
                {filtered.map(({ order, shipment }) => (
                  <article key={shipment.id} className="space-y-4 p-5 sm:p-6">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                      <div className="min-w-0 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-foreground">الشحنة #{shipment.id}</span>
                          <AdminStatusPill label={labels[shipment.status]} tone={statusTone(shipment.status)} />
                          <span className="text-caption text-muted-foreground">الطلب #{order.id}</span>
                          <span className="text-caption text-muted-foreground">{order.customerName}</span>
                        </div>
                        <p className="text-caption text-muted-foreground" dir="ltr">
                          {shipment.carrier ?? "No carrier"} · {shipment.trackingNumber ?? "No tracking"}
                        </p>
                        <p className="text-caption text-muted-foreground">التسليم المتوقع: {dateLabel(shipment.estimatedDeliveryDate)}</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {transitions[shipment.status].map((next) => (
                          <button key={next} type="button" disabled={busyId !== null || loading}
                            onClick={() => void changeStatus(order.id, shipment.id, next)}
                            className={`min-h-10 rounded-lg border px-3 text-caption font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                              next === "CANCELLED"
                                ? "border-danger-100 text-danger-700 hover:bg-danger-surface"
                                : next === "DELIVERED"
                                  ? "border-success-100 text-success-700 hover:bg-success-surface"
                                  : "border-neutral-200 text-neutral-700 hover:border-primary-200 hover:bg-primary-50 hover:text-brand"
                            }`}>
                            {busyId === shipment.id ? "جارٍ الحفظ…" : actionLabels[next]}
                          </button>
                        ))}
                      </div>
                    </div>
                    {transitions[shipment.status].length === 0 ? (
                      <p className="border-t border-neutral-100 pt-3 text-caption text-muted-foreground">وصلت الشحنة إلى حالة نهائية، ولا توجد انتقالات إضافية مسموحة.</p>
                    ) : null}
                  </article>
                ))}
              </div>
            )}
          </section>
          <p className="text-caption leading-6 text-muted-foreground">
            لا توفر واجهة الخادم الحالية إنشاء شحنة عامة من هذه الشاشة؛ تُدار هنا الشحنات التي أنشأها مسار التنفيذ. تغيير الحالة يتحقق منه الخادم ويزامن حالة الطلب عند انطباق الشروط.
          </p>
        </div>
      </main>
    </AdminShell>
  );
}
