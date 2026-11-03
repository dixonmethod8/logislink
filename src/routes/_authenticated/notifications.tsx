import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { BellRing, Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useNotifications } from "@/components/NotificationBell";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/_authenticated/notifications")({
  head: () => ({
    meta: [
      { title: "Alerts — LogisLink" },
      {
        name: "description",
        content: "Every quote, payment, pickup and delivery update for your shipments.",
      },
      { property: "og:title", content: "Alerts — LogisLink" },
      { property: "og:description", content: "Shipment alerts in one place." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: NotificationsPage,
});

function NotificationsPage() {
  const { data, isLoading } = useNotifications(100);
  const queryClient = useQueryClient();

  async function markRead(id: string) {
    await supabase.from("notifications").update({ read: true }).eq("id", id);
    void queryClient.invalidateQueries({ queryKey: ["notifications"] });
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <h1 className="font-display text-2xl font-bold">Alerts</h1>
        <p className="text-sm text-muted-foreground">
          Quotes, payments, handovers and deliveries. SMS copies go to the phone number on your
          account.
        </p>
      </header>

      {isLoading && <Skeleton className="h-64" />}

      <div className="space-y-3">
        {(data ?? []).map((item) => (
          <article
            key={item.id}
            className={`surface-panel flex items-start gap-4 p-4 ${item.read ? "opacity-70" : ""}`}
          >
            <span className="mt-1 grid size-9 shrink-0 place-items-center rounded-lg bg-accent/15 text-accent">
              <BellRing className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-medium">{item.title}</p>
              {item.body && <p className="text-sm text-muted-foreground">{item.body}</p>}
              <p className="mt-1 text-xs text-muted-foreground">
                {new Date(item.created_at).toLocaleString("en-GB")}
                {item.sms_status === "sent" && " · SMS sent"}
                {item.sms_status === "queued" && " · SMS queued"}
              </p>
              {item.link && (
                <a
                  href={item.link}
                  className="mt-2 inline-block text-sm font-medium text-primary hover:underline"
                >
                  Open
                </a>
              )}
            </div>
            {!item.read && (
              <Button variant="ghost" size="icon" onClick={() => void markRead(item.id)}>
                <Check className="size-4" />
              </Button>
            )}
          </article>
        ))}
        {!isLoading && (data?.length ?? 0) === 0 && (
          <p className="surface-panel p-6 text-sm text-muted-foreground">
            No alerts yet. You will be notified here the moment something moves.
          </p>
        )}
      </div>
    </div>
  );
}
