import type { ReactNode } from 'react';
import Sidebar from './Sidebar';
import TopBar from './TopBar';

export default function Shell({ children }: { children: ReactNode }) {
    return (
        <div className="min-h-screen bg-background text-foreground font-sans antialiased">
            <Sidebar />
            <div className="md:pl-64 flex flex-col min-h-screen">
                <TopBar />
                <main className="flex-1 p-6 overflow-x-hidden">
                    {children}
                </main>
            </div>
        </div>
    );
}
