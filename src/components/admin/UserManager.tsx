import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { KeyRound, Loader2, ShieldCheck, UserPlus } from "lucide-react";
import { adminCreateUserFn, adminSetPasswordFn, adminSetRolesFn } from "@/lib/admin-users.functions";

type U = { id: string; email: string | null; full_name: string | null };
type R = { user_id: string; role: string };
const ALL = ["admin", "moderator", "user"] as const;
type Role = (typeof ALL)[number];
const roleAr: Record<Role, string> = { admin: "مشرف", moderator: "مطوّر / مراقب", user: "مستخدم" };

export function UserManager({ users, roles, ar, reload }: { users: U[]; roles: R[]; ar: boolean; reload: () => void }) {
  const [form, setForm] = useState({ email: "", password: "", fullName: "", roles: ["user"] as Role[] });
  const [busy, setBusy] = useState(false);
  const [pw, setPw] = useState<Record<string, string>>({});
  const [rowBusy, setRowBusy] = useState<string | null>(null);

  const label = (r: Role) => (ar ? roleAr[r] : r);

  const create = async () => {
    setBusy(true);
    try {
      await adminCreateUserFn({ data: { ...form, fullName: form.fullName || undefined } });
      toast.success(ar ? "تم إنشاء الحساب ويمكن للمستخدم تسجيل الدخول الآن" : "Account created — the user can sign in now");
      setForm({ email: "", password: "", fullName: "", roles: ["user"] });
      reload();
    } catch (e) {
      toast.error((e as Error).message.slice(0, 200));
    } finally {
      setBusy(false);
    }
  };

  const toggleRole = async (u: U, role: Role, on: boolean) => {
    const current = roles.filter((r) => r.user_id === u.id).map((r) => r.role as Role);
    const next = on ? Array.from(new Set([...current, role])) : current.filter((r) => r !== role);
    setRowBusy(u.id);
    try {
      await adminSetRolesFn({ data: { userId: u.id, roles: next } });
      toast.success(ar ? "تم تحديث الصلاحيات" : "Roles updated");
      reload();
    } catch (e) {
      toast.error((e as Error).message.slice(0, 200));
    } finally {
      setRowBusy(null);
    }
  };

  const setPassword = async (u: U) => {
    const p = pw[u.id] ?? "";
    if (p.length < 8) {
      toast.error(ar ? "كلمة المرور 8 أحرف على الأقل" : "Password must be at least 8 characters");
      return;
    }
    setRowBusy(u.id);
    try {
      await adminSetPasswordFn({ data: { userId: u.id, password: p } });
      setPw((x) => ({ ...x, [u.id]: "" }));
      toast.success(ar ? "تم تعيين كلمة المرور" : "Password set");
    } catch (e) {
      toast.error((e as Error).message.slice(0, 200));
    } finally {
      setRowBusy(null);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <UserPlus className="size-4 text-primary" />
            {ar ? "إنشاء حساب مستخدم جديد" : "Create a new user account"}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label>{ar ? "البريد الإلكتروني" : "Email"}</Label>
              <Input dir="ltr" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>{ar ? "كلمة المرور" : "Password"}</Label>
              <Input dir="ltr" type="text" autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>{ar ? "الاسم الكامل" : "Full name"}</Label>
              <Input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
            </div>
          </div>
          <div className="flex flex-wrap gap-4">
            {ALL.map((r) => (
              <label key={r} className="flex items-center gap-2 whitespace-nowrap text-xs">
                <Checkbox
                  checked={form.roles.includes(r)}
                  onCheckedChange={(v) =>
                    setForm({ ...form, roles: v ? Array.from(new Set([...form.roles, r])) : form.roles.filter((x) => x !== r) })
                  }
                />
                {label(r)}
              </label>
            ))}
          </div>
          <Button size="sm" className="whitespace-nowrap text-xs" onClick={create} disabled={busy || !form.email || form.password.length < 8 || !form.roles.length}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : <UserPlus className="size-4" />}
            {ar ? "إنشاء الحساب" : "Create account"}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="size-4 text-primary" />
            {ar ? "المستخدمون والصلاحيات" : "Users & roles"}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {users.map((u) => {
            const mine = roles.filter((r) => r.user_id === u.id).map((r) => r.role);
            return (
              <div key={u.id} className="space-y-2 rounded-xl border p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{u.full_name ?? u.email}</p>
                    <p className="truncate text-xs text-muted-foreground" dir="ltr">{u.email}</p>
                  </div>
                  <div className="flex gap-1">
                    {mine.map((r) => (
                      <Badge className="whitespace-nowrap text-[10px]" key={r} variant={r === "admin" ? "default" : "secondary"}>{label(r as Role)}</Badge>
                    ))}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-4">
                  {ALL.filter((r) => r !== "user").map((r) => (
                    <label key={r} className="flex items-center gap-1.5 whitespace-nowrap text-[11px]">
                      <Checkbox disabled={rowBusy === u.id} checked={mine.includes(r)} onCheckedChange={(v) => toggleRole(u, r, !!v)} />
                      {label(r)}
                    </label>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <Input
                    className="h-8 min-w-0 flex-1 text-xs"
                    dir="ltr"
                    type="text"
                    autoComplete="new-password"
                    placeholder={ar ? "كلمة مرور جديدة" : "New password"}
                    value={pw[u.id] ?? ""}
                    onChange={(e) => setPw((x) => ({ ...x, [u.id]: e.target.value }))}
                  />
                  <Button variant="outline" size="sm" className="h-8 shrink-0 whitespace-nowrap px-2.5 text-xs" disabled={rowBusy === u.id} onClick={() => setPassword(u)}>
                    {rowBusy === u.id ? <Loader2 className="size-4 animate-spin" /> : <KeyRound className="size-4" />}
                    {ar ? "تعيين" : "Set"}
                  </Button>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
