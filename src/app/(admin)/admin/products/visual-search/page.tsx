import Link from "next/link";
import { ArrowRight, Camera } from "lucide-react";

import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminShell } from "@/components/layout/AdminShell";
import { VisualSearch } from "@/components/search/VisualSearch";

export default function AdminVisualSearchPage() {
  return (
    <AdminShell>
      <main dir="rtl" className="min-h-screen bg-background">
        <AdminPageHeader
          eyebrow="إدارة الكتالوج"
          title="البحث بالصورة"
          description="ارفع صورة مرجعية للعثور على المنتجات الأقرب بصريًا داخل كتالوج ALI STORE."
          actions={
            <Link
              href="/admin/products"
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-neutral-200 bg-surface px-4 text-body-sm font-semibold text-foreground transition hover:border-primary-200 hover:bg-primary-50"
            >
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
              العودة إلى المنتجات
            </Link>
          }
        />

        <div className="container-shell py-7">
          <div className="mb-5 flex items-center gap-3 rounded-2xl border border-primary-100 bg-primary-50/60 p-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface text-brand">
              <Camera className="h-5 w-5" aria-hidden="true" />
            </span>
            <p className="text-body-sm leading-6 text-neutral-700">
              هذه الأداة متاحة لحسابات الإدارة فقط. نتائج البحث تنقلك مباشرةً إلى
              إدارة المنتج المطابق.
            </p>
          </div>
          <VisualSearch />
        </div>
      </main>
    </AdminShell>
  );
}
