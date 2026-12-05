"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ClipboardList,
  RefreshCcw,
  RotateCcw,
} from "lucide-react";

import { AdminShell } from "@/components/layout/AdminShell";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminMetricCard } from "@/components/admin/AdminMetricCard";
import { AdminStatusPill } from "@/components/admin/AdminStatusPill";
import {
  getFulfillmentTasksNeedingAttention,
  requeueFulfillmentTaskAfterSupplierConfirmation,
  type AdminFulfillmentAttentionTask,
} from "@/features/admin/fulfillment/services/admin-fulfillment-api.service";

function formatLocalDateTime(value: string) {
  return value?.replace("T", " ") ?? "—";
}

export default function AdminFulfillmentPage() {
  const [tasks, setTasks] = useState<AdminFulfillmentAttentionTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function refresh() {
    setLoading(true);
    setError("");
    try {
      setTasks(await getFulfillmentTasksNeedingAttention());
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر تحميل مهام التنفيذ.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    getFulfillmentTasksNeedingAttention()
      .then((result) => {
        if (active) setTasks(result);
      })
      .catch((err) => {
        if (active)
          setError(
            err instanceof Error ? err.message : "تعذر تحميل مهام التنفيذ.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function requeue(task: AdminFulfillmentAttentionTask) {
    const confirmed = window.confirm(
      `تحقق من المورد خارج النظام أولاً. هل أكد المورد صراحةً أنه لم يقبل الطلب؟\n\nالمهمة #${task.taskId} · الطلب #${task.orderId}\n\nلن يعاد الإرسال إلا بعد تأكيدك هذا الشرط.`,
    );
    if (!confirmed) return;

    setBusyId(task.taskId);
    setError("");
    setNotice("");
    try {
      await requeueFulfillmentTaskAfterSupplierConfirmation(
        task.taskId,
        "تم التحقق يدوياً من المورد وتأكيد عدم قبول الطلب السابق.",
      );
      setNotice(
        `تمت إعادة المهمة #${task.taskId} إلى قائمة الانتظار. سيعالجها عامل التنفيذ وفق إعدادات الخادم.`,
      );
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "رفض الخادم إعادة المهمة.");
    } finally {
      setBusyId(null);
    }
  }

  const failedCount = useMemo(
    () => tasks.filter((task) => task.status === "FAILED").length,
    [tasks],
  );
  const reconciliationCount = tasks.length - failedCount;

  return (
    <AdminShell>
      <main className="min-h-screen bg-background">
        <AdminPageHeader
          eyebrow="التنفيذ"
          title="مهام التنفيذ التي تحتاج تدخلاً"
          description="تعرض المهام الفاشلة أو التي لا يمكن الجزم بنتيجة إرسالها للمورد. لا تُعاد أي مهمة تلقائياً من هذه الصفحة."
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
              icon={ClipboardList}
              label="مهام تحتاج تدخلاً"
              value={String(tasks.length)}
              detail="حتى 20 مهمة من الخادم"
            />
            <AdminMetricCard
              icon={AlertTriangle}
              label="فشلت"
              value={String(failedCount)}
              tone="danger"
            />
            <AdminMetricCard
              icon={AlertTriangle}
              label="تحتاج مطابقة"
              value={String(reconciliationCount)}
              tone="warning"
            />
          </div>

          <section className="mt-7 overflow-hidden rounded-2xl border border-neutral-200 bg-surface shadow-raised">
            <div className="border-b border-neutral-100 px-5 py-4 sm:px-6">
              <h2 className="text-h3 font-bold text-foreground">
                قائمة المهام
              </h2>
              <p className="mt-1 text-caption text-muted-foreground">
                المصدر هو طابور مهام التنفيذ الدائم في Backend، وليس بيانات
                واجهة ثابتة.
              </p>
            </div>
            {loading ? (
              <div
                className="p-8 text-center text-body-sm text-muted-foreground"
                role="status"
              >
                جارٍ تحميل المهام…
              </div>
            ) : tasks.length === 0 ? (
              <div className="p-12 text-center text-body-sm text-muted-foreground">
                لا توجد مهام فاشلة أو بحاجة إلى مطابقة حالياً.
              </div>
            ) : (
              <div className="divide-y divide-neutral-100">
                {tasks.map((task) => (
                  <article
                    key={task.taskId}
                    className="space-y-4 p-5 transition-colors hover:bg-neutral-50 sm:p-6"
                  >
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-bold text-foreground">
                            مهمة #{task.taskId}
                          </p>
                          <AdminStatusPill
                            label={
                              task.status === "FAILED" ? "فشلت" : "تحتاج مطابقة"
                            }
                            tone={
                              task.status === "FAILED" ? "danger" : "warning"
                            }
                          />
                        </div>
                        <p className="mt-2 text-body-sm text-muted-foreground">
                          الطلب #{task.orderId} · الشحنة #{task.shipmentId} ·
                          المورد {task.supplierCode}
                        </p>
                        <p className="mt-1 text-caption text-muted-foreground">
                          محاولات المعالجة: {task.attempts} · آخر تحديث:{" "}
                          {formatLocalDateTime(task.updatedAt)}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={busyId === task.taskId}
                        onClick={() => void requeue(task)}
                        className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-warning-100 bg-warning-surface px-4 text-body-sm font-semibold text-warning-700 transition hover:border-warning-300 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                        {busyId === task.taskId
                          ? "جارٍ الإرسال إلى الطابور…"
                          : "إعادة المحاولة بعد تأكيد المورد"}
                      </button>
                    </div>
                    {task.lastError ? (
                      <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3">
                        <p className="text-label font-bold text-neutral-500">
                          آخر سبب مسجل
                        </p>
                        <p className="mt-1 break-words text-body-sm leading-6 text-neutral-700">
                          {task.lastError}
                        </p>
                      </div>
                    ) : null}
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
