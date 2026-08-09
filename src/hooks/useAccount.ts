import { useEffect, useState } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type AppRole = Database["public"]["Enums"]["app_role"];
export type Profile = Database["public"]["Tables"]["profiles"]["Row"];

type AuthState = {
  session: Session | null;
  user: User | null;
  loading: boolean;
};

export function useSession(): AuthState {
  const [state, setState] = useState<AuthState>({ session: null, user: null, loading: true });

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setState({ session, user: session?.user ?? null, loading: false });
    });
    supabase.auth.getSession().then(({ data: { session } }) => {
      setState({ session, user: session?.user ?? null, loading: false });
    });
    return () => data.subscription.unsubscribe();
  }, []);

  return state;
}

export type AccountContext = {
  loading: boolean;
  user: User | null;
  profile: Profile | null;
  roles: AppRole[];
  primaryRole: AppRole;
  isAdmin: boolean;
  refresh: () => void;
};

export function useAccount(): AccountContext {
  const { user, loading: sessionLoading } = useSession();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!user) {
      setProfile(null);
      setRoles([]);
      setLoading(sessionLoading);
      return;
    }
    let active = true;
    setLoading(true);
    void (async () => {
      const [profileRes, rolesRes] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", user.id),
      ]);
      if (!active) return;
      setProfile(profileRes.data ?? null);
      setRoles((rolesRes.data ?? []).map((r) => r.role));
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [user, sessionLoading, tick]);

  const primaryRole: AppRole = roles.includes("admin")
    ? "admin"
    : roles.includes("company")
      ? "company"
      : roles.includes("driver")
        ? "driver"
        : "customer";

  return {
    loading: loading || sessionLoading,
    user,
    profile,
    roles,
    primaryRole,
    isAdmin: roles.includes("admin"),
    refresh: () => setTick((t) => t + 1),
  };
}
