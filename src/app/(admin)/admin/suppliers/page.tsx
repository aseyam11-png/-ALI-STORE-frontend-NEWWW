"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  RefreshCcw,
  Search,
  Truck,
  Warehouse,
} from "lucide-react";

import { AdminShell } from "@/components/layout/AdminShell";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminMetricCard } from "@/components/admin/AdminMetricCard";
import { AdminStatusPill } from "@/components/admin/AdminStatusPill";
import {
  getAdminSuppliers,
  type AdminSupplier,
} from "@/features/admin/suppliers/services/admin-supplier-api.service";

const PAGE_SIZE = 50;

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("ar", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export default function AdminSuppliersPage() {
  const [suppliers, setSuppliers] = useState<AdminSupplier[]>([]);
  const [page, setPage] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadPage(nextPage: number) {
    setLoading(true);
    setError("");
    try {
      const result = await getAdminSuppliers(nextPage, PAGE_SIZE);
      setSuppliers(result.content);
      setPage(result.pageNumber);
      setTotalElements(result.totalElements);
      setTotalPages(result.totalPages);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "تعذر تحميل سجلات التكامل.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    getAdminSuppliers(0, PAGE_SIZE)
      .then((result) => {
        if (!active) return;
        setSuppliers(result.content);
        setPage(result.pageNumber);
        setTotalElements(result.totalElements);
        setTotalPages(result.totalPages);
      })
      .catch((err) => {
        if (active)
          setError(
            err instanceof Error ? err.message : "تعذر تحميل سجلات التكامل.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase("ar");
    if (!needle) return suppliers;
    return suppliers.filter((supplier) =>
      [supplier.id, supplier.externalCode, supplier.name]
        .join(" ")
        .toLocaleLowerCase("ar")
        .includes(needle),
    );
  }, [suppliers, search]);

  const activeCount = suppliers.filter(
    (supplier) => supplier.status === "ACTIVE",
  ).length;
  const fulfillmentCount = suppliers.filter(
    (supplier) => supplier.status === "ACTIVE" && supplier.fulfillmentEnabled,
  ).length;
  const inventorySyncCount = suppliers.filter(
    (supplier) => supplier.status === "ACTIVE" && supplier.inventorySyncEnabled,
  ).length;

  return (
    <AdminShell>
      <main dir="rtl" className="min-h-screen bg-background">
        <AdminPageHeader
          eyebrow="تكاملات التوريد الداخلية"
          title="مصادر التوريد"
          description="عرض سجلات تكامل الموردين وحالة تفعيل مسارات التنفيذ ومزامنة المخزون. لا توجد حسابات دخول أو لوحات عمل للموردين."
          actions={
            <button
              type="button"
              onClick={() => void loadPage(page)}
              disabled={loading}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-neutral-200 bg-surface px-4 text-body-sm font-medium text-neutral-700 transition hover:border-primary-200 hover:bg-primary-50 hover:text-brand disabled:opacity-50"
            >
              <RefreshCcw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              تحديث السجلات
            </button>
          }
        />

        <div className="container-shell space-y-6 py-8">
          {error ? (
            <div
              role="alert"
              className="rounded-xl border border-danger-100 bg-danger-surface p-4 text-body-sm font-medium text-danger-700"
            >
              {error}
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <AdminMetricCard
              icon={Truck}
              label="إجمالي السجلات"
              value={String(totalElements)}
              detail="عدد السجلات في الخادم"
            />
            <AdminMetricCard
              icon={CheckCircle2}
              label="نشط في الصفحة"
              value={String(activeCount)}
              detail={`من ${suppliers.length} سجل محمّل`}
              tone="success"
            />
            <AdminMetricCard
              icon={Truck}
              label="التنفيذ مفعّل"
              value={String(fulfillmentCount)}
              detail="ضمن السجلات المحمّلة"
            />
            <AdminMetricCard
              icon={Warehouse}
              label="تهيئة مزامنة المخزون"
              value={String(inventorySyncCount)}
              detail="إعداد المورد فقط؛ التنفيذ موقوف مؤقتاً"
            />
          </div>

          <section className="overflow-hidden rounded-2xl border border-neutral-200 bg-surface shadow-raised">
            <div className="space-y-4 border-b border-neutral-100 p-5 sm:p-6">
              <div>
                <h2 className="text-h3 font-bold text-foreground">
                  سجلات التكامل
                </h2>
                <p className="mt-1 text-caption text-muted-foreground">
                  القيم المعروضة مأخوذة من إعدادات الربط المحفوظة، وليست فحص
                  اتصال حيّاً.
                </p>
              </div>
              <label className="relative block max-w-xl">
                <span className="sr-only">البحث في سجلات التكامل</span>
                <Search
                  className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
                  aria-hidden="true"
                />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="ابحث ضمن الصفحة بالاسم أو الرمز أو رقم السجل"
                  className="h-11 w-full rounded-xl border border-neutral-200 bg-surface ps-10 pe-3 text-body-sm text-foreground outline-none transition focus:border-primary-300 focus:ring-2 focus:ring-primary-100"
                />
              </label>
              <div className="flex items-center justify-between gap-3">
                <span className="text-caption text-muted-foreground">
                  {filtered.length} نتيجة في الصفحة الحالية
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={page <= 0 || loading}
                    onClick={() => void loadPage(page - 1)}
                    aria-label="الصفحة السابقة"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-200 text-neutral-700 disabled:opacity-40"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={page + 1 >= totalPages || loading}
                    onClick={() => void loadPage(page + 1)}
                    aria-label="الصفحة التالية"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-200 text-neutral-700 disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            {loading ? (
              <div
                className="p-10 text-center text-body-sm text-muted-foreground"
                role="status"
              >
                جارٍ تحميل سجلات التكامل…
              </div>
            ) : filtered.length === 0 ? (
              <div className="p-12 text-center text-body-sm text-muted-foreground">
                لا توجد سجلات مطابقة في الصفحة الحالية.
              </div>
            ) : (
              <div className="divide-y divide-neutral-100">
                {filtered.map((supplier) => (
                  <article key={supplier.id} className="space-y-4 p-5 sm:p-6">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-bold text-foreground">
                            {supplier.name}
                          </h3>
                          <AdminStatusPill
                            label={
                              supplier.status === "ACTIVE" ? "مفعّل" : "متوقف"
                            }
                            tone={
                              supplier.status === "ACTIVE"
                                ? "success"
                                : "neutral"
                            }
                          />
                        </div>
                        <p className="mt-1 text-caption text-muted-foreground">
                          الرمز الخارجي: {supplier.externalCode} · رقم السجل: #
                          {supplier.id}
                        </p>
                      </div>
                      <div className="rounded-lg border border-neutral-100 bg-neutral-50 px-3 py-2 text-caption text-muted-foreground">
                        {supplier.apiBaseUrl
                          ? "عنوان الربط مضبوط"
                          : "عنوان الربط غير مضبوط"}
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <Flag
                        label="تنفيذ الطلبات"
                        enabled={supplier.fulfillmentEnabled}
                      />
                      <Flag
                        label="مزامنة المخزون"
                        enabled={supplier.inventorySyncEnabled}
                      />
                      <div className="rounded-xl border border-neutral-100 p-3">
                        <p className="text-caption text-muted-foreground">
                          آخر تحديث للسجل
                        </p>
                        <p className="mt-2 text-body-sm font-semibold text-foreground">
                          {formatDate(supplier.updatedAt)}
                        </p>
                      </div>
                    </div>

                    {supplier.inventorySyncEnabled ? (
                      <div
                        role="note"
                        className="space-y-2 rounded-xl border border-warning-100 bg-warning-surface/40 p-4"
                      >
                        <p className="text-body-sm font-bold text-warning-800">
                          المزامنة اليدوية موقوفة مؤقتاً
                        </p>
                        <p className="text-caption leading-6 text-warning-800">
                          لن نرسل طلباً إلى عنوان المورد أو نغيّر المخزون،
                          والتكلفة قبل اعتماد حماية SSRF في Backend.
                          يلزم دمج مراجعة الحماية أولاً، ثم ضبط
                          SUPPLIER_INVENTORY_ALLOWED_HOSTS وتقييد
                          الاتصالات الصادرة إلى عناوين الموردين المعتمدة.
                        </p>
                      </div>
                    ) : null}
                  </article>
                ))}
              </div>
            )}
          </section>

          <p className="text-caption leading-6 text-muted-foreground">
            لا تعدّل هذه الشاشة عنوان API أو بيانات الربط، ولا تعرض حالة uptime
            أو صحة اتصال. تظل المزامنة اليدوية معطّلة حتى اعتماد حماية SSRF
            وتهيئة قائمة السماح SUPPLIER_INVENTORY_ALLOWED_HOSTS وضوابط الشبكة
            الصادرة، ثم التحقق من هذه الإعدادات في بيئة Preview.
          </p>
        </div>
      </main>
    </AdminShell>
  );
}

function Flag({ label, enabled }: { label: string; enabled: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-neutral-100 p-3">
      <span className="text-body-sm font-medium text-foreground">{label}</span>
      <AdminStatusPill
        label={enabled ? "مفعّل" : "متوقف"}
        tone={enabled ? "success" : "neutral"}
      />
    </div>
  );
}
