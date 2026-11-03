import { useState } from "react";
import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { z } from "zod";
import { toast } from "sonner";
import { Truck, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import type { AppRole } from "@/hooks/useAccount";

const searchSchema = z.object({
  mode: z.enum(["signin", "signup"]).optional(),
  role: z.enum(["customer", "driver", "company"]).optional(),
});

export const Route = createFileRoute("/auth")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "Sign in — LogisLink" },
      {
        name: "description",
        content:
          "Create a LogisLink account as a customer, driver or transport company and start moving cargo across Tanzania.",
      },
      { property: "og:title", content: "Sign in — LogisLink" },
      {
        property: "og:description",
        content: "Access your LogisLink shipments, jobs and fleet workspace.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

const ROLE_OPTIONS: { value: AppRole; title: string; body: string }[] = [
  { value: "customer", title: "Customer", body: "I need to send cargo" },
  { value: "driver", title: "Driver", body: "I own or drive a vehicle" },
  { value: "company", title: "Transport company", body: "I manage a fleet" },
];

function normalisePhone(input: string) {
  const digits = input.replace(/\D/g, "");
  if (digits.startsWith("255")) return `+${digits}`;
  if (digits.startsWith("0")) return `+255${digits.slice(1)}`;
  if (digits.length === 9) return `+255${digits}`;
  return null;
}

function AuthPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [tab, setTab] = useState(search.mode === "signup" ? "signup" : "signin");
  const [role, setRole] = useState<AppRole>(search.role ?? "customer");
  const [busy, setBusy] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [nationalId, setNationalId] = useState("");

  const [otpPhone, setOtpPhone] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState("");

  async function handleSignUp(event: React.FormEvent) {
    event.preventDefault();
    const parsed = z
      .object({
        email: z.string().trim().email("Enter a valid email"),
        password: z.string().min(8, "Use at least 8 characters"),
        fullName: z.string().trim().min(3, "Enter your full name").max(120),
        phone: z.string().trim().min(9, "Enter your phone number"),
        nationalId: z.string().trim().max(40).optional(),
      })
      .safeParse({ email, password, fullName, phone, nationalId });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Check your details");
      return;
    }
    const msisdn = normalisePhone(phone);
    if (!msisdn) {
      toast.error("Enter a valid Tanzanian phone number");
      return;
    }

    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        emailRedirectTo: window.location.origin,
        data: {
          full_name: parsed.data.fullName,
          phone: msisdn,
          role,
          national_id_number: nationalId.trim() || null,
        },
      },
    });
    setBusy(false);

    if (error) {
      toast.error(error.message);
      return;
    }
    if (!data.session) {
      toast.success("Account created. Check your email to confirm it, then sign in.");
      setTab("signin");
      return;
    }
    toast.success("Account created. Welcome to LogisLink!");
    navigate({ to: "/dashboard" });
  }

  async function handleSignIn(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    navigate({ to: "/dashboard" });
  }

  async function handleGoogle() {
    setBusy(true);
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
    });
    if (result.error) {
      setBusy(false);
      toast.error("Google sign-in failed. Please try again.");
      return;
    }
    if (result.redirected) return;
    navigate({ to: "/dashboard" });
  }

  async function forgotPassword() {
    if (!z.string().email().safeParse(email.trim()).success) {
      toast.error("Enter your email address first");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Password reset email sent. Check your inbox.");
  }

  async function sendOtp(event: React.FormEvent) {
    event.preventDefault();
    const msisdn = normalisePhone(otpPhone);
    if (!msisdn) {
      toast.error("Enter a valid Tanzanian phone number");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.signInWithOtp({
      phone: msisdn,
      options: { data: { role } },
    });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setOtpSent(true);
    toast.success(`Code sent to ${msisdn}`);
  }

  async function verifyOtp(event: React.FormEvent) {
    event.preventDefault();
    const msisdn = normalisePhone(otpPhone);
    if (!msisdn) return;
    setBusy(true);
    const { error } = await supabase.auth.verifyOtp({ phone: msisdn, token: otp, type: "sms" });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    navigate({ to: "/dashboard" });
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hero-gradient hidden flex-col justify-between p-10 text-primary-foreground lg:flex">
        <Link to="/" className="flex items-center gap-2">
          <span className="grid size-9 place-items-center rounded-lg bg-primary-foreground/15">
            <Truck className="size-5" />
          </span>
          <span className="font-display text-lg font-bold">LogisLink</span>
        </Link>
        <div>
          <h1 className="max-w-md font-display text-4xl font-bold leading-tight">
            One account. Every vehicle in Tanzania.
          </h1>
          <p className="mt-4 max-w-md text-primary-foreground/80">
            Customers book, drivers earn, companies manage fleets — all with verified identities,
            live tracking and mobile money settlement.
          </p>
        </div>
        <p className="text-sm text-primary-foreground/60">Regulated logistics, digital first.</p>
      </div>

      <div className="flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md">
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="signin">Sign in</TabsTrigger>
              <TabsTrigger value="signup">Create account</TabsTrigger>
            </TabsList>

            <TabsContent value="signin" className="mt-6 space-y-5">
              <form className="space-y-4" onSubmit={handleSignIn}>
                <div className="space-y-2">
                  <Label htmlFor="signin-email">Email</Label>
                  <Input
                    id="signin-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signin-password">Password</Label>
                  <Input
                    id="signin-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
                <Button type="submit" className="w-full" disabled={busy}>
                  {busy && <Loader2 className="size-4 animate-spin" />} Sign in
                </Button>
                <Button type="button" variant="ghost" className="w-full" disabled={busy} onClick={() => void forgotPassword()}>Forgot password?</Button>
              </form>

              <Divider />

              <Button
                type="button"
                variant="outline"
                className="w-full"
                disabled={busy}
                onClick={() => void handleGoogle()}
              >
                Continue with Google
              </Button>

              <PhoneOtp
                phone={otpPhone}
                setPhone={setOtpPhone}
                otp={otp}
                setOtp={setOtp}
                sent={otpSent}
                busy={busy}
                onSend={sendOtp}
                onVerify={verifyOtp}
                onReset={() => setOtpSent(false)}
              />
            </TabsContent>

            <TabsContent value="signup" className="mt-6 space-y-5">
              <div className="space-y-2">
                <Label>I am joining as</Label>
                <RadioGroup
                  value={role}
                  onValueChange={(value) => setRole(value as AppRole)}
                  className="grid gap-2"
                >
                  {ROLE_OPTIONS.map((option) => (
                    <Label
                      key={option.value}
                      htmlFor={`role-${option.value}`}
                      className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors has-[:checked]:border-accent has-[:checked]:bg-accent/10"
                    >
                      <RadioGroupItem id={`role-${option.value}`} value={option.value} />
                      <span>
                        <span className="block text-sm font-semibold">{option.title}</span>
                        <span className="block text-xs text-muted-foreground">{option.body}</span>
                      </span>
                    </Label>
                  ))}
                </RadioGroup>
              </div>

              <form className="space-y-4" onSubmit={handleSignUp}>
                <div className="space-y-2">
                  <Label htmlFor="signup-name">Full name</Label>
                  <Input
                    id="signup-name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="signup-phone">Phone</Label>
                    <Input
                      id="signup-phone"
                      placeholder="0754 000 000"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signup-nida">NIDA number</Label>
                    <Input
                      id="signup-nida"
                      placeholder="Optional now"
                      value={nationalId}
                      onChange={(e) => setNationalId(e.target.value)}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signup-email">Email</Label>
                  <Input
                    id="signup-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signup-password">Password</Label>
                  <Input
                    id="signup-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
                <Button type="submit" className="w-full" disabled={busy}>
                  {busy && <Loader2 className="size-4 animate-spin" />} Create account
                </Button>
                <p className="text-xs text-muted-foreground">
                  Drivers and companies upload licence, insurance and registration documents after
                  sign-up for verification.
                </p>
              </form>

              <Divider />

              <Button
                type="button"
                variant="outline"
                className="w-full"
                disabled={busy}
                onClick={() => void handleGoogle()}
              >
                Continue with Google
              </Button>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}

function Divider() {
  return (
    <div className="flex items-center gap-3">
      <span className="h-px flex-1 bg-border" />
      <span className="text-xs uppercase tracking-wide text-muted-foreground">or</span>
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}

function PhoneOtp({
  phone,
  setPhone,
  otp,
  setOtp,
  sent,
  busy,
  onSend,
  onVerify,
  onReset,
}: {
  phone: string;
  setPhone: (v: string) => void;
  otp: string;
  setOtp: (v: string) => void;
  sent: boolean;
  busy: boolean;
  onSend: (e: React.FormEvent) => void;
  onVerify: (e: React.FormEvent) => void;
  onReset: () => void;
}) {
  return (
    <div className="rounded-xl border p-4">
      <p className="text-sm font-semibold">Sign in with SMS code</p>
      {!sent ? (
        <form className="mt-3 flex gap-2" onSubmit={onSend}>
          <Input
            placeholder="0754 000 000"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            required
          />
          <Button type="submit" variant="secondary" disabled={busy}>
            Send code
          </Button>
        </form>
      ) : (
        <form className="mt-3 space-y-3" onSubmit={onVerify}>
          <InputOTP maxLength={6} value={otp} onChange={setOtp}>
            <InputOTPGroup>
              {[0, 1, 2, 3, 4, 5].map((index) => (
                <InputOTPSlot key={index} index={index} />
              ))}
            </InputOTPGroup>
          </InputOTP>
          <div className="flex gap-2">
            <Button type="submit" disabled={busy || otp.length < 6}>
              Verify & sign in
            </Button>
            <Button type="button" variant="ghost" onClick={onReset}>
              Change number
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
