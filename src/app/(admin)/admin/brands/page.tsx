"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Award, Pencil, RefreshCcw, Save, X } from "lucide-react";

import { AdminShell } from "@/components/layout/AdminShell";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminMetricCard } from "@/components/admin/AdminMetricCard";
import {
  createAdminBrand,
  getAdminBrands,
  updateAdminBrand,
  type AdminBrand,
} from "@/features/admin/brands/services/admin-brand-api.service";

export default function AdminBrandsPage() {
  const [brands, setBrands] = useState<AdminBrand[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const brandsWithLogo = brands.filter((brand) =>
    Boolean(brand.logoUrl),
  ).length;

  async function refresh() {
    setLoading(true);
    setError("");
    try {
      setBrands(await getAdminBrands());
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "تعذر تحميل العلامات التجارية.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    getAdminBrands()
      .then((result) => {
        if (active) setBrands(result);
      })
      .catch((err) => {
        if (active)
          setError(
            err instanceof Error
              ? err.message
              : "تعذر تحميل العلامات التجارية.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function resetForm() {
    setEditingId(null);
    setName("");
    setDescription("");
    setLogoUrl("");
    setError("");
  }

  function editBrand(brand: AdminBrand) {
    setEditingId(brand.id);
    setName(brand.name);
    setDescription(brand.description ?? "");
    setLogoUrl(brand.logoUrl ?? "");
    setError("");
    setNotice("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    if (!name.trim()) {
      setError("اسم العلامة التجارية مطلوب.");
      return;
    }

    setSaving(true);
    const input = {
      name: name.trim(),
      ...(description.trim() ? { description: description.trim() } : {}),
      ...(logoUrl.trim() ? { logoUrl: logoUrl.trim() } : {}),
    };
    try {
      const saved =
        editingId === null
          ? await createAdminBrand(input)
          : await updateAdminBrand(editingId, input);
      setBrands((current) =>
        editingId === null
          ? [...current, saved].sort((a, b) => a.name.localeCompare(b.name))
          : current.map((brand) => (brand.id === saved.id ? saved : brand)),
      );
      setNotice(
        editingId === null
          ? "تم إنشاء العلامة التجارية."
          : "تم تحديث العلامة التجارية.",
      );
      resetForm();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "تعذر حفظ العلامة التجارية.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminShell>
      <main className="min-h-screen bg-background">
        <AdminPageHeader
          eyebrow="الكتالوج"
          title="العلامات التجارية"
          description="إدارة أسماء العلامات ووصفها وشعارها من سجل العلامات المرتبط بكتالوج المنتجات."
          actions={
            <button
              type="button"
              onClick={() => void refresh()}
              disabled={loading}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-neutral-200 bg-surface px-4 text-body-sm font-medium text-neutral-700 transition hover:border-primary-200 hover:bg-primary-50 hover:text-brand disabled:opacity-50"
            >
              <RefreshCcw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              تحديث
            </button>
          }
        />
        <div className="container-shell py-8">
          {error ? (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-danger-100 bg-danger-surface p-4 text-body-sm font-medium text-danger-700"
            >
              {error}
            </div>
          ) : null}
          {notice ? (
            <div
              role="status"
              className="mb-5 rounded-xl border border-success-100 bg-success-surface p-4 text-body-sm font-medium text-success-700"
            >
              {notice}
            </div>
          ) : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <AdminMetricCard
              icon={Award}
              label="العلامات المسجلة"
              value={String(brands.length)}
              detail="من قاعدة البيانات"
            />
            <AdminMetricCard
              icon={Award}
              label="لها شعار مسجل"
              value={String(brandsWithLogo)}
            />
          </div>

          <section className="mt-7 rounded-2xl border border-neutral-200 bg-surface p-5 shadow-raised sm:p-6">
            <div className="mb-5 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-h3 font-bold text-foreground">
                  {editingId === null
                    ? "إضافة علامة تجارية"
                    : `تعديل العلامة #${editingId}`}
                </h2>
                <p className="mt-1 text-caption text-muted-foreground">
                  يتم إنشاء العلامة أو تحديثها مباشرة عبر API الإدارة.
                </p>
              </div>
              {editingId !== null ? (
                <button
                  type="button"
                  onClick={resetForm}
                  className="inline-flex h-9 items-center gap-2 rounded-lg border border-neutral-200 px-3 text-caption font-semibold text-neutral-600 hover:bg-neutral-50"
                >
                  <X className="h-4 w-4" aria-hidden="true" /> إلغاء
                </button>
              ) : null}
            </div>
            <form onSubmit={submit} className="grid gap-4 md:grid-cols-2">
              <Field
                label="اسم العلامة"
                value={name}
                onChange={setName}
                required
              />
              <Field
                label="رابط الشعار (اختياري)"
                value={logoUrl}
                onChange={setLogoUrl}
                type="url"
              />
              <label className="block text-body-sm font-semibold text-foreground md:col-span-2">
                الوصف
                <textarea
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  rows={3}
                  className="mt-2 w-full rounded-xl border border-neutral-200 bg-surface px-3 py-3 text-body-sm font-normal text-foreground outline-none transition focus:border-primary-300 focus:ring-2 focus:ring-primary-100"
                />
              </label>
              <div className="md:col-span-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand px-5 text-body-sm font-semibold text-white transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Save className="h-4 w-4" aria-hidden="true" />
                  {saving
                    ? "جارٍ الحفظ…"
                    : editingId === null
                      ? "إنشاء العلامة"
                      : "حفظ التعديلات"}
                </button>
              </div>
            </form>
            <p className="mt-4 text-caption leading-5 text-muted-foreground">
              لا يوجد حذف من هذه الصفحة؛ قد تكون العلامة مرتبطة بمنتجات وعمليات
              تاريخية.
            </p>
          </section>

          <section className="mt-7 overflow-hidden rounded-2xl border border-neutral-200 bg-surface shadow-raised">
            <div className="border-b border-neutral-100 px-5 py-4 sm:px-6">
              <h2 className="text-h3 font-bold text-foreground">
                سجل العلامات
              </h2>
              <p className="mt-1 text-caption text-muted-foreground">
                {brands.length} علامة محمّلة من الخادم.
              </p>
            </div>
            {loading ? (
              <div
                className="p-8 text-center text-body-sm text-muted-foreground"
                role="status"
              >
                جارٍ تحميل العلامات…
              </div>
            ) : brands.length === 0 ? (
              <div className="p-12 text-center text-body-sm text-muted-foreground">
                لا توجد علامات تجارية مسجلة.
              </div>
            ) : (
              <div className="divide-y divide-neutral-100">
                {brands.map((brand) => (
                  <article
                    key={brand.id}
                    className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-foreground">{brand.name}</p>
                      <p className="mt-1 text-caption text-muted-foreground">
                        #{brand.id}
                        {brand.logoUrl ? ` · ${brand.logoUrl}` : ""}
                      </p>
                      {brand.description ? (
                        <p className="mt-2 text-body-sm leading-6 text-muted-foreground">
                          {brand.description}
                        </p>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={() => editBrand(brand)}
                      className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-lg border border-neutral-200 px-3 text-caption font-semibold text-neutral-700 transition hover:bg-neutral-50"
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" /> تعديل
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
    </AdminShell>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  required = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  required?: boolean;
}) {
  return (
    <label className="block text-body-sm font-semibold text-foreground">
      {label}
      <input
        type={type}
        value={value}
        required={required}
        onChange={(event) => onChange(event.target.value)}
        className="mt-2 h-11 w-full rounded-xl border border-neutral-200 bg-surface px-3 text-body-sm font-normal text-foreground outline-none transition focus:border-primary-300 focus:ring-2 focus:ring-primary-100"
      />
    </label>
  );
}
