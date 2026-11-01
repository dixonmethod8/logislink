import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { LockKeyhole, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { changePassword } from "@/lib/account.functions";
import { passwordChangeSchema } from "@/lib/account-validation";

export function ChangePassword() {
  const change = useServerFn(changePassword);
  const [currentPassword, setCurrent] = useState("");
  const [newPassword, setNew] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(""); setSuccess(false);
    const parsed = passwordChangeSchema.safeParse({ currentPassword, newPassword, confirmation });
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? "Check your passwords"); return; }
    setPending(true);
    try {
      await change({ data: parsed.data });
      setCurrent(""); setNew(""); setConfirmation(""); setSuccess(true);
    } catch (error) { setError(error instanceof Error ? error.message : "Password could not be changed"); }
    finally { setPending(false); }
  }
  return <section className="border-t pt-6">
    <h2 className="flex items-center gap-2 font-display text-base font-semibold"><LockKeyhole className="size-4 text-primary" /> Change password</h2>
    <form onSubmit={submit} className="mt-4 max-w-xl space-y-4" noValidate>
      <div className="space-y-2"><Label htmlFor="current-password">Current password</Label><Input id="current-password" type="password" autoComplete="current-password" maxLength={200} value={currentPassword} onChange={(e) => setCurrent(e.target.value)} disabled={pending} /></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2"><Label htmlFor="new-password">New password</Label><Input id="new-password" type="password" autoComplete="new-password" maxLength={200} value={newPassword} onChange={(e) => setNew(e.target.value)} disabled={pending} /></div>
        <div className="space-y-2"><Label htmlFor="confirm-password">Confirm new password</Label><Input id="confirm-password" type="password" autoComplete="new-password" maxLength={200} value={confirmation} onChange={(e) => setConfirmation(e.target.value)} disabled={pending} /></div>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {success && <p role="status" className="text-sm text-success">Password changed successfully.</p>}
      <div className="flex flex-wrap items-center gap-4"><Button disabled={pending} type="submit">{pending ? <Loader2 className="size-4 animate-spin" /> : <LockKeyhole className="size-4" />} Change password</Button><Link to="/auth" search={{ mode: "forgot" }} className="text-sm text-muted-foreground underline">Forgot current password?</Link></div>
    </form>
  </section>;
}