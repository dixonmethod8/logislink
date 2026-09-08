import { useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/hooks/useAccount";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

export function useNotifications(limit = 20) {
  const { user } = useAccount();
  return useQuery({
    queryKey: ["notifications", user?.id, limit],
    enabled: Boolean(user),
    refetchInterval: 30000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error) throw error;
      return data;
    },
  });
}

export function NotificationBell() {
  const { user } = useAccount();
  const queryClient = useQueryClient();
  const { data } = useNotifications();

  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel(`notifications-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const row = payload.new as { title: string; body: string | null };
          toast(row.title, { description: row.body ?? undefined });
          void queryClient.invalidateQueries({ queryKey: ["notifications"] });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [user, queryClient]);

  const unread = (data ?? []).filter((item) => !item.read);

  async function markAllRead() {
    if (unread.length === 0) return;
    await supabase
      .from("notifications")
      .update({ read: true })
      .in(
        "id",
        unread.map((item) => item.id),
      );
    void queryClient.invalidateQueries({ queryKey: ["notifications"] });
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label="Alerts">
          <Bell className="size-5" />
          {unread.length > 0 && (
            <span className="absolute right-1 top-1 grid size-4 place-items-center rounded-full bg-destructive text-[10px] font-semibold text-destructive-foreground">
              {unread.length > 9 ? "9+" : unread.length}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <p className="text-sm font-semibold">Alerts</p>
          <button
            type="button"
            className="text-xs text-muted-foreground hover:text-foreground"
            onClick={() => void markAllRead()}
          >
            Mark all read
          </button>
        </div>
        <div className="max-h-80 overflow-y-auto">
          {(data ?? []).length === 0 && (
            <p className="p-4 text-sm text-muted-foreground">No alerts yet.</p>
          )}
          {(data ?? []).map((item) => (
            <Link
              key={item.id}
              to={item.link ?? "/dashboard"}
              className={`block border-b px-4 py-3 text-sm last:border-0 hover:bg-muted/50 ${
                item.read ? "opacity-70" : ""
              }`}
            >
              <p className="font-medium">{item.title}</p>
              {item.body && <p className="mt-0.5 text-xs text-muted-foreground">{item.body}</p>}
              <p className="mt-1 text-[11px] text-muted-foreground">
                {new Date(item.created_at).toLocaleString("en-GB")}
              </p>
            </Link>
          ))}
        </div>
        <div className="border-t p-2">
          <Button asChild variant="ghost" size="sm" className="w-full">
            <Link to="/notifications">See all alerts</Link>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
