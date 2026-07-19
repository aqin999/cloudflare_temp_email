import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export function MailboxEmptyState({ icon: Icon, title, description, children }: { icon: LucideIcon; title: string; description: string; children?: ReactNode }) {
  return (
    <div className="grid h-full min-h-72 place-items-center bg-white px-5 py-10 text-center dark:bg-slate-950" aria-live="polite">
      <div className="w-full max-w-sm">
        <div className="mx-auto grid h-11 w-11 place-items-center rounded-lg border border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          <Icon className="h-5 w-5" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h2>
        <p className="mx-auto mt-1.5 max-w-xs text-sm leading-6 text-slate-500 dark:text-slate-400">{description}</p>
        {children && <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">{children}</div>}
      </div>
    </div>
  );
}
