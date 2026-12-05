"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  RefreshCcw,
  Search,
  Save,
  Warehouse,
} from "lucide-react";

import { AdminShell } from "@/components/layout/AdminShell";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminMetricCard } from "@/components/admin/AdminMetricCard";
import { AdminStatusPill } from "@/components/admin/AdminStatusPill";
import {
  getAdminProducts,
  type AdminProduct,
} from "@/features/admin/products/services/admin-product-api.service";
import {
  getAdminInventory,
  isMissingAdminInventory,
  updateAdminInventory,
  type AdminInventory,
} from "@/features/admin/inventory/services/admin-inventory-api.service";

const PAGE_SIZE = 50;

function formatDate(value: string | null) {
  if (!value) return "لم تتم مزامنة";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("ar", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function sourceLabel(source: AdminInventory["source"]) {
  if (source === "MANUAL") return "تحديث يدوي";
  if (source === "SUPPLIER_SYNC") return "مزامنة المورد";
  return "غير معروف";
}

export default function AdminInventoryPage() {
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [page, setPage] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [search, setSearch] = useState("");
  const [selectedProduct, setSelectedProduct] = useState<AdminProduct | null>(
    null,
  );
  const [inventory, setInventory] = useState<AdminInventory | null>(null);
  const [quantity, setQuantity] = useState("");
  const [threshold, setThreshold] = useState("");
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [loadingInventory, setLoadingInventory] = useState(false);
  const [saving, setSaving] = useState(false);
  const [missingInventory, setMissingInventory] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const selectionRequestId = useRef(0);

  async function loadProducts(nextPage: number) {
    setLoadingProducts(true);
    setError("");
    try {
      const result = await getAdminProducts(nextPage, PAGE_SIZE);
      setProducts(result.content);
      setPage(result.pageNumber);
      setTotalElements(result.totalElements);
      setTotalPages(result.totalPages);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "تعذر تحميل قائمة المنتجات.",
      );
    } finally {
      setLoadingProducts(false);
    }
  }

  useEffect(() => {
    let active = true;
    getAdminProducts(0, PAGE_SIZE)
      .then((result) => {
        if (!active) return;
        setProducts(result.content);
        setPage(result.pageNumber);
        setTotalElements(result.totalElements);
        setTotalPages(result.totalPages);
      })
      .catch((err) => {
        if (active)
          setError(
            err instanceof Error ? err.message : "تعذر تحميل قائمة المنتجات.",
          );
      })
      .finally(() => {
        if (active) setLoadingProducts(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function inspectInventory(product: AdminProduct) {
    const requestId = ++selectionRequestId.current;
    setSelectedProduct(product);
    setInventory(null);
    setMissingInventory(false);
    setLoadingInventory(true);
    setSaving(false);
    setError("");
    setNotice("");

    try {
      const result = await getAdminInventory(product.id);
      if (requestId !== selectionRequestId.current) return;
      setInventory(result);
      setQuantity(String(result.quantity));
      setThreshold(String(result.lowStockThreshold));
    } catch (err) {
      if (requestId !== selectionRequestId.current) return;
      if (isMissingAdminInventory(err)) {
        setMissingInventory(true);
      } else {
        setError(
          err instanceof Error ? err.message : "تعذر تحميل سجل المخزون.",
        );
      }
    } finally {
      if (requestId === selectionRequestId.current) setLoadingInventory(false);
    }
  }

  async function saveInventory() {
    if (!selectedProduct || !inventory) return;

    const nextQuantity = Number(quantity);
    const nextThreshold = Number(threshold);

    if (!Number.isInteger(nextQuantity) || nextQuantity < 0) {
      setError("الكمية يجب أن تكون عدداً صحيحاً غير سالب.");
      return;
    }
    if (!Number.isInteger(nextThreshold) || nextThreshold < 0) {
      setError("حد التنبيه يجب أن يكون عدداً صحيحاً غير سالب.");
      return;
    }
    if (nextQuantity < inventory.reservedQuantity) {
      setError(
        `لا يمكن جعل الكمية أقل من المحجوز حالياً (${inventory.reservedQuantity}).`,
      );
      return;
    }

    const confirmed = window.confirm(
      `سيتم استبدال الرصيد الحالي للمنتج "${selectedProduct.name}" بالقيمة ${nextQuantity}.\n\nالمحجوز حالياً: ${inventory.reservedQuantity}.\nالمتاح بعد الحفظ: ${nextQuantity - inventory.reservedQuantity}.\n\nهل تريد المتابعة؟`,
    );
    if (!confirmed) return;

    setSaving(true);
    setError("");
    setNotice("");
    try {
      const updated = await updateAdminInventory(selectedProduct.id, {
        quantity: nextQuantity,
        lowStockThreshold: nextThreshold,
      });
      setInventory(updated);
      setQuantity(String(updated.quantity));
      setThreshold(String(updated.lowStockThreshold));
      setNotice("تم تحديث الرصيد وحدّ التنبيه في الخادم.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "رفض الخادم تحديث المخزون.",
      );
    } finally {
      setSaving(false);
    }
  }

  const filteredProducts = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase("ar");
    if (!needle) return products;
    return products.filter((product) =>
      [
        product.id,
        product.name,
        product.sku,
        product.supplierName ?? "",
        product.supplierSku ?? "",
      ]
        .join(" ")
        .toLocaleLowerCase("ar")
        .includes(needle),
    );
  }, [products, search]);

  const selectedTitle = selectedProduct
    ? selectedProduct.name
    : "اختر منتجاً لفحص مخزونه";

  return (
    <AdminShell>
      <main dir="rtl" className="min-h-screen bg-background">
        <AdminPageHeader
          eyebrow="الكتالوج والتشغيل"
          title="إدارة المخزون"
          description="افحص رصيد المنتج والمحجوز والمتاح، واضبط الكمية وحد التنبيه من خدمة المخزون المحمية بصلاحية Admin."
          actions={
            <button
              type="button"
              onClick={() => void loadProducts(page)}
              disabled={loadingProducts}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-neutral-200 bg-surface px-4 text-body-sm font-medium text-neutral-700 transition hover:border-primary-200 hover:bg-primary-50 hover:text-brand disabled:opacity-50"
            >
              <RefreshCcw
                className={`h-4 w-4 ${loadingProducts ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              تحديث المنتجات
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
          {notice ? (
            <div
              role="status"
              className="rounded-xl border border-success-100 bg-success-surface p-4 text-body-sm font-medium text-success-700"
            >
              {notice}
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <AdminMetricCard
              icon={Boxes}
              label="إجمالي المنتجات"
              value={String(totalElements)}
              detail="عدد المنتجات في كتالوج الخادم"
            />
            <AdminMetricCard
              icon={Warehouse}
              label="الصفحة الحالية"
              value={totalPages ? `${page + 1} / ${totalPages}` : "—"}
              detail={`حجم الصفحة ${PAGE_SIZE} منتجاً`}
            />
          </div>

          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
            <section className="overflow-hidden rounded-2xl border border-neutral-200 bg-surface shadow-raised">
              <div className="space-y-4 border-b border-neutral-100 p-5 sm:p-6">
                <div>
                  <h2 className="text-h3 font-bold text-foreground">
                    منتجات الكتالوج
                  </h2>
                  <p className="mt-1 text-caption text-muted-foreground">
                    اختر منتجاً لتحميل سجل مخزونه. لا يتم إرسال طلب لكل منتج عند
                    فتح الصفحة.
                  </p>
                </div>
                <label className="relative block">
                  <span className="sr-only">البحث في المنتجات</span>
                  <Search
                    className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
                    aria-hidden="true"
                  />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="ابحث في هذه الصفحة بالاسم أو رقم المنتج أو SKU"
                    className="h-11 w-full rounded-xl border border-neutral-200 bg-surface ps-10 pe-3 text-body-sm text-foreground outline-none transition focus:border-primary-300 focus:ring-2 focus:ring-primary-100"
                  />
                </label>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-caption text-muted-foreground">
                    {filteredProducts.length} نتيجة في هذه الصفحة
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={page <= 0 || loadingProducts}
                      onClick={() => void loadProducts(page - 1)}
                      aria-label="الصفحة السابقة"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-200 text-neutral-700 disabled:opacity-40"
                    >
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={page + 1 >= totalPages || loadingProducts}
                      onClick={() => void loadProducts(page + 1)}
                      aria-label="الصفحة التالية"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-200 text-neutral-700 disabled:opacity-40"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>

              {loadingProducts ? (
                <div
                  className="p-10 text-center text-body-sm text-muted-foreground"
                  role="status"
                >
                  جارٍ تحميل المنتجات…
                </div>
              ) : filteredProducts.length === 0 ? (
                <div className="p-10 text-center text-body-sm text-muted-foreground">
                  لا توجد منتجات مطابقة في هذه الصفحة.
                </div>
              ) : (
                <div className="max-h-[760px] divide-y divide-neutral-100 overflow-auto">
                  {filteredProducts.map((product) => (
                    <article
                      key={product.id}
                      className={`flex flex-col gap-3 p-4 transition-colors sm:flex-row sm:items-center sm:justify-between ${selectedProduct?.id === product.id ? "bg-primary-50/70" : "hover:bg-neutral-50"}`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-body-sm font-semibold text-foreground">
                          {product.name}
                        </p>
                        <p className="mt-1 text-caption text-muted-foreground">
                          #{product.id} · {product.sku} ·{" "}
                          {product.supplierName ?? "غير مربوط بمورد"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void inspectInventory(product)}
                        disabled={
                          saving ||
                          (loadingInventory &&
                            selectedProduct?.id === product.id)
                        }
                        className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-lg border border-neutral-200 bg-surface px-3 text-caption font-semibold text-neutral-700 transition hover:border-primary-200 hover:text-brand disabled:opacity-50"
                      >
                        {loadingInventory && selectedProduct?.id === product.id
                          ? "جارٍ التحميل…"
                          : "فحص المخزون"}
                      </button>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section className="overflow-hidden rounded-2xl border border-neutral-200 bg-surface shadow-raised">
              <div className="flex items-center gap-3 border-b border-neutral-100 p-5 sm:p-6">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-brand">
                  <Warehouse className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2 className="truncate text-h3 font-bold text-foreground">
                    {selectedTitle}
                  </h2>
                  <p className="mt-1 text-caption text-muted-foreground">
                    {selectedProduct
                      ? `رقم المنتج #${selectedProduct.id}`
                      : "بيانات المخزون تظهر بعد اختيار منتج"}
                  </p>
                </div>
              </div>

              {!selectedProduct ? (
                <div className="p-12 text-center text-body-sm text-muted-foreground">
                  اختر منتجاً من القائمة لقراءة رصيده الحالي.
                </div>
              ) : loadingInventory ? (
                <div
                  className="p-12 text-center text-body-sm text-muted-foreground"
                  role="status"
                >
                  جارٍ تحميل سجل المخزون…
                </div>
              ) : missingInventory ? (
                <div className="space-y-3 p-6">
                  <div className="flex items-center gap-2 text-warning-700">
                    <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                    <p className="font-semibold">
                      لا يوجد سجل مخزون لهذا المنتج.
                    </p>
                  </div>
                  <p className="text-body-sm leading-6 text-muted-foreground">
                    لم ينشئ الخادم سجل المخزون أو لم يعده لهذا المنتج. لم ننشئ
                    كمية افتراضية ولم نعتبر المنتج متاحاً للبيع.
                  </p>
                </div>
              ) : inventory ? (
                <div className="space-y-5 p-5 sm:p-6">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <Metric
                      label="الرصيد الحالي"
                      value={String(inventory.quantity)}
                    />
                    <Metric
                      label="محجوز للطلبات"
                      value={String(inventory.reservedQuantity)}
                    />
                    <Metric
                      label="متاح"
                      value={String(inventory.availableQuantity)}
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <AdminStatusPill
                      label={
                        inventory.availability === "IN_STOCK"
                          ? "متوفر"
                          : inventory.availability === "OUT_OF_STOCK"
                            ? "نفد المخزون"
                            : "حالة غير معروفة"
                      }
                      tone={
                        inventory.availability === "IN_STOCK"
                          ? "success"
                          : inventory.availability === "OUT_OF_STOCK"
                            ? "danger"
                            : "warning"
                      }
                    />
                    {inventory.isLowStock ? (
                      <AdminStatusPill label="مخزون منخفض" tone="warning" />
                    ) : null}
                    {inventory.inventoryDiscrepancy ? (
                      <AdminStatusPill
                        label="تعارض بيانات المورد"
                        tone="danger"
                      />
                    ) : null}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <ReadOnly
                      label="مصدر الرصيد"
                      value={sourceLabel(inventory.source)}
                    />
                    <ReadOnly
                      label="آخر مزامنة"
                      value={formatDate(inventory.lastSyncedAt)}
                    />
                    <ReadOnly
                      label="كمية المورد المبلّغ عنها"
                      value={
                        inventory.supplierReportedQuantity == null
                          ? "غير متاحة"
                          : String(inventory.supplierReportedQuantity)
                      }
                    />
                    <ReadOnly
                      label="حد التنبيه الحالي"
                      value={String(inventory.lowStockThreshold)}
                    />
                  </div>

                  <div className="rounded-2xl border border-neutral-200 bg-neutral-50/70 p-4">
                    <div className="flex items-start gap-2">
                      <AlertTriangle
                        className="mt-0.5 h-4 w-4 shrink-0 text-neutral-500"
                        aria-hidden="true"
                      />
                      <p className="text-caption leading-6 text-muted-foreground">
                        تحديث الكمية يستبدل الرصيد الحالي ولا ينشئ سجل حركة وارد
                        أو صادر. لا يمكن خفض الرصيد إلى أقل من الكمية المحجوزة
                        للطلبات.
                      </p>
                    </div>
                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      <Field
                        label="الرصيد الجديد"
                        value={quantity}
                        onChange={setQuantity}
                      />
                      <Field
                        label="حد التنبيه عند الانخفاض"
                        value={threshold}
                        onChange={setThreshold}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => void saveInventory()}
                      disabled={saving || loadingInventory}
                      className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 text-body-sm font-bold text-white transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Save className="h-4 w-4" aria-hidden="true" />
                      {saving ? "جارٍ تحديث المخزون…" : "حفظ رصيد المخزون"}
                    </button>
                  </div>

                  {notice ? (
                    <div className="flex items-center gap-2 rounded-xl border border-success-100 bg-success-surface p-3 text-body-sm text-success-700">
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      {notice}
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="p-10 text-center text-body-sm text-muted-foreground">
                  تعذر عرض سجل المخزون. راجع رسالة الخطأ أعلى الصفحة.
                </div>
              )}
            </section>
          </div>

          <p className="text-caption leading-6 text-muted-foreground">
            حدود البيانات الحالية: واجهة الـBackend تدعم قراءة مخزون منتج واحد
            وتحديثه فقط. لا يوجد endpoint جماعي للجرد أو سجل حركات أو تنبيهات
            مخزون مجمّعة؛ لذلك لا تعرض هذه الصفحة أرقاماً مجمّعة غير متاحة.
          </p>
        </div>
      </main>
    </AdminShell>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-neutral-100 bg-neutral-50/70 p-3">
      <p className="text-caption text-muted-foreground">{label}</p>
      <p className="mt-2 text-2xl font-bold tabular-nums text-foreground">
        {value}
      </p>
    </div>
  );
}

function ReadOnly({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-xl border border-neutral-100 p-3">
      <p className="text-caption text-muted-foreground">{label}</p>
      <p className="mt-2 break-words text-body-sm font-semibold text-foreground">
        {value}
      </p>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block text-body-sm font-semibold text-foreground">
      {label}
      <input
        type="number"
        min="0"
        step="1"
        inputMode="numeric"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-2 h-11 w-full rounded-xl border border-neutral-200 bg-surface px-3 text-body-sm font-normal text-foreground outline-none transition focus:border-primary-300 focus:ring-2 focus:ring-primary-100"
      />
    </label>
  );
}
