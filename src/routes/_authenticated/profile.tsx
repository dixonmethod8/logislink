import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/hooks/useAccount";
import { VerificationBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { formatTzs } from "@/lib/logistics";
import { SignaturePad } from "@/components/SignaturePad";
import { ChangePassword } from "@/components/ChangePassword";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({
    meta: [
      { title: "Account — LogisLink" },
      { name: "description", content: "Manage your LogisLink password, signature, profile, private documents and wallet." },
      { property: "og:title", content: "Account — LogisLink" },
      { property: "og:description", content: "Manage your LogisLink identity and payouts." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const { user, profile, primaryRole, loading, refresh } = useAccount();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [nida, setNida] = useState("");
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.full_name ?? "");
    setPhone(profile.phone ?? "");
    setCity(profile.city ?? "");
    setNida(profile.national_id_number ?? "");
  }, [profile]);

  const wallet = useQuery({
    queryKey: ["wallet", user?.id],
    enabled: Boolean(user),
    queryFn: async () => {
      const [driver, transactions] = await Promise.all([
        supabase
          .from("driver_profiles")
          .select("wallet_balance_tzs")
          .eq("user_id", user!.id)
          .maybeSingle(),
        supabase
          .from("wallet_transactions")
          .select("*")
          .eq("user_id", user!.id)
          .order("created_at", { ascending: false })
          .limit(10),
      ]);
      return {
        balance: driver.data?.wallet_balance_tzs ?? 0,
        transactions: transactions.data ?? [],
      };
    },
  });

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: fullName.trim(),
          phone: phone.trim() || null,
          city: city.trim() || null,
          national_id_number: nida.trim() || null,
        })
        .eq("id", user!.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Profile updated");
      refresh();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  async function uploadDocument(file: File, kind: "national_id" | "license") {
    if (!user) return;
    setUploading(true);
    const path = `${user.id}/${kind}-${Date.now()}-${file.name}`;
    const { error } = await supabase.storage.from("verification-docs").upload(path, file);
    if (error) {
      setUploading(false);
      toast.error(error.message);
      return;
    }
    if (kind === "national_id") {
      await supabase
        .from("profiles")
        .update({ national_id_url: path, verification: "pending" })
        .eq("id", user.id);
    } else {
      await supabase
        .from("driver_profiles")
        .update({ license_url: path, status: "pending" })
        .eq("user_id", user.id);
    }
    setUploading(false);
    toast.success("Document submitted for verification");
    refresh();
  }

  if (loading) return <Skeleton className="h-72" />;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Account</h1>
          <p className="mt-1 text-sm capitalize text-muted-foreground">{primaryRole} profile</p>
        </div>
        <VerificationBadge status={profile?.verification ?? "unverified"} />
      </header>

      <ChangePassword />

      <section className="surface-panel space-y-3 p-5">
        <h2 className="font-display text-base font-semibold">Signature</h2>
        <p className="text-xs text-muted-foreground">
          Required before you can request, quote or sign agreements. Draw it below or upload a photo of your signature.
        </p>
        {!profile?.signature_path && <p className="text-xs text-destructive">No signature on file yet.</p>}
        <SignaturePad />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="surface-panel space-y-4 p-5">
          <h2 className="font-display text-base font-semibold">Personal details</h2>
          <div className="space-y-2">
            <Label htmlFor="name">Full name</Label>
            <Input id="name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="phone">Phone</Label>
              <Input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="city">City</Label>
              <Input id="city" value={city} onChange={(e) => setCity(e.target.value)} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="nida">National ID (NIDA)</Label>
            <Input id="nida" value={nida} onChange={(e) => setNida(e.target.value)} />
          </div>
          <Button disabled={save.isPending} onClick={() => save.mutate()}>
            Save changes
          </Button>
        </section>

        <div className="space-y-6">
          <section className="surface-panel space-y-4 p-5">
            <h2 className="font-display text-base font-semibold">Verification documents</h2>
            <div className="space-y-2">
              <Label htmlFor="nida-file">National ID copy</Label>
              <Input
                id="nida-file"
                type="file"
                accept="image/*,application/pdf"
                disabled={uploading}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void uploadDocument(file, "national_id");
                }}
              />
            </div>
            {(primaryRole === "driver" || primaryRole === "company") && (
              <div className="space-y-2">
                <Label htmlFor="licence-file">Driving licence</Label>
                <Input
                  id="licence-file"
                  type="file"
                  accept="image/*,application/pdf"
                  disabled={uploading}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void uploadDocument(file, "license");
                  }}
                />
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              Documents are stored privately and reviewed by the LogisLink compliance team.
            </p>
          </section>

          <section className="surface-panel p-5">
            <h2 className="font-display text-base font-semibold">Wallet</h2>
            <p className="mt-2 font-display text-2xl font-bold">
              {formatTzs(wallet.data?.balance ?? 0)}
            </p>
            <ul className="mt-4 divide-y text-sm">
              {(wallet.data?.transactions ?? []).map((entry) => (
                <li key={entry.id} className="flex items-center justify-between py-2">
                  <span className="text-muted-foreground">{entry.description ?? entry.type}</span>
                  <span className="font-medium">{formatTzs(entry.amount_tzs)}</span>
                </li>
              ))}
              {(wallet.data?.transactions.length ?? 0) === 0 && (
                <li className="py-3 text-muted-foreground">No transactions yet.</li>
              )}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
