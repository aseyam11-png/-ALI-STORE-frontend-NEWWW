"use client";

import { useEffect, useMemo, useState } from "react";
import { RefreshCcw, Search, Users, UserCheck, UserX } from "lucide-react";

import { AdminShell } from "@/components/layout/AdminShell";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminMetricCard } from "@/components/admin/AdminMetricCard";
import { AdminStatusPill } from "@/components/admin/AdminStatusPill";
import {
  getAdminCustomers,
  toggleAdminCustomerStatus,
  type AdminCustomer,
} from "@/features/admin/customers/services/admin-customer-api.service";

type StatusFilter = "ALL" | "ACTIVE" | "DISABLED";

function customerName(customer: AdminCustomer) {
  return (
    [customer.firstName, customer.lastName].filter(Boolean).join(" ") || "—"
  );
}

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState("");

  async function refresh() {
    setLoading(true);
    setError("");
    try {
      setCustomers(await getAdminCustomers());
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "تعذر تحميل حسابات العملاء.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    getAdminCustomers()
      .then((result) => {
        if (active) setCustomers(result);
      })
      .catch((err) => {
        if (active)
          setError(
            err instanceof Error ? err.message : "تعذر تحميل حسابات العملاء.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function toggleStatus(customer: AdminCustomer) {
    const nextAction = customer.isEnabled ? "تعطيل" : "تفعيل";
    if (
      !window.confirm(`هل تريد ${nextAction} حساب ${customerName(customer)}؟`)
    )
      return;
    setBusyId(customer.id);
    setError("");
    try {
      const updated = await toggleAdminCustomerStatus(customer.id);
      setCustomers((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "رفض الخادم تغيير حالة الحساب.",
      );
    } finally {
      setBusyId(null);
    }
  }

  const customerAccounts = useMemo(
    () => customers.filter((item) => item.role === "ROLE_CUSTOMER"),
    [customers],
  );
  const activeCount = customerAccounts.filter((item) => item.isEnabled).length;
  const disabledCount = customerAccounts.length - activeCount;

  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("ar");
    return customerAccounts.filter((customer) => {
      if (statusFilter === "ACTIVE" && !customer.isEnabled) return false;
      if (statusFilter === "DISABLED" && customer.isEnabled) return false;
      if (!needle) return true;
      return [
        customer.id,
        customerName(customer),
        customer.email,
        customer.phoneNumber ?? "",
      ]
        .join(" ")
        .toLocaleLowerCase("ar")
        .includes(needle);
    });
  }, [customerAccounts, query, statusFilter]);

  return (
    <AdminShell>
      <main className="min-h-screen bg-background">
        <AdminPageHeader
          eyebrow="العملاء"
          title="إدارة العملاء"
          description="عرض حسابات العملاء وحالة تفعيلها من قاعدة بيانات المتجر. لا تتضمن هذه الصفحة إدارة أدوار أو إنشاء حسابات إدارية."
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
          <div className="grid gap-4 sm:grid-cols-3">
            <AdminMetricCard
              icon={Users}
              label="حسابات العملاء"
              value={String(customerAccounts.length)}
              detail="من بيانات الخادم"
            />
            <AdminMetricCard
              icon={UserCheck}
              label="حسابات مفعّلة"
              value={String(activeCount)}
              tone="success"
            />
            <AdminMetricCard
              icon={UserX}
              label="حسابات معطّلة"
              value={String(disabledCount)}
              tone="neutral"
            />
          </div>

          <section className="mt-7 overflow-hidden rounded-2xl border border-neutral-200 bg-surface shadow-raised">
            <div className="grid gap-3 border-b border-neutral-100 p-5 md:grid-cols-[minmax(0,1fr)_220px] sm:p-6">
              <label className="relative block">
                <span className="sr-only">ابحث عن عميل</span>
                <Search
                  className="pointer-events-none absolute end-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
                  aria-hidden="true"
                />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="ابحث بالاسم أو البريد أو الهاتف أو رقم الحساب"
                  className="h-11 w-full rounded-xl border border-neutral-200 bg-surface ps-4 pe-10 text-body-sm text-foreground outline-none transition focus:border-primary-300 focus:ring-2 focus:ring-primary-100"
                />
              </label>
              <label className="block">
                <span className="sr-only">تصفية حالة الحساب</span>
                <select
                  value={statusFilter}
                  onChange={(event) =>
                    setStatusFilter(event.target.value as StatusFilter)
                  }
                  className="h-11 w-full rounded-xl border border-neutral-200 bg-surface px-3 text-body-sm text-foreground outline-none focus:border-primary-300 focus:ring-2 focus:ring-primary-100"
                >
                  <option value="ALL">كل الحسابات</option>
                  <option value="ACTIVE">مفعّلة</option>
                  <option value="DISABLED">معطّلة</option>
                </select>
              </label>
            </div>

            {loading ? (
              <div
                className="p-8 text-center text-body-sm text-muted-foreground"
                role="status"
              >
                جارٍ تحميل حسابات العملاء…
              </div>
            ) : filtered.length === 0 ? (
              <div className="p-12 text-center text-body-sm text-muted-foreground">
                {customerAccounts.length === 0
                  ? "لا توجد حسابات عملاء في البيانات التي أعادها الخادم."
                  : "لا توجد حسابات تطابق البحث أو التصفية."}
              </div>
            ) : (
              <div className="divide-y divide-neutral-100">
                {filtered.map((customer) => (
                  <article
                    key={customer.id}
                    className="flex flex-col gap-4 p-5 transition-colors hover:bg-neutral-50 sm:flex-row sm:items-center sm:justify-between sm:px-6"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-bold text-foreground">
                          {customerName(customer)}
                        </p>
                        <span className="text-caption text-muted-foreground">
                          #{customer.id}
                        </span>
                        <AdminStatusPill
                          label={customer.isEnabled ? "مفعّل" : "معطّل"}
                          tone={customer.isEnabled ? "success" : "danger"}
                        />
                      </div>
                      <p className="mt-1 break-all text-body-sm text-muted-foreground">
                        {customer.email}
                      </p>
                      {customer.phoneNumber ? (
                        <p
                          className="mt-1 text-caption text-muted-foreground"
                          dir="ltr"
                        >
                          {customer.phoneNumber}
                        </p>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      disabled={busyId === customer.id}
                      onClick={() => void toggleStatus(customer)}
                      className={`inline-flex h-10 shrink-0 items-center justify-center rounded-xl border px-4 text-body-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${customer.isEnabled ? "border-danger-100 text-danger-700 hover:bg-danger-surface" : "border-success-100 text-success-700 hover:bg-success-surface"}`}
                    >
                      {busyId === customer.id
                        ? "جارٍ الحفظ…"
                        : customer.isEnabled
                          ? "تعطيل الحساب"
                          : "تفعيل الحساب"}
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
