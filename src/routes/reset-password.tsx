import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { KeyRound, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [
    { title: "Reset password — LogisLink" },
    { name: "description", content: "Choose a new password for your LogisLink account." },
    { property: "og:title", content: "Reset password — LogisLink" },
    { property: "og:description", content: "Securely recover access to your LogisLink account." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [recovery, setRecovery] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    setRecovery(params.get("type") === "recovery" || window.location.search.includes("type=recovery"));
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (password.length < 8) {
      toast.error("Use at least 8 characters");
      return;
    }
    if (password !== confirm) {
      toast.error("Passwords do not match");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Password updated. You can continue to LogisLink.");
    navigate({ to: "/dashboard" });
  }

  return <main className="flex min-h-screen items-center justify-center bg-background p-4">
    <section className="surface-panel w-full max-w-md p-6">
      <span className="grid size-10 place-items-center rounded-lg bg-primary text-primary-foreground"><KeyRound className="size-5" /></span>
      <h1 className="mt-4 font-display text-2xl font-bold">Choose a new password</h1>
      <p className="mt-1 text-sm text-muted-foreground">Use the secure recovery link from your email.</p>
      {!recovery ? <p className="mt-5 rounded-lg bg-warning/15 p-3 text-sm">Open the password-reset link sent to your email before setting a new password.</p> :
      <form className="mt-6 space-y-4" onSubmit={submit}>
        <div className="space-y-2"><Label htmlFor="new-password">New password</Label><Input id="new-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} required /></div>
        <div className="space-y-2"><Label htmlFor="confirm-password">Confirm password</Label><Input id="confirm-password" type="password" value={confirm} onChange={(event) => setConfirm(event.target.value)} required /></div>
        <Button className="w-full" disabled={busy}>{busy && <Loader2 className="size-4 animate-spin" />} Update password</Button>
      </form>}
      <Button asChild variant="ghost" className="mt-3 w-full"><Link to="/auth">Back to sign in</Link></Button>
    </section>
  </main>;
}