"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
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
type Status = BackendShipment["status"];
type ShipmentRow = { order: AdminOrder; shipment: BackendShipment };

const allowed: Record<Status, Status[]> = {
  PENDING: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["SHIPPED", "IN_TRANSIT", "CANCELLED"],
  SHIPPED: ["IN_TRANSIT", "DELIVERED", "CANCELLED"],
  IN_TRANSIT: ["DELIVERED", "CANCELLED"],
  DELIVERED: [],
  CANCELLED: [],
};

const labels: Record<Status, string> = {
  PENDING: "قيد الانتظار",
  PROCESSING: "قيد التجهيز",
  SHIPPED: "تم الشحن",
  IN_TRANSIT: "في الطريق",
  DELIVERED: "تم التوصيل",
  CANCELLED: "ملغاة",
};

function tone(status: Status) {
  if (status === "DELIVERED") return "success" as const;
  if (status === "CANCELLED") return "danger" as const;
  if (status === "SHIPPED" || status === "IN_TRANSIT") {
    return "warning" as const;
  }
  return "neutral" as const;
}

export default function AdminShipmentsPage() {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalOrders, setTotalOrders] = useState(0);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"ALL" | Status>("ALL");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load(nextPage: number) {
    setLoading(true);
    setError("");
    try {
      const result = await getAdminOrders(nextPage, PAGE_SIZE);
      setOrders(result.content);
      setPage(result.pageNumber);
      setTotalPages(result.totalPages);
      setTotalOrders(result.totalElements);
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر تحميل الشحنات.");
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
        setTotalPages(result.totalPages);
        setTotalOrders(result.totalElements);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "تعذر تحميل الشحنات.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const rows = useMemo<ShipmentRow[]>(
    () =>
      orders.flatMap((order) =>
        (order.shipments ?? []).map((shipment) => ({ order, shipment })),
      ),
    [orders],
  );

  const visible = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("ar");
    return rows.filter(({ order, shipment }) => {
      if (filter !== "ALL" && shipment.status !== filter) return false;
      return (
        !term ||
        [
          order.id,
          order.customerName,
          order.customerPhone ?? "",
          shipment.id,
          shipment.carrier ?? "",
          shipment.trackingNumber ?? "",
        ]
          .join(" ")
          .toLocaleLowerCase("ar")
          .includes(term)
      );
    });
  }, [rows, search, filter]);

  async function changeStatus(row: ShipmentRow, next: Status) {
    if (busyId !== null) return;

    const impact =
      next === "DELIVERED"
        ? "قد يصبح الطلب كله تم التوصيل بعد تسليم جميع شحناته."
        : next === "CANCELLED"
          ? "إلغاء الشحنة نهائي وقد يُلغى الطلب عند إلغاء كل شحناته."
          : "قد تتغير حالة الطلب الإجمالية وفق حالات الشحنات الأخرى.";

    const confirmation =
      "تحديث الشحنة #" +
      row.shipment.id +
      " للطلب #" +
      row.order.id +
      " إلى «" +
      labels[next] +
      "»؟\n\n" +
      impact;
    if (!window.confirm(confirmation)) return;

    setBusyId(row.shipment.id);
    setError("");
    setNotice("");
    try {
      await updateAdminShipmentStatus(row.shipment.id, next);
      const result = await getAdminOrders(page, PAGE_SIZE);
      setOrders(result.content);
      setNotice("تم تحديث الشحنة وإعادة تحميل حالة الطلب من الخادم.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر تحديث حالة الشحنة.");
    } finally {
      setBusyId(null);
    }
  }

  const inProgress = rows.filter(({ shipment }) =>
    ["PENDING", "PROCESSING"].includes(shipment.status),
  ).length;
  const inTransit = rows.filter(({ shipment }) =>
    ["SHIPPED", "IN_TRANSIT"].includes(shipment.status),
  ).length;
  const delivered = rows.filter(
    ({ shipment }) => shipment.status === "DELIVERED",
  ).length;

  return (
    <AdminShell>
      <main dir="rtl" className="min-h-screen bg-background">
        <AdminPageHeader
          eyebrow="الطلبات والتوصيل"
          title="إدارة الشحنات"
          description="متابعة الشحنات الموجودة وتحديث انتقالاتها وفق آلة الحالات المعتمدة في Backend."
          actions={
            <button
              type="button"
              onClick={() => void load(page)}
              disabled={loading || busyId !== null}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-neutral-200 bg-surface px-4 text-body-sm font-medium text-neutral-700 disabled:opacity-50"
            >
              <RefreshCcw
                className={
                  "h-4 w-4 " + (loading ? "animate-spin" : "")
                }
                aria-hidden="true"
              />
              تحديث
            </button>
          }
        />

        <div className="container-shell space-y-5 py-8">
          {error ? (
            <div
              role="alert"
              className="rounded-xl border border-danger-100 bg-danger-surface p-4 text-body-sm text-danger-700"
            >
              {error}
            </div>
          ) : null}
          {notice ? (
            <div
              role="status"
              className="rounded-xl border border-success-100 bg-success-surface p-4 text-body-sm text-success-700"
            >
              {notice}
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <AdminMetricCard
              icon={Truck}
              label="شحنات الصفحة"
              value={String(rows.length)}
              detail={
                "ضمن " + orders.length + " طلباً من أصل " + totalOrders
              }
            />
            <AdminMetricCard
              icon={Truck}
              label="قيد التجهيز"
              value={String(inProgress)}
              tone="warning"
            />
            <AdminMetricCard
              icon={Truck}
              label="في الطريق"
              value={String(inTransit)}
              tone="warning"
            />
            <AdminMetricCard
              icon={Truck}
              label="تم التوصيل"
              value={String(delivered)}
              tone="success"
            />
          </div>

          <section className="overflow-hidden rounded-2xl border border-neutral-200 bg-surface">
            <div className="grid gap-3 border-b border-neutral-100 p-5 md:grid-cols-[1fr_210px]">
              <label className="relative block">
                <span className="sr-only">البحث في الشحنات</span>
                <Search
                  className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
                  aria-hidden="true"
                />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="رقم الطلب أو العميل أو رقم التتبع"
                  className="h-11 w-full rounded-xl border border-neutral-200 bg-surface ps-10 pe-3 text-body-sm outline-none focus:border-primary-300"
                />
              </label>

              <select
                aria-label="تصفية حالة الشحنة"
                value={filter}
                onChange={(event) =>
                  setFilter(event.target.value as "ALL" | Status)
                }
                className="h-11 rounded-xl border border-neutral-200 bg-surface px-3 text-body-sm"
              >
                <option value="ALL">كل الحالات</option>
                {Object.entries(labels).map(([status, label]) => (
                  <option key={status} value={status}>
                    {label}
                  </option>
                ))}
              </select>

              <div className="flex items-center justify-between gap-3 md:col-span-2">
                <span className="text-caption text-muted-foreground">
                  {visible.length} شحنة ضمن الطلبات المحمّلة
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 0 || loading || busyId !== null}
                    onClick={() => void load(page - 1)}
                    aria-label="الصفحة السابقة"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-200 disabled:opacity-40"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <span className="text-caption tabular-nums">
                    {totalPages ? page + 1 + " / " + totalPages : "—"}
                  </span>
                  <button
                    type="button"
                    disabled={page + 1 >= totalPages || loading || busyId !== null}
                    onClick={() => void load(page + 1)}
                    aria-label="الصفحة التالية"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-200 disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            {loading ? (
              <div
                role="status"
                className="p-10 text-center text-body-sm text-muted-foreground"
              >
                جارٍ تحميل الشحنات…
              </div>
            ) : visible.length === 0 ? (
              <div className="p-10 text-center text-body-sm text-muted-foreground">
                لا توجد شحنات مطابقة في الصفحة الحالية.
              </div>
            ) : (
              <div className="divide-y divide-neutral-100">
                {visible.map((row) => (
                  <article key={row.shipment.id} className="space-y-3 p-5">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <strong className="text-body-sm">
                            الشحنة #{row.shipment.id}
                          </strong>
                          <AdminStatusPill
                            label={labels[row.shipment.status]}
                            tone={tone(row.shipment.status)}
                          />
                          <span className="text-caption text-muted-foreground">
                            الطلب #{row.order.id} · {row.order.customerName}
                          </span>
                        </div>
                        <p
                          className="text-caption text-muted-foreground"
                          dir="ltr"
                        >
                          {row.shipment.carrier ?? "No carrier"} ·{" "}
                          {row.shipment.trackingNumber ?? "No tracking"}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {allowed[row.shipment.status].map((next) => (
                          <button
                            key={next}
                            type="button"
                            disabled={busyId !== null || loading}
                            onClick={() => void changeStatus(row, next)}
                            className={
                              "min-h-9 rounded-lg border px-3 text-caption font-semibold disabled:opacity-50 " +
                              (next === "CANCELLED"
                                ? "border-danger-100 text-danger-700"
                                : next === "DELIVERED"
                                  ? "border-success-100 text-success-700"
                                  : "border-neutral-200 text-neutral-700 hover:bg-primary-50")
                            }
                          >
                            {busyId === row.shipment.id
                              ? "جارٍ الحفظ…"
                              : labels[next]}
                          </button>
                        ))}
                      </div>
                    </div>

                    {allowed[row.shipment.status].length === 0 ? (
                      <p className="text-caption text-muted-foreground">
                        حالة نهائية؛ لا توجد انتقالات أخرى.
                      </p>
                    ) : null}
                  </article>
                ))}
              </div>
            )}
          </section>

          <p className="text-caption leading-6 text-muted-foreground">
            تعرض الصفحة الشحنات المرتبطة بالطلبات فقط؛ لا يدعم Backend إنشاء شحنة
            يدوياً من هذه الشاشة.
          </p>
        </div>
      </main>
    </AdminShell>
  );
}
