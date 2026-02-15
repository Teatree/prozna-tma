"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import { useQuery } from "convex/react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { api } from "../../../convex/_generated/api";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/admin/events", label: "Events" },
  { href: "/admin/explore", label: "Explore events" },
];

export function AdminHeader() {
  const { signOut } = useAuthActions();
  const router = useRouter();
  const pathname = usePathname();
  const adminStatus = useQuery(api.admin.isAdmin);

  const handleSignOut = async () => {
    await signOut();
    router.push("/admin/login");
  };

  return (
    <header className="border-b bg-card">
      <div className="container mx-auto flex h-16 items-center justify-between px-4">
        <div className="flex items-center gap-8">
          <Link href="/admin" className="text-xl font-semibold">
            Admin Panel
          </Link>
          <nav className="flex items-center gap-6">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "text-sm font-medium transition-colors hover:text-primary",
                  pathname === item.href
                    ? "text-foreground"
                    : "text-muted-foreground"
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-4">
          {adminStatus?.email && (
            <span className="text-sm text-muted-foreground">
              {adminStatus.email}
            </span>
          )}
          <Button variant="outline" size="sm" onClick={handleSignOut}>
            Sign Out
          </Button>
        </div>
      </div>
    </header>
  );
}
