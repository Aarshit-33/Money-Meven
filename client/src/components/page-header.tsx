import type { ReactNode } from 'react';

export function PageHeader({ title, description, children }: { title: string; description?: ReactNode; children?: ReactNode }) {
    return (
        <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
                <h1 className="text-2xl font-semibold tracking-tight wrap-anywhere">{title}</h1>
                {description && <div className="mt-1 text-sm text-muted-foreground">{description}</div>}
            </div>
            {children && <div className="flex gap-2 max-sm:w-full max-sm:*:flex-1">{children}</div>}
        </header>
    );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
    return (
        <div className="mb-2 flex min-h-9 items-center justify-between gap-3">
            <h2 className="font-semibold">{children}</h2>
            {action}
        </div>
    );
}
