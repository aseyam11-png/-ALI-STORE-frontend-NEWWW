"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { ArrowRight, ImagePlus, PackagePlus, Save } from "lucide-react";

import { AdminShell } from "@/components/layout/AdminShell";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import {
  createAdminProduct,
  getAdminProductBrands,
  getAdminProductSuppliers,
  type AdminProductBrandOption,
  type AdminProductSupplierOption,
} from "@/features/admin/products/services/admin-product-api.service";
import {
  flattenCategoryTree,
  getCategories,
} from "@/features/catalog/services/category-api.service";
import type { CategoryNode } from "@/features/catalog/types/category.types";

export default function NewAdminProductPage() {
  const router = useRouter();
  const [categories, setCategories] = useState<CategoryNode[]>([]);
  const [brands, setBrands] = useState<AdminProductBrandOption[]>([]);
  const [suppliers, setSuppliers] = useState<AdminProductSupplierOption[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [brandId, setBrandId] = useState("");
  const [sku, setSku] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [supplierSku, setSupplierSku] = useState("");
  const [supplierProductId, setSupplierProductId] = useState("");
  const [supplierCost, setSupplierCost] = useState("");
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [loadingReferences, setLoadingReferences] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [referenceWarning, setReferenceWarning] = useState("");

  useEffect(() => {
    let active = true;

    async function loadReferences() {
      const [categoryResult, brandResult, supplierResult] =
        await Promise.allSettled([
          getCategories(),
          getAdminProductBrands(),
          getAdminProductSuppliers(),
        ]);

      if (!active) return;

      if (categoryResult.status === "fulfilled") {
        setCategories(categoryResult.value);
      } else {
        setError(
          categoryResult.reason instanceof Error
            ? categoryResult.reason.message
            : "تعذر تحميل الأقسام.",
        );
      }

      const warnings: string[] = [];
      if (brandResult.status === "fulfilled") {
        setBrands(brandResult.value);
      } else {
        warnings.push(
          "تعذر تحميل العلامات التجارية؛ يمكنك إنشاء المنتج دون ربط علامة.",
        );
      }

      if (supplierResult.status === "fulfilled") {
        setSuppliers(supplierResult.value);
      } else {
        warnings.push(
          "تعذر تحميل الموردين المؤهلين للتنفيذ؛ يمكنك حفظ المنتج كمسودة دون ربط مورد.",
        );
      }

      setReferenceWarning(warnings.join(" "));
      setLoadingCategories(false);
      setLoadingReferences(false);
    }

    void loadReferences();

    return () => {
      active = false;
    };
  }, []);

  const flatCategories = useMemo(
    () => flattenCategoryTree(categories),
    [categories],
  );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const parsedPrice = Number(price);
    const parsedCategory = Number(categoryId);
    const parsedBrandId = brandId.trim() ? Number(brandId) : undefined;
    const parsedSupplierId = supplierId.trim() ? Number(supplierId) : undefined;
    const parsedSupplierCost = supplierCost.trim()
      ? Number(supplierCost)
      : undefined;
    if (!name.trim()) return setError("اسم المنتج مطلوب.");
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0)
      return setError("أدخل سعر بيع صحيحاً وغير سالب.");
    if (!Number.isInteger(parsedCategory) || parsedCategory < 1)
      return setError("اختر قسماً صالحاً.");
    if (
      parsedBrandId !== undefined &&
      (!Number.isInteger(parsedBrandId) || parsedBrandId < 1)
    )
      return setError("معرّف العلامة التجارية يجب أن يكون رقماً صحيحاً موجباً.");
    if (
      parsedSupplierId !== undefined &&
      (!Number.isInteger(parsedSupplierId) || parsedSupplierId < 1)
    )
      return setError("معرّف المورد يجب أن يكون رقماً صحيحاً موجباً.");
    if (
      parsedSupplierCost !== undefined &&
      (!Number.isFinite(parsedSupplierCost) || parsedSupplierCost <= 0)
    )
      return setError("تكلفة المورد يجب أن تكون أكبر من صفر.");
    if (parsedSupplierCost !== undefined && parsedPrice < parsedSupplierCost)
      return setError("سعر البيع لا يمكن أن يكون أقل من تكلفة المورد.");
    if (parsedSupplierId !== undefined && !supplierSku.trim())
      return setError("SKU المورد مطلوب عند ربط المنتج بمورد.");
    if (supplierProductId.trim() && parsedSupplierId === undefined)
      return setError("معرّف المنتج لدى المورد يتطلب تحديد المورد.");

    setSaving(true);
    try {
      const created = await createAdminProduct({
        name: name.trim(),
        description: description.trim() || undefined,
        price: parsedPrice,
        currency: "SAR",
        categoryId: parsedCategory,
        brandId: parsedBrandId,
        sku: sku.trim() || undefined,
        imageUrl: imageUrl.trim() || undefined,
        supplierId: parsedSupplierId,
        supplierSku: supplierSku.trim() || undefined,
        supplierProductId: supplierProductId.trim() || undefined,
        supplierCost: parsedSupplierCost,
      });
      router.push(`/admin/products/${created.id}` as Route);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "تعذر إنشاء المنتج. لم يتم تأكيد الحفظ من الخادم.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminShell>
      <main dir="rtl" className="min-h-screen bg-background">
        <AdminPageHeader
          eyebrow="الكتالوج"
          title="إضافة منتج جديد"
          description="إنشاء مسودة منتج في كتالوج المتجر. ينشئ الخادم رمز SKU تلقائياً عند تركه فارغاً، ولا يتم نشر المنتج تلقائياً."
          actions={
            <Link
              href="/admin/products"
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-neutral-200 bg-surface px-4 text-body-sm font-semibold text-foreground hover:bg-neutral-50"
            >
              <ArrowRight className="h-4 w-4" aria-hidden="true" /> العودة
              للمنتجات
            </Link>
          }
        />
        <div className="container-shell py-7">
          {error ? (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-danger-100 bg-danger-surface p-4 text-body-sm text-danger-700"
            >
              {error}
            </div>
          ) : null}
          {referenceWarning ? (
            <div
              role="status"
              className="mb-5 rounded-xl border border-warning-100 bg-warning-50 p-4 text-body-sm text-warning-700"
            >
              {referenceWarning}
            </div>
          ) : null}
          <form
            onSubmit={submit}
            className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(280px,0.8fr)]"
          >
            <section className="rounded-2xl border border-neutral-200 bg-surface p-5 sm:p-6">
              <div className="mb-6 flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-brand">
                  <PackagePlus className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-h3 font-bold">المعلومات الأساسية</h2>
                  <p className="mt-1 text-caption text-muted-foreground">
                    الحقول المطلوبة لإنشاء المنتج على الخادم.
                  </p>
                </div>
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field
                  label="اسم المنتج"
                  value={name}
                  onChange={setName}
                  required
                />
                <label className="block text-body-sm font-semibold">
                  القسم *
                  <select
                    required
                    disabled={loadingCategories}
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className={controlClass}
                  >
                    <option value="">
                      {loadingCategories ? "جارٍ تحميل الأقسام…" : "اختر القسم"}
                    </option>
                    {flatCategories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </label>
                <Field
                  label="سعر البيع (SAR)"
                  value={price}
                  onChange={setPrice}
                  type="number"
                  min="0"
                  step="0.01"
                  required
                />
                <Field
                  label="رمز SKU (اختياري)"
                  value={sku}
                  onChange={setSku}
                  placeholder="يُنشأ تلقائياً عند تركه فارغاً"
                />
                <label className="block text-body-sm font-semibold">
                  العلامة التجارية (اختياري)
                  <select
                    value={brandId}
                    onChange={(event) => setBrandId(event.target.value)}
                    disabled={loadingReferences}
                    className={controlClass}
                  >
                    <option value="">
                      {loadingReferences
                        ? "جارٍ تحميل العلامات…"
                        : "بدون علامة تجارية"}
                    </option>
                    {brands.map((brand) => (
                      <option key={brand.id} value={brand.id}>
                        {brand.name}
                      </option>
                    ))}
                  </select>
                </label>
                <Field
                  label="رابط الصورة الرئيسية (اختياري)"
                  value={imageUrl}
                  onChange={setImageUrl}
                  type="url"
                />
              </div>
              <label className="mt-5 block text-body-sm font-semibold">
                وصف المنتج
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={5}
                  className={controlClass + " h-auto py-3"}
                  placeholder="اكتب وصفاً واضحاً ودقيقاً للمنتج…"
                />
              </label>
            </section>

            <aside className="space-y-5">
              <section className="rounded-2xl border border-neutral-200 bg-surface p-5">
                <div className="mb-4 flex items-center gap-2">
                  <ImagePlus className="h-5 w-5 text-neutral-500" />
                  <h2 className="font-bold">بيانات التوريد الداخلية</h2>
                </div>
                <p className="mb-4 text-caption leading-5 text-muted-foreground">
                  ربط المورد اختياري. هذه البيانات داخلية ولا تنشئ حساباً للمورد.
                </p>
                <div className="space-y-4">
                  <label className="block text-body-sm font-semibold">
                    المورد المرتبط (اختياري)
                    <select
                      value={supplierId}
                      onChange={(event) => {
                        const nextSupplierId = event.target.value;
                        setSupplierId(nextSupplierId);
                        if (!nextSupplierId) {
                          setSupplierSku("");
                          setSupplierProductId("");
                          setSupplierCost("");
                        }
                      }}
                      disabled={loadingReferences}
                      className={controlClass}
                    >
                      <option value="">
                        {loadingReferences
                          ? "جارٍ تحميل الموردين…"
                          : "بدون ربط بمورد"}
                      </option>
                      {suppliers.map((supplier) => (
                        <option key={supplier.id} value={supplier.id}>
                          {supplier.name} ({supplier.externalCode})
                        </option>
                      ))}
                    </select>
                  </label>
                  {supplierId ? (
                    <>
                      <Field
                        label="SKU المورد"
                        value={supplierSku}
                        onChange={setSupplierSku}
                      />
                      <Field
                        label="معرّف المنتج لدى المورد"
                        value={supplierProductId}
                        onChange={setSupplierProductId}
                      />
                      <Field
                        label="تكلفة المورد (SAR)"
                        value={supplierCost}
                        onChange={setSupplierCost}
                        type="number"
                        min="0.01"
                        step="0.01"
                      />
                    </>
                  ) : null}
                </div>
              </section>
              <section className="rounded-2xl border border-warning-100 bg-warning-50 p-4">
                <p className="text-body-sm font-bold text-warning-700">
                  حالة المنتج بعد الإنشاء
                </p>
                <p className="mt-1 text-caption leading-5 text-neutral-600">
                  سيُنشأ المنتج كمسودة (DRAFT). لا يظهر للعملاء حتى استكمال
                  متطلبات التفعيل والنشر من خلال المسار المعتمد.
                </p>
              </section>
              <button
                type="submit"
                disabled={
                  saving ||
                  loadingCategories ||
                  loadingReferences ||
                  flatCategories.length === 0
                }
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 text-body-sm font-bold text-white transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                {saving ? "جارٍ إنشاء المنتج…" : "إنشاء مسودة المنتج"}
              </button>
            </aside>
          </form>
        </div>
      </main>
    </AdminShell>
  );
}

const controlClass =
  "mt-2 h-11 w-full rounded-xl border border-neutral-200 bg-surface px-3 text-body-sm font-normal text-foreground outline-none transition focus:border-primary-300 focus:ring-2 focus:ring-primary-100 disabled:opacity-60";

function Field({
  label,
  value,
  onChange,
  type = "text",
  required = false,
  min,
  step,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  required?: boolean;
  min?: string;
  step?: string;
  placeholder?: string;
}) {
  return (
    <label className="block text-body-sm font-semibold text-foreground">
      {label}
      <input
        type={type}
        required={required}
        min={min}
        step={step}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className={controlClass}
      />
    </label>
  );
}
