import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AlertCircle, Eye, EyeOff, LockKeyhole, UserPlus } from "lucide-react";
import { PageHero, SiteLayout } from "@/components/site-layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/masuk")({
  head: () => ({
    meta: [
      { title: "Masuk - SSB Astro M.E Makassar" },
      { name: "description", content: "Masuk ke ruang internal SSB Astro M.E Makassar." },
      { property: "og:title", content: "Masuk - SSB Astro M.E Makassar" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const { session, loading } = useAuth();
  const [activeTab, setActiveTab] = useState("login");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [resetMode, setResetMode] = useState(false);

  useEffect(() => {
    setResetMode(window.location.search.includes("reset=1") || window.location.hash.includes("type=recovery"));
  }, []);

  useEffect(() => {
    if (!loading && session && !resetMode) void navigate({ to: "/app" });
  }, [loading, session, resetMode, navigate]);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setMessage("");
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");
    const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
    if (authError) setError("Email atau kata sandi tidak sesuai.");
    else await navigate({ to: "/app" });
    setBusy(false);
  }

  async function signup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setMessage("");
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");
    const fullName = String(data.get("full_name") ?? "").trim();
    const phone = String(data.get("phone") ?? "").trim();
    if (password.length < 8) {
      setError("Kata sandi minimal 8 karakter."); setBusy(false); return;
    }
    const { error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName, phone } },
    });
    if (authError) setError(authError.message);
    else setMessage("Pendaftaran akun diterima. Periksa email untuk konfirmasi, lalu tunggu persetujuan Admin.");
    setBusy(false);
  }

  async function resetPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setMessage("");
    const data = new FormData(event.currentTarget);
    if (resetMode) {
      const password = String(data.get("new_password") ?? "");
      if (password.length < 8) { setError("Kata sandi baru minimal 8 karakter."); setBusy(false); return; }
      const { error: authError } = await supabase.auth.updateUser({ password });
      if (authError) setError(authError.message);
      else {
        setMessage("Kata sandi berhasil diperbarui.");
        setResetMode(false);
        window.history.replaceState({}, "", "/masuk");
      }
    } else {
      const email = String(data.get("email") ?? "").trim();
      const { error: authError } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/masuk?reset=1` });
      if (authError) setError(authError.message);
      else setMessage("Tautan pemulihan telah dikirim ke email.");
    }
    setBusy(false);
  }

  return (
    <SiteLayout>
      <PageHero title="Masuk Ruang Internal" subtitle="Kelola data SSB sesuai hak akses akun Anda." />
      <section className="mx-auto max-w-md px-4 py-10">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><LockKeyhole className="size-5 text-primary" />Akun SSB Astro</CardTitle></CardHeader>
          <CardContent>
            {resetMode ? (
              <form onSubmit={resetPassword} className="space-y-4">
                <PasswordField name="new_password" label="Kata sandi baru" show={showPassword} onToggle={() => setShowPassword((v) => !v)} />
                <Button type="submit" className="w-full" disabled={busy}>{busy ? "Memproses..." : "Simpan Kata Sandi"}</Button>
              </form>
            ) : (
              <Tabs value={activeTab} onValueChange={setActiveTab}>
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="login">Masuk</TabsTrigger>
                  <TabsTrigger value="signup">Daftar</TabsTrigger>
                  <TabsTrigger value="reset">Lupa sandi</TabsTrigger>
                </TabsList>
                <TabsContent value="login" className="mt-5">
                  <form onSubmit={login} className="space-y-4">
                    <AuthField name="email" label="Email" type="email" />
                    <PasswordField name="password" label="Kata sandi" show={showPassword} onToggle={() => setShowPassword((v) => !v)} />
                    <Button type="submit" className="w-full" disabled={busy}>{busy ? "Memproses..." : "Masuk"}</Button>
                  </form>
                </TabsContent>
                <TabsContent value="signup" className="mt-5">
                  <form onSubmit={signup} className="space-y-4">
                    <AuthField name="full_name" label="Nama lengkap" />
                    <AuthField name="email" label="Email" type="email" />
                    <AuthField name="phone" label="Nomor telepon" />
                    <PasswordField name="password" label="Kata sandi" show={showPassword} onToggle={() => setShowPassword((v) => !v)} />
                    <Button type="submit" className="w-full" disabled={busy}><UserPlus className="size-4" />{busy ? "Memproses..." : "Daftar sebagai Orang Tua"}</Button>
                  </form>
                </TabsContent>
                <TabsContent value="reset" className="mt-5">
                  <form onSubmit={resetPassword} className="space-y-4">
                    <AuthField name="email" label="Email akun" type="email" />
                    <Button type="submit" className="w-full" disabled={busy}>{busy ? "Mengirim..." : "Kirim Tautan Pemulihan"}</Button>
                  </form>
                </TabsContent>
              </Tabs>
            )}
            {error ? <p className="mt-4 flex gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"><AlertCircle className="size-4 shrink-0" />{error}</p> : null}
            {message ? <p className="mt-4 rounded-md border border-primary/30 bg-primary/5 p-3 text-sm">{message}</p> : null}
          </CardContent>
        </Card>
      </section>
    </SiteLayout>
  );
}

function AuthField({ name, label, type = "text" }: { name: string; label: string; type?: string }) {
  return <div className="grid gap-2"><Label htmlFor={name}>{label}</Label><Input id={name} name={name} type={type} required /></div>;
}

function PasswordField({ name, label, show, onToggle }: { name: string; label: string; show: boolean; onToggle: () => void }) {
  return (
    <div className="grid gap-2"><Label htmlFor={name}>{label}</Label><div className="relative"><Input id={name} name={name} type={show ? "text" : "password"} minLength={8} required className="pr-10" /><button type="button" onClick={onToggle} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-label={show ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}>{show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button></div></div>
  );
}
