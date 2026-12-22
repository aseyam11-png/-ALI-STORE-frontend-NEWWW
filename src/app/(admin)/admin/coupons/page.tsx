"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Plus, RefreshCcw, Tag, TicketPercent } from "lucide-react";

import { AdminShell } from "@/components/layout/AdminShell";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminMetricCard } from "@/components/admin/AdminMetricCard";
import { AdminStatusPill } from "@/components/admin/AdminStatusPill";
import {
  createAdminCoupon,
  getAdminCoupons,
  toggleAdminCouponStatus,
  type AdminCoupon,
} from "@/features/admin/coupons/services/admin-coupon-api.service";

function formatLocalDateTime(value: string) {
  return value.replace("T", " ");
}

export default function AdminCouponsPage() {
  const [coupons, setCoupons] = useState<AdminCoupon[]>([]);
  const [code, setCode] = useState("");
  const [discount, setDiscount] = useState("10");
  const [expirationDate, setExpirationDate] = useState("");
  const [usageLimit, setUsageLimit] = useState("");
  const [minimumOrderAmount, setMinimumOrderAmount] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function refresh() {
    setLoading(true);
    setError("");
    try {
      setCoupons(await getAdminCoupons());
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر تحميل القسائم.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    getAdminCoupons()
      .then((result) => {
        if (active) setCoupons(result);
      })
      .catch((err) => {
        if (active)
          setError(err instanceof Error ? err.message : "تعذر تحميل القسائم.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function createCoupon(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");

    const percentage = Number(discount);
    const limit = usageLimit.trim() ? Number(usageLimit) : undefined;
    const minimum = minimumOrderAmount.trim()
      ? Number(minimumOrderAmount)
      : undefined;

    if (!code.trim()) return setError("رمز القسيمة مطلوب.");
    if (!Number.isFinite(percentage) || percentage <= 0 || percentage > 100) {
      return setError("نسبة الخصم يجب أن تكون أكبر من صفر ولا تتجاوز 100%.");
    }
    if (!expirationDate) return setError("تاريخ انتهاء القسيمة مطلوب.");
    if (limit !== undefined && (!Number.isInteger(limit) || limit < 1)) {
      return setError("حد الاستخدام يجب أن يكون عدداً صحيحاً يبدأ من 1.");
    }
    if (minimum !== undefined && (!Number.isFinite(minimum) || minimum < 0)) {
      return setError("الحد الأدنى للطلب يجب أن يكون صفراً أو أكبر.");
    }

    setSaving(true);
    try {
      const localDateTime =
        expirationDate.length === 16 ? expirationDate + ":00" : expirationDate;
      const created = await createAdminCoupon({
        code: code.trim().toUpperCase(),
        discountPercentage: percentage,
        expirationDate: localDateTime,
        ...(limit !== undefined ? { usageLimit: limit } : {}),
        ...(minimum !== undefined ? { minimumOrderAmount: minimum } : {}),
      });
      setCoupons((current) => [
        created,
        ...current.filter((item) => item.id !== created.id),
      ]);
      setCode("");
      setDiscount("10");
      setExpirationDate("");
      setUsageLimit("");
      setMinimumOrderAmount("");
      setNotice("تم إنشاء القسيمة وحفظها في الخادم.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "تعذر إنشاء القسيمة. لم يتم تأكيد الحفظ.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(coupon: AdminCoupon) {
    const nextAction = coupon.isActive ? "إيقاف" : "تفعيل";
    if (!window.confirm(`هل تريد ${nextAction} القسيمة ${coupon.code}؟`))
      return;
    setBusyId(coupon.id);
    setError("");
    setNotice("");
    try {
      const updated = await toggleAdminCouponStatus(coupon.id);
      setCoupons((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر تغيير حالة القسيمة.");
    } finally {
      setBusyId(null);
    }
  }

  const activeCount = useMemo(
    () => coupons.filter((item) => item.isActive).length,
    [coupons],
  );
  const totalRedemptions = useMemo(
    () => coupons.reduce((total, item) => total + (item.timesUsed || 0), 0),
    [coupons],
  );

  return (
    <AdminShell>
      <main className="min-h-screen bg-background">
        <AdminPageHeader
          eyebrow="التسويق"
          title="القسائم والخصومات"
          description="إنشاء قسائم خصم نسبية ومتابعة الاستخدام وتفعيلها أو إيقافها عبر خدمات الخادم."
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
              icon={Tag}
              label="إجمالي القسائم"
              value={String(coupons.length)}
              detail="من قاعدة البيانات"
            />
            <AdminMetricCard
              icon={TicketPercent}
              label="القسائم المفعّلة"
              value={String(activeCount)}
              tone="success"
            />
            <AdminMetricCard
              icon={TicketPercent}
              label="مرات الاستخدام المسجلة"
              value={String(totalRedemptions)}
            />
          </div>

          <section className="mt-7 rounded-2xl border border-neutral-200 bg-surface p-5 shadow-raised sm:p-6">
            <div className="mb-5 flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-brand">
                <Plus className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-h3 font-bold text-foreground">
                  إنشاء قسيمة
                </h2>
                <p className="mt-1 text-caption text-muted-foreground">
                  الخصم المدعوم في عقد الخادم الحالي هو نسبة مئوية.
                </p>
              </div>
            </div>
            <form
              onSubmit={createCoupon}
              className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
            >
              <Field
                label="رمز القسيمة"
                value={code}
                onChange={setCode}
                required
                placeholder="مثال: WELCOME10"
              />
              <Field
                label="نسبة الخصم (%)"
                value={discount}
                onChange={setDiscount}
                type="number"
                min="0.01"
                max="100"
                step="0.01"
                required
              />
              <Field
                label="انتهاء الصلاحية (توقيت الخادم)"
                value={expirationDate}
                onChange={setExpirationDate}
                type="datetime-local"
                required
              />
              <Field
                label="حد الاستخدام (اختياري)"
                value={usageLimit}
                onChange={setUsageLimit}
                type="number"
                min="1"
                step="1"
                placeholder="فارغ = غير محدود"
              />
              <Field
                label="الحد الأدنى للطلب (SAR)"
                value={minimumOrderAmount}
                onChange={setMinimumOrderAmount}
                type="number"
                min="0"
                step="0.01"
                placeholder="اختياري"
              />
              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 text-body-sm font-semibold text-white transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  {saving ? "جارٍ الحفظ…" : "إنشاء القسيمة"}
                </button>
              </div>
            </form>
            <p className="mt-4 text-caption leading-5 text-muted-foreground">
              تنبيه عقد API: حقل الانتهاء يصل إلى الخادم كـ LocalDateTime بلا
              منطقة زمنية، لذلك يجب إدخاله بحسب ساعة بيئة Backend المعتمدة.
              الخادم يعيد التحقق من أن التاريخ مستقبلي.
            </p>
          </section>

          <section className="mt-7 overflow-hidden rounded-2xl border border-neutral-200 bg-surface shadow-raised">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 px-5 py-4 sm:px-6">
              <div>
                <h2 className="text-h3 font-bold text-foreground">
                  القسائم الحالية
                </h2>
                <p className="mt-1 text-caption text-muted-foreground">
                  لا يتم حذف القسائم من هذه الواجهة؛ يمكن إيقافها مع الاحتفاظ
                  بسجل الاستخدام.
                </p>
              </div>
              <span className="rounded-full bg-neutral-100 px-3 py-1 text-caption font-medium text-neutral-600">
                {coupons.length} قسيمة
              </span>
            </div>
            {loading ? (
              <div
                className="p-8 text-center text-body-sm text-muted-foreground"
                role="status"
              >
                جارٍ تحميل القسائم…
              </div>
            ) : coupons.length === 0 ? (
              <div className="p-12 text-center text-body-sm text-muted-foreground">
                لا توجد قسائم محفوظة حالياً.
              </div>
            ) : (
              <div className="divide-y divide-neutral-100">
                {coupons.map((coupon) => (
                  <article
                    key={coupon.id}
                    className="flex flex-col gap-4 p-5 transition-colors hover:bg-neutral-50 sm:flex-row sm:items-center sm:justify-between sm:px-6"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-mono text-body font-bold text-foreground">
                          {coupon.code}
                        </p>
                        <AdminStatusPill
                          label={coupon.isActive ? "مفعّلة" : "متوقفة"}
                          tone={coupon.isActive ? "success" : "neutral"}
                        />
                      </div>
                      <p className="mt-1 text-body-sm text-muted-foreground">
                        خصم {coupon.discountPercentage}% · استخدمت{" "}
                        {coupon.timesUsed} مرة
                        {coupon.usageLimit ? ` من ${coupon.usageLimit}` : ""}
                      </p>
                      <p className="mt-1 text-caption text-muted-foreground">
                        تنتهي: {formatLocalDateTime(coupon.expirationDate)}
                        {coupon.minimumOrderAmount != null
                          ? ` · حد أدنى ${coupon.minimumOrderAmount} SAR`
                          : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busyId === coupon.id}
                      onClick={() => void toggleStatus(coupon)}
                      className={`inline-flex h-10 shrink-0 items-center justify-center rounded-xl border px-4 text-body-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${coupon.isActive ? "border-danger-100 text-danger-700 hover:bg-danger-surface" : "border-success-100 text-success-700 hover:bg-success-surface"}`}
                    >
                      {busyId === coupon.id
                        ? "جارٍ الحفظ…"
                        : coupon.isActive
                          ? "إيقاف القسيمة"
                          : "تفعيل القسيمة"}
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
  min,
  max,
  step,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  required?: boolean;
  min?: string;
  max?: string;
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
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="mt-2 h-11 w-full rounded-xl border border-neutral-200 bg-surface px-3 text-body-sm font-normal text-foreground outline-none transition focus:border-primary-300 focus:ring-2 focus:ring-primary-100"
      />
    </label>
  );
}
