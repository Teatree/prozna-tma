"use client";

import { AuthGuard } from "@/components/Admin/AuthGuard";
import { AdminHeader } from "@/components/Admin/AdminHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function EventsPage() {
  return (
    <AuthGuard>
      <div className="min-h-screen bg-background">
        <AdminHeader />
        <main className="container mx-auto py-8 px-4">
          <h1 className="text-3xl font-bold mb-8">Events</h1>
          <Card>
            <CardHeader>
              <CardTitle>Manage Events</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">
                Event management features coming soon.
              </p>
            </CardContent>
          </Card>
        </main>
      </div>
    </AuthGuard>
  );
}
