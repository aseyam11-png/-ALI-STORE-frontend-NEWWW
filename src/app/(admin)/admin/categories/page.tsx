"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { FolderTree, Pencil, RefreshCcw, Save, X } from "lucide-react";

import { AdminShell } from "@/components/layout/AdminShell";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminMetricCard } from "@/components/admin/AdminMetricCard";
import { AdminStatusPill } from "@/components/admin/AdminStatusPill";
import {
  createAdminCategory,
  getAdminCategories,
  setAdminCategoryActive,
  updateAdminCategory,
  type AdminCategory,
} from "@/features/admin/categories/services/admin-category-api.service";

function countDescendants(categoryId: number, categories: AdminCategory[]) {
  const found = new Set<number>();
  const queue = [categoryId];
  while (queue.length > 0) {
    const parentId = queue.shift();
    for (const category of categories) {
      if (category.parentId === parentId && !found.has(category.id)) {
        found.add(category.id);
        queue.push(category.id);
      }
    }
  }
  return found.size;
}

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [parentId, setParentId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function refresh() {
    setLoading(true);
    setError("");
    try {
      setCategories(await getAdminCategories());
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر تحميل التصنيفات.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    getAdminCategories()
      .then((result) => {
        if (active) setCategories(result);
      })
      .catch((err) => {
        if (active)
          setError(
            err instanceof Error ? err.message : "تعذر تحميل التصنيفات.",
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
    setSlug("");
    setDescription("");
    setImageUrl("");
    setParentId("");
    setError("");
  }

  function editCategory(category: AdminCategory) {
    setEditingId(category.id);
    setName(category.name);
    setSlug(category.slug);
    setDescription(category.description ?? "");
    setImageUrl(category.imageUrl ?? "");
    setParentId("");
    setError("");
    setNotice("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    if (!name.trim()) {
      setError("اسم التصنيف مطلوب.");
      return;
    }

    setSaving(true);
    try {
      const saved =
        editingId === null
          ? await createAdminCategory({
              name: name.trim(),
              ...(slug.trim() ? { slug: slug.trim() } : {}),
              ...(description.trim()
                ? { description: description.trim() }
                : {}),
              ...(imageUrl.trim() ? { imageUrl: imageUrl.trim() } : {}),
              ...(parentId ? { parentId: Number(parentId) } : {}),
            })
          : await updateAdminCategory(editingId, {
              name: name.trim(),
              description: description.trim(),
              imageUrl: imageUrl.trim(),
            });
      setCategories((current) =>
        editingId === null
          ? [...current, saved].sort((a, b) => a.name.localeCompare(b.name))
          : current.map((category) =>
              category.id === saved.id ? saved : category,
            ),
      );
      setNotice(editingId === null ? "تم إنشاء التصنيف." : "تم تحديث التصنيف.");
      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر حفظ التصنيف.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(category: AdminCategory) {
    const nextActive = !category.active;
    const childCount = countDescendants(category.id, categories);
    const warning =
      !nextActive && childCount > 0
        ? `تعطيل هذا التصنيف قد يخفي ${childCount} من التصنيفات التابعة من واجهة المتجر. هل تريد المتابعة؟`
        : `هل تريد ${nextActive ? "تفعيل" : "تعطيل"} التصنيف "${category.name}"؟`;
    if (!window.confirm(warning)) return;

    setBusyId(category.id);
    setError("");
    setNotice("");
    try {
      const updated = await setAdminCategoryActive(category.id, nextActive);
      setCategories((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      setNotice(nextActive ? "تم تفعيل التصنيف." : "تم تعطيل التصنيف.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر تغيير حالة التصنيف.");
    } finally {
      setBusyId(null);
    }
  }

  const activeCount = useMemo(
    () => categories.filter((category) => category.active).length,
    [categories],
  );
  const rootCount = useMemo(
    () => categories.filter((category) => category.parentId == null).length,
    [categories],
  );
  const availableParents = categories.filter(
    (category) => category.active && category.id !== editingId,
  );

  return (
    <AdminShell>
      <main className="min-h-screen bg-background">
        <AdminPageHeader
          eyebrow="الكتالوج"
          title="إدارة التصنيفات"
          description="إدارة شجرة تصنيفات المتجر وروابطها الهرمية وحالة ظهورها للعملاء."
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

          <div className="grid gap-4 sm:grid-cols-3">
            <AdminMetricCard
              icon={FolderTree}
              label="إجمالي التصنيفات"
              value={String(categories.length)}
              detail="من قاعدة البيانات"
            />
            <AdminMetricCard
              icon={FolderTree}
              label="تصنيفات مفعّلة"
              value={String(activeCount)}
              tone="success"
            />
            <AdminMetricCard
              icon={FolderTree}
              label="تصنيفات رئيسية"
              value={String(rootCount)}
            />
          </div>

          <section className="mt-7 rounded-2xl border border-neutral-200 bg-surface p-5 shadow-raised sm:p-6">
            <div className="mb-5 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-h3 font-bold text-foreground">
                  {editingId === null
                    ? "إضافة تصنيف"
                    : `تعديل التصنيف #${editingId}`}
                </h2>
                <p className="mt-1 text-caption text-muted-foreground">
                  المعرّف المختصر ينشئه الخادم تلقائياً عند تركه فارغاً.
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
            <form
              onSubmit={submit}
              className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
            >
              <Field
                label="اسم التصنيف"
                value={name}
                onChange={setName}
                required
              />
              {editingId === null ? (
                <Field label="Slug (اختياري)" value={slug} onChange={setSlug} />
              ) : (
                <div className="rounded-xl border border-neutral-100 bg-neutral-50 p-3">
                  <p className="text-label font-semibold text-neutral-500">
                    Slug الحالي
                  </p>
                  <p className="mt-2 break-all font-mono text-body-sm text-foreground">
                    {slug}
                  </p>
                </div>
              )}
              <Field
                label="رابط صورة التصنيف (اختياري)"
                value={imageUrl}
                onChange={setImageUrl}
                type="url"
              />
              {editingId === null ? (
                <label className="block text-body-sm font-semibold text-foreground">
                  التصنيف الأب (اختياري)
                  <select
                    value={parentId}
                    onChange={(event) => setParentId(event.target.value)}
                    className="mt-2 h-11 w-full rounded-xl border border-neutral-200 bg-surface px-3 text-body-sm font-normal outline-none focus:border-primary-300 focus:ring-2 focus:ring-primary-100"
                  >
                    <option value="">تصنيف رئيسي</option>
                    {availableParents.map((parent) => (
                      <option key={parent.id} value={parent.id}>
                        {parent.name}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <div className="rounded-xl border border-neutral-100 bg-neutral-50 p-3">
                  <p className="text-label font-semibold text-neutral-500">
                    التصنيف الأب
                  </p>
                  <p className="mt-2 text-body-sm text-foreground">
                    {categories.find((item) => item.id === editingId)
                      ?.parentName ?? "تصنيف رئيسي"}
                  </p>
                  <p className="mt-1 text-caption text-muted-foreground">
                    واجهة هذه المرحلة تُبقي علاقة الأب الحالية أثناء تعديل الاسم
                    والوصف والصورة.
                  </p>
                </div>
              )}
              <label className="block text-body-sm font-semibold text-foreground sm:col-span-2 xl:col-span-3">
                الوصف
                <textarea
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  rows={3}
                  className="mt-2 w-full rounded-xl border border-neutral-200 bg-surface px-3 py-3 text-body-sm font-normal text-foreground outline-none transition focus:border-primary-300 focus:ring-2 focus:ring-primary-100"
                />
              </label>
              <div className="sm:col-span-2 xl:col-span-3">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand px-5 text-body-sm font-semibold text-white transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Save className="h-4 w-4" aria-hidden="true" />
                  {saving
                    ? "جارٍ الحفظ…"
                    : editingId === null
                      ? "إنشاء التصنيف"
                      : "حفظ التعديلات"}
                </button>
              </div>
            </form>
          </section>

          <section className="mt-7 overflow-hidden rounded-2xl border border-neutral-200 bg-surface shadow-raised">
            <div className="border-b border-neutral-100 px-5 py-4 sm:px-6">
              <h2 className="text-h3 font-bold text-foreground">
                شجرة التصنيفات
              </h2>
              <p className="mt-1 text-caption text-muted-foreground">
                تعرض القائمة كل التصنيفات بما فيها غير المفعّلة.
              </p>
            </div>
            {loading ? (
              <div
                className="p-8 text-center text-body-sm text-muted-foreground"
                role="status"
              >
                جارٍ تحميل التصنيفات…
              </div>
            ) : categories.length === 0 ? (
              <div className="p-12 text-center text-body-sm text-muted-foreground">
                لا توجد تصنيفات مسجلة.
              </div>
            ) : (
              <div className="divide-y divide-neutral-100">
                {categories.map((category) => {
                  const childCount = countDescendants(category.id, categories);
                  return (
                    <article
                      key={category.id}
                      className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-bold text-foreground">
                            {category.name}
                          </p>
                          <span className="text-caption text-muted-foreground">
                            #{category.id}
                          </span>
                          <AdminStatusPill
                            label={category.active ? "مفعّل" : "معطّل"}
                            tone={category.active ? "success" : "neutral"}
                          />
                        </div>
                        <p className="mt-1 font-mono text-caption text-muted-foreground">
                          {category.slug}
                        </p>
                        <p className="mt-1 text-caption text-muted-foreground">
                          {category.parentName
                            ? `تابع لـ ${category.parentName}`
                            : "تصنيف رئيسي"}{" "}
                          {`· ${childCount} فروع تابعة`}
                        </p>
                        {category.description ? (
                          <p className="mt-2 text-body-sm text-muted-foreground">
                            {category.description}
                          </p>
                        ) : null}
                      </div>
                      <div className="flex shrink-0 flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => editCategory(category)}
                          className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-neutral-200 px-3 text-caption font-semibold text-neutral-700 transition hover:bg-neutral-50"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />{" "}
                          تعديل
                        </button>
                        <button
                          type="button"
                          disabled={busyId === category.id}
                          onClick={() => void toggleActive(category)}
                          className={`inline-flex h-9 items-center justify-center rounded-lg border px-3 text-caption font-semibold transition disabled:opacity-50 ${category.active ? "border-danger-100 text-danger-700 hover:bg-danger-surface" : "border-success-100 text-success-700 hover:bg-success-surface"}`}
                        >
                          {busyId === category.id
                            ? "جارٍ الحفظ…"
                            : category.active
                              ? "تعطيل"
                              : "تفعيل"}
                        </button>
                      </div>
                    </article>
                  );
                })}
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
