import React from "react";
import { Link } from "wouter";
import { Activity, LayoutDashboard } from "lucide-react";

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen w-full flex-col bg-background">
      <header className="sticky top-0 z-30 flex h-14 items-center gap-4 border-b bg-background px-6 shadow-sm">
        <div className="flex items-center gap-2 font-semibold">
          <Activity className="h-5 w-5 text-primary" />
          <span>Call Review Console</span>
        </div>
        <nav className="flex items-center gap-6 ml-6 text-sm font-medium text-muted-foreground">
          <Link href="/" className="hover:text-foreground transition-colors flex items-center gap-2">
            <LayoutDashboard className="h-4 w-4" />
            Inbox
          </Link>
        </nav>
      </header>
      <main className="flex-1">
        {children}
      </main>
    </div>
  );
}
