"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Bell, CheckCircle2, RefreshCcw, Send, Users } from "lucide-react";

import { AdminShell } from "@/components/layout/AdminShell";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminMetricCard } from "@/components/admin/AdminMetricCard";
import {
  getAdminCustomers,
  type AdminCustomer,
} from "@/features/admin/customers/services/admin-customer-api.service";
import {
  sendAdminNotification,
  type AdminNotification,
} from "@/features/admin/notifications/services/admin-notification-api.service";

function fullName(customer: AdminCustomer) {
  return (
    [customer.firstName, customer.lastName].filter(Boolean).join(" ") ||
    customer.email
  );
}

export default function AdminNotificationsPage() {
  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [customerSearch, setCustomerSearch] = useState("");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sentNotification, setSentNotification] =
    useState<AdminNotification | null>(null);

  async function refreshCustomers() {
    setLoading(true);
    setError("");
    try {
      const result = await getAdminCustomers();
      const activeCustomers = result.filter(
        (customer) => customer.role === "ROLE_CUSTOMER" && customer.isEnabled,
      );
      setCustomers(activeCustomers);
      setSelectedCustomerId((current) =>
        activeCustomers.some((customer) => String(customer.id) === current)
          ? current
          : "",
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "تعذر تحميل قائمة العملاء.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    getAdminCustomers()
      .then((result) => {
        if (!active) return;
        const activeCustomers = result.filter(
          (customer) => customer.role === "ROLE_CUSTOMER" && customer.isEnabled,
        );
        setCustomers(activeCustomers);
        setSelectedCustomerId((current) =>
          activeCustomers.some((customer) => String(customer.id) === current)
            ? current
            : "",
        );
      })
      .catch((err) => {
        if (active)
          setError(
            err instanceof Error ? err.message : "تعذر تحميل قائمة العملاء.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredCustomers = useMemo(() => {
    const needle = customerSearch.trim().toLocaleLowerCase("ar");
    if (!needle) return customers;
    return customers.filter((customer) =>
      [
        customer.id,
        fullName(customer),
        customer.email,
        customer.phoneNumber ?? "",
      ]
        .join(" ")
        .toLocaleLowerCase("ar")
        .includes(needle),
    );
  }, [customers, customerSearch]);

  const selectedCustomer = customers.find(
    (customer) => String(customer.id) === selectedCustomerId,
  );

  const customerOptions = useMemo(() => {
    if (
      !selectedCustomer ||
      filteredCustomers.some((customer) => customer.id === selectedCustomer.id)
    ) {
      return filteredCustomers;
    }
    return [selectedCustomer, ...filteredCustomers];
  }, [filteredCustomers, selectedCustomer]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSentNotification(null);

    if (!selectedCustomer) {
      setError("اختر عميلاً مفعّلاً قبل إرسال الإشعار.");
      return;
    }
    if (!title.trim()) {
      setError("عنوان الإشعار مطلوب.");
      return;
    }
    if (!message.trim() || message.trim().length > 1000) {
      setError("نص الإشعار مطلوب وبحد أقصى 1000 حرف.");
      return;
    }

    if (
      !window.confirm(
        `سيتم إرسال هذا الإشعار إلى ${fullName(selectedCustomer)} (${selectedCustomer.email}) فقط. هل تريد المتابعة؟`,
      )
    )
      return;

    setSending(true);
    try {
      const saved = await sendAdminNotification({
        userId: selectedCustomer.id,
        title: title.trim(),
        message: message.trim(),
      });
      setSentNotification(saved);
      setTitle("");
      setMessage("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "تعذر إرسال الإشعار. لم يتم تأكيد الحفظ.",
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <AdminShell>
      <main dir="rtl" className="min-h-screen bg-background">
        <AdminPageHeader
          eyebrow="التواصل مع العملاء"
          title="إرسال إشعار"
          description="إرسال إشعار محفوظ إلى عميل واحد مفعّل باستخدام خدمة الإشعارات في Backend."
          actions={
            <button
              type="button"
              onClick={() => void refreshCustomers()}
              disabled={loading}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-neutral-200 bg-surface px-4 text-body-sm font-medium text-neutral-700 transition hover:border-primary-200 hover:bg-primary-50 hover:text-brand disabled:opacity-50"
            >
              <RefreshCcw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              تحديث العملاء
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
          {sentNotification ? (
            <div
              role="status"
              className="rounded-xl border border-success-100 bg-success-surface p-4"
            >
              <div className="flex items-center gap-2 text-body-sm font-bold text-success-700">
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                تم حفظ الإشعار وإرساله إلى حساب العميل المحدد.
              </div>
              <p className="mt-2 text-caption text-success-700">
                رقم الإشعار #{sentNotification.id} · المستلم #
                {sentNotification.userId} · {sentNotification.createdAt}
              </p>
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <AdminMetricCard
              icon={Users}
              label="عملاء مفعّلون"
              value={String(customers.length)}
              detail="المصدر: حسابات العملاء في Backend"
            />
            <AdminMetricCard
              icon={Bell}
              label="حد الرسالة"
              value="1000"
              detail="حرف كحد أقصى حسب مخطط قاعدة البيانات"
            />
          </div>

          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(280px,0.8fr)]">
            <section className="rounded-2xl border border-neutral-200 bg-surface p-5 shadow-raised sm:p-6">
              <div className="mb-5 flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-brand">
                  <Send className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-h3 font-bold text-foreground">
                    إشعار فردي
                  </h2>
                  <p className="mt-1 text-caption text-muted-foreground">
                    لا يوجد إرسال جماعي أو جدولة في عقد الخادم الحالي.
                  </p>
                </div>
              </div>

              {loading ? (
                <div
                  className="py-10 text-center text-body-sm text-muted-foreground"
                  role="status"
                >
                  جارٍ تحميل العملاء…
                </div>
              ) : customers.length === 0 ? (
                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-5 text-body-sm leading-6 text-muted-foreground">
                  لا توجد حسابات عملاء مفعّلة متاحة للإرسال حالياً.
                </div>
              ) : (
                <form onSubmit={submit} className="space-y-4">
                  <label className="block text-body-sm font-semibold text-foreground">
                    ابحث عن العميل
                    <input
                      value={customerSearch}
                      onChange={(event) =>
                        setCustomerSearch(event.target.value)
                      }
                      placeholder="الاسم أو البريد أو الهاتف أو رقم الحساب"
                      className="mt-2 h-11 w-full rounded-xl border border-neutral-200 bg-surface px-3 text-body-sm font-normal outline-none transition focus:border-primary-300 focus:ring-2 focus:ring-primary-100"
                    />
                  </label>

                  <label className="block text-body-sm font-semibold text-foreground">
                    المستلم
                    <select
                      value={selectedCustomerId}
                      onChange={(event) =>
                        setSelectedCustomerId(event.target.value)
                      }
                      required
                      className="mt-2 h-11 w-full rounded-xl border border-neutral-200 bg-surface px-3 text-body-sm font-normal outline-none transition focus:border-primary-300 focus:ring-2 focus:ring-primary-100"
                    >
                      <option value="">اختر عميلاً مفعّلاً</option>
                      {customerOptions.map((customer) => (
                        <option key={customer.id} value={customer.id}>
                          {fullName(customer)} — {customer.email} (#
                          {customer.id})
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block text-body-sm font-semibold text-foreground">
                    عنوان الإشعار
                    <input
                      value={title}
                      onChange={(event) => setTitle(event.target.value)}
                      maxLength={160}
                      required
                      placeholder="مثال: تحديث بخصوص طلبك"
                      className="mt-2 h-11 w-full rounded-xl border border-neutral-200 bg-surface px-3 text-body-sm font-normal outline-none transition focus:border-primary-300 focus:ring-2 focus:ring-primary-100"
                    />
                  </label>

                  <label className="block text-body-sm font-semibold text-foreground">
                    نص الإشعار
                    <textarea
                      value={message}
                      onChange={(event) => setMessage(event.target.value)}
                      maxLength={1000}
                      rows={5}
                      required
                      placeholder="اكتب الرسالة التي ستظهر داخل حساب العميل."
                      className="mt-2 w-full rounded-xl border border-neutral-200 bg-surface px-3 py-3 text-body-sm font-normal leading-6 outline-none transition focus:border-primary-300 focus:ring-2 focus:ring-primary-100"
                    />
                    <span className="mt-1 block text-caption font-normal text-muted-foreground">
                      {message.length} / 1000 حرف
                    </span>
                  </label>

                  <button
                    type="submit"
                    disabled={sending || !selectedCustomer}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 text-body-sm font-bold text-white transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    {sending ? "جارٍ إرسال الإشعار…" : "إرسال الإشعار"}
                  </button>
                </form>
              )}
            </section>

            <aside className="space-y-4 rounded-2xl border border-neutral-200 bg-surface p-5 shadow-raised sm:p-6">
              <h2 className="text-h3 font-bold text-foreground">
                حدود خدمة الإشعارات
              </h2>
              <div className="space-y-3 text-body-sm leading-6 text-muted-foreground">
                <p>
                  يُحفظ الإشعار لمستخدم واحد عبر POST /api/v1/notifications، ولا
                  يُعلن نجاح الإرسال إلا بعد رد الخادم.
                </p>
                <p>
                  تُعرض هنا الحسابات التي تحمل دور العميل وحالة تفعيلها فقط؛ لا
                  تظهر حسابات الإدارة كمستلمين.
                </p>
                <p>
                  لا يوجد endpoint إداري لقراءة سجل الإشعارات المرسلة أو حذفها
                  أو إرسالها لمجموعة؛ لذلك لا تعرض الشاشة سجلاً غير موجود.
                </p>
              </div>
              {selectedCustomer ? (
                <div className="rounded-xl border border-neutral-100 bg-neutral-50 p-4">
                  <p className="text-caption text-muted-foreground">
                    المستلم المحدد
                  </p>
                  <p className="mt-2 font-semibold text-foreground">
                    {fullName(selectedCustomer)}
                  </p>
                  <p className="mt-1 break-all text-caption text-muted-foreground">
                    {selectedCustomer.email}
                  </p>
                </div>
              ) : null}
            </aside>
          </div>
        </div>
      </main>
    </AdminShell>
  );
}
