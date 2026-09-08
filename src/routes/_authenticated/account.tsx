import { useEffect, useRef, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useProfile } from "@/hooks/useProfile";
import { useT } from "@/lib/i18n";
import { toast } from "sonner";
import { Camera, ImagePlus, KeyRound, Loader2, UserRound } from "lucide-react";

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({
    meta: [
      { title: "حسابي — Loyal GeoGround" },
      { name: "description", content: "بيانات الحساب والصورة الشخصية وتغيير كلمة المرور في منصة Loyal GeoGround." },
      { property: "og:title", content: "Account — Loyal GeoGround" },
      { property: "og:description", content: "Your Loyal GeoGround profile, photo and password settings." },
    ],
  }),
  component: AccountPage,
});

function AccountPage() {
  const t = useT();
  const { user, roles, isAdmin } = useAuth();
  const { profile, avatarUrl, reload } = useProfile();
  const navigate = useNavigate();

  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);

  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [phone, setPhone] = useState("");
  const [organization, setOrganization] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [pw1, setPw1] = useState("");
  const [pw2, setPw2] = useState("");
  const [pwBusy, setPwBusy] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.full_name ?? "");
    setUsername(profile.username ?? "");
    setPhone(profile.phone ?? "");
    setOrganization(profile.organization ?? "");
  }, [profile]);

  const saveProfile = async () => {
    if (!user) return;
    setSaving(true);
    const { error } = await supabase.from("profiles").upsert({
      id: user.id,
      email: user.email ?? null,
      full_name: fullName.trim() || null,
      username: username.trim() || null,
      phone: phone.trim() || null,
      organization: organization.trim() || null,
    });
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(t("profileSaved"));
    void reload();
  };

  const uploadAvatar = async (file: File | undefined | null) => {
    if (!file || !user) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Max 5 MB");
      return;
    }
    setUploading(true);
    const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
    const path = `${user.id}/avatar-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("avatars").upload(path, file, { upsert: true });
    if (error) {
      setUploading(false);
      toast.error(error.message);
      return;
    }
    const { error: pErr } = await supabase.from("profiles").upsert({ id: user.id, email: user.email ?? null, avatar_url: path });
    setUploading(false);
    if (pErr) {
      toast.error(pErr.message);
      return;
    }
    toast.success(t("photoUpdated"));
    void reload();
  };

  const removeAvatar = async () => {
    if (!user) return;
    await supabase.from("profiles").upsert({ id: user.id, email: user.email ?? null, avatar_url: null });
    void reload();
  };

  const changePassword = async () => {
    if (pw1.length < 8) {
      toast.error(t("passwordTooShort"));
      return;
    }
    if (pw1 !== pw2) {
      toast.error(t("passwordMismatch"));
      return;
    }
    setPwBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw1 });
    setPwBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setPw1("");
    setPw2("");
    toast.success(t("passwordUpdated"));
  };

  const initials = (fullName || username || user?.email || "?").slice(0, 2).toUpperCase();

  return (
    <AppShell>
      <h1 className="text-2xl font-extrabold">{t("account")}</h1>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Camera className="size-4 text-primary" />
              {t("profilePhoto")}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-4">
            <Avatar className="size-20 border">
              {avatarUrl ? <AvatarImage src={avatarUrl} alt={fullName || "avatar"} /> : null}
              <AvatarFallback>{initials}</AvatarFallback>
            </Avatar>
            <div className="flex flex-wrap gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => void uploadAvatar(e.target.files?.[0])}
              />
              <input
                ref={cameraRef}
                type="file"
                accept="image/*"
                capture="user"
                hidden
                onChange={(e) => void uploadAvatar(e.target.files?.[0])}
              />
              <Button variant="secondary" disabled={uploading} onClick={() => fileRef.current?.click()}>
                {uploading ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />}
                {t("uploadPhoto")}
              </Button>
              <Button variant="outline" disabled={uploading} onClick={() => cameraRef.current?.click()}>
                <Camera className="size-4" />
                {t("takePhoto")}
              </Button>
              {avatarUrl ? (
                <Button variant="ghost" onClick={removeAvatar}>
                  {t("removePhoto")}
                </Button>
              ) : null}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <UserRound className="size-4 text-primary" />
              {t("profileInfo")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1.5">
              <Label>{t("fullName")}</Label>
              <Input value={fullName} maxLength={100} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>{t("username")}</Label>
              <Input value={username} maxLength={40} onChange={(e) => setUsername(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>{t("phone")}</Label>
              <Input value={phone} inputMode="tel" maxLength={25} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>{t("organization")}</Label>
              <Input value={organization} maxLength={120} onChange={(e) => setOrganization(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>{t("email")}</Label>
              <Input value={user?.email ?? ""} readOnly disabled />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted-foreground">{t("roles")}:</span>
              {roles.map((r) => (
                <Badge key={r} variant={r === "admin" ? "default" : "secondary"}>
                  {r}
                </Badge>
              ))}
            </div>
            <Button onClick={saveProfile} disabled={saving} className="w-full">
              {saving ? <Loader2 className="size-4 animate-spin" /> : null}
              {saving ? t("saving") : t("save")}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <KeyRound className="size-4 text-primary" />
              {t("changePassword")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1.5">
              <Label>{t("newPassword")}</Label>
              <Input type="password" value={pw1} onChange={(e) => setPw1(e.target.value)} autoComplete="new-password" />
            </div>
            <div className="space-y-1.5">
              <Label>{t("confirmPassword")}</Label>
              <Input type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" />
            </div>
            <Button onClick={changePassword} disabled={pwBusy} className="w-full">
              {pwBusy ? <Loader2 className="size-4 animate-spin" /> : null}
              {t("updatePassword")}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex flex-wrap gap-2 p-5">
            {isAdmin ? (
              <Button variant="outline" onClick={() => navigate({ to: "/dashboard" })}>
                {t("dashboard")}
              </Button>
            ) : null}
            <Button
              variant="destructive"
              onClick={async () => {
                await supabase.auth.signOut();
                navigate({ to: "/auth", replace: true });
              }}
            >
              {t("signOut")}
            </Button>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
