import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { canEnterWorkspace, type AppRole } from "@/lib/rules";

type AuthValue = {
  loading: boolean;
  accountError: boolean;
  session: Session | null;
  user: User | null;
  profile: Tables<"profiles"> | null;
  roles: AppRole[];
  isAdmin: boolean;
  isCoach: boolean;
  isParent: boolean;
  hasAccess: boolean;
  retryAccount: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setReady(true);
    });
    void supabase.auth.getSession().then(({ data: s }) => {
      setSession(s.session);
      setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id ?? null;
  const account = useQuery({
    queryKey: ["account", userId],
    enabled: !!userId,
    queryFn: async () => {
      const [profile, roles] = await Promise.all([
        supabase
          .from("profiles")
          .select("*")
          .eq("id", userId ?? "")
          .maybeSingle(),
        supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", userId ?? ""),
      ]);
      if (profile.error) throw profile.error;
      if (roles.error) throw roles.error;
      return { profile: profile.data, roles: roles.data.map((r) => r.role) };
    },
  });

  const accountRefetch = account.refetch;
  const value = useMemo<AuthValue>(() => {
    const roles: AppRole[] = account.data?.roles ?? [];
    const profile = account.data?.profile ?? null;
    return {
      loading: !ready || (!!userId && account.isPending),
      accountError: Boolean(userId && account.isError),
      session,
      user: session?.user ?? null,
      profile,
      roles,
      isAdmin: roles.includes("admin"),
      isCoach: roles.includes("pelatih"),
      isParent: roles.includes("orang_tua"),
      hasAccess: canEnterWorkspace(profile?.status ?? "pending", roles),
      retryAccount: async () => {
        await accountRefetch();
      },
      signOut: async () => {
        await supabase.auth.signOut();
        queryClient.clear();
      },
    };
  }, [
    ready,
    userId,
    session,
    account.data,
    account.isPending,
    account.isError,
    accountRefetch,
    queryClient,
  ]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth harus dipakai di dalam AuthProvider");
  return ctx;
}
