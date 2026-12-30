import type { ReactNode } from 'react';

export function AuthLayout({ title, description, footer, action, children }: { title: string; description: string; footer: ReactNode; action?: ReactNode; children: ReactNode }) {
    return (
        <main className="flex min-h-dvh justify-center bg-card px-5 py-10 sm:items-center sm:bg-background">
            <div className="w-full max-w-sm sm:rounded-2xl sm:bg-card sm:p-8 sm:ring-1 sm:ring-border">
                <div className="mb-5 flex items-center justify-between">
                    <img src="/favicon.svg" alt="" className="size-11" />
                    {action}
                </div>
                <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
                <p className="mt-1 mb-6 text-muted-foreground">{description}</p>
                {children}
                <p className="mt-4 text-center text-sm text-muted-foreground [&_a]:inline-block [&_a]:py-3 [&_a]:font-medium [&_a]:text-primary [&_a]:underline-offset-4 [&_a]:hover:underline">{footer}</p>
            </div>
        </main>
    );
}
