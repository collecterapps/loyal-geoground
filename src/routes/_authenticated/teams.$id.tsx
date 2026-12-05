import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useI18n } from "@/lib/i18n";
import { sendTeamInviteEmailFn } from "@/lib/teams.functions";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Copy, Download, FileText, Loader2, Mail, Paperclip, Send, Trash2, UserMinus } from "lucide-react";

export const Route = createFileRoute("/_authenticated/teams/$id")({
  head: () => ({
    meta: [
      { title: "مساحة الفريق — Loyal GeoGround" },
      { name: "description", content: "رسائل الفريق الميداني وتبادل الملفات والخرائط والتقارير في الوقت الفعلي." },
      { property: "og:title", content: "Team workspace — Loyal GeoGround" },
      { property: "og:description", content: "Real-time team messaging, files, maps and reports." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: TeamPage,
});

type Member = { user_id: string; role: string; full_name: string | null; email: string | null; avatar_url: string | null };
type Msg = {
  id: string;
  user_id: string;
  body: string;
  attachment_path: string | null;
  attachment_name: string | null;
  attachment_type: string | null;
  created_at: string;
};
type Invite = { id: string; token: string; email: string | null; role: string; expires_at: string; used_at: string | null };

function TeamPage() {
  const { id } = Route.useParams();
  const { lang } = useI18n();
  const ar = lang === "ar";
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();
  const sendInviteEmail = useServerFn(sendTeamInviteEmailFn);
  const [team, setTeam] = useState<{ name: string; description: string | null; kind: string } | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [invEmail, setInvEmail] = useState("");
  const [invRole, setInvRole] = useState("member");
  const fileRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const me = members.find((m) => m.user_id === user?.id);
  const teamAdmin = isAdmin || me?.role === "owner" || me?.role === "admin";
  const nameOf = (uid: string) => {
    const m = members.find((x) => x.user_id === uid);
    return m?.full_name || m?.email || (ar ? "عضو" : "Member");
  };

  const loadMembers = () =>
    supabase.rpc("team_member_profiles", { _team: id }).then(({ data }) => setMembers((data ?? []) as Member[]));
  const loadInvites = () =>
    supabase
      .from("team_invites")
      .select("id,token,email,role,expires_at,used_at")
      .eq("team_id", id)
      .order("created_at", { ascending: false })
      .then(({ data }) => setInvites((data ?? []) as Invite[]));

  useEffect(() => {
    supabase.from("teams").select("name,description,kind").eq("id", id).maybeSingle().then(({ data }) => setTeam(data));
    void loadMembers();
    supabase
      .from("team_messages")
      .select("*")
      .eq("team_id", id)
      .order("created_at")
      .limit(500)
      .then(({ data }) => setMsgs((data ?? []) as Msg[]));
    const ch = supabase
      .channel(`team-${id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "team_messages", filter: `team_id=eq.${id}` }, (p) =>
        setMsgs((prev) => (prev.some((m) => m.id === (p.new as Msg).id) ? prev : [...prev, p.new as Msg])),
      )
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "team_messages" }, (p) =>
        setMsgs((prev) => prev.filter((m) => m.id !== (p.old as Msg).id)),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(ch);
    };
  }, [id]);

  useEffect(() => {
    if (teamAdmin) void loadInvites();
  }, [teamAdmin]);

  // Image previews are downloaded through the signed-in session (membership is checked on every
  // fetch) and shown as in-memory object URLs, so no shareable link to a team file is ever issued.
  useEffect(() => {
    const missing = msgs.flatMap((m) =>
      m.attachment_path && m.attachment_type?.startsWith("image/") && !urls[m.attachment_path] ? [m.attachment_path] : [],
    );
    if (!missing.length) return;
    let cancelled = false;
    void Promise.all(
      missing.map(async (path) => {
        const { data } = await supabase.storage.from("team-files").download(path);
        return data ? ([path, URL.createObjectURL(data)] as const) : null;
      }),
    ).then((pairs) => {
      const next: Record<string, string> = {};
      pairs.forEach((p) => p && (next[p[0]] = p[1]));
      if (cancelled) Object.values(next).forEach((u) => URL.revokeObjectURL(u));
      else setUrls((u) => ({ ...u, ...next }));
    });
    return () => {
      cancelled = true;
    };
  }, [msgs]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [msgs.length]);

  const send = async (file?: File) => {
    if (sending || !user || (!text.trim() && !file)) return;
    setSending(true);
    try {
      let attachment: Pick<Msg, "attachment_path" | "attachment_name" | "attachment_type"> = {
        attachment_path: null,
        attachment_name: null,
        attachment_type: null,
      };
      if (file) {
        if (file.size > 20 * 1024 * 1024) throw new Error(ar ? "الحد الأقصى 20 ميجابايت" : "Max 20 MB");
        const safe = file.name.replace(/[^\w.\-]+/g, "_").slice(-80);
        const path = `${id}/${user.id}/${Date.now()}_${safe}`;
        const { error } = await supabase.storage.from("team-files").upload(path, file, { contentType: file.type || "application/octet-stream", upsert: false });
        if (error) throw error;
        attachment = { attachment_path: path, attachment_name: file.name, attachment_type: file.type || "application/octet-stream" };
      }
      const { data, error } = await supabase
        .from("team_messages")
        .insert({ team_id: id, user_id: user.id, body: text.trim().slice(0, 4000), ...attachment })
        .select("*")
        .single();
      if (error) throw error;
      setMsgs((prev) => (prev.some((m) => m.id === data.id) ? prev : [...prev, data as Msg]));
      setText("");
    } catch (e) {
      const message = e instanceof Error ? e.message : typeof e === "object" && e !== null && "message" in e ? String(e.message) : ar ? "تعذر إرسال الرسالة؛ حاول مجدداً." : "Message could not be sent; try again.";
      toast.error(message.slice(0, 200));
    } finally {
      setSending(false);
    }
  };

  const downloadFile = async (m: Msg) => {
    if (!m.attachment_path) return;
    const { data, error } = await supabase.storage.from("team-files").download(m.attachment_path);
    if (error || !data) return void toast.error(ar ? "تعذر تنزيل الملف" : "Could not download the file");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(data);
    a.download = m.attachment_name ?? "file";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };

  const delMsg = async (m: Msg) => {
    const { error } = await supabase.from("team_messages").delete().eq("id", m.id);
    if (error) toast.error(error.message);
    else setMsgs((p) => p.filter((x) => x.id !== m.id));
  };

  const linkFor = (token: string) => `${window.location.origin}/invite/${token}`;

  const createInvite = async (emailIt: boolean) => {
    if (!user) return;
    const email = invEmail.trim() || null;
    if (emailIt && !email) return void toast.error(ar ? "أدخل البريد الإلكتروني" : "Enter an email");
    const { data, error } = await supabase
      .from("team_invites")
      .insert({ team_id: id, email, role: invRole, created_by: user.id })
      .select("id,token,email,role,expires_at,used_at")
      .single();
    if (error || !data) return void toast.error(error?.message ?? "error");
    const link = linkFor(data.token);
    await navigator.clipboard.writeText(link).catch(() => undefined);
    if (emailIt && email) {
      try {
        await sendInviteEmail({ data: { inviteId: data.id, origin: window.location.origin } });
        toast.success(ar ? "تم إرسال الدعوة بالبريد ونسخ الرابط" : "Invite emailed and link copied");
      } catch {
        toast.warning(ar ? "تعذر الإرسال التلقائي، سيُفتح بريدك لإرسالها." : "Auto-send failed; opening your mail app.");
        window.location.href = mailtoFor(email, link);
      }
    } else toast.success(ar ? "تم إنشاء رابط الدعوة ونسخه" : "Invite link created and copied");
    setInvEmail("");
    void loadInvites();
  };

  const msgText = (link: string) =>
    ar ? `دعوة للانضمام إلى فريق «${team?.name}» على Loyal GeoGround: ${link}` : `Join the team "${team?.name}" on Loyal GeoGround: ${link}`;
  const mailtoFor = (email: string, link: string) =>
    `mailto:${email}?subject=${encodeURIComponent(`Loyal GeoGround — ${team?.name}`)}&body=${encodeURIComponent(msgText(link))}`;

  const changeRole = async (m: Member, role: string) => {
    const { error } = await supabase.from("team_members").update({ role }).eq("team_id", id).eq("user_id", m.user_id);
    if (error) toast.error(error.message);
    else void loadMembers();
  };
  const removeMember = async (m: Member) => {
    const { error } = await supabase.from("team_members").delete().eq("team_id", id).eq("user_id", m.user_id);
    if (error) return void toast.error(error.message);
    if (m.user_id === user?.id) navigate({ to: "/teams" });
    else void loadMembers();
  };
  const saveTeam = async () => {
    if (!team) return;
    const { error } = await supabase.from("teams").update({ name: team.name, description: team.description, kind: team.kind }).eq("id", id);
    error ? toast.error(error.message) : toast.success(ar ? "تم الحفظ" : "Saved");
  };
  const deleteTeam = async () => {
    if (!confirm(ar ? "حذف الفريق نهائياً؟" : "Delete this team permanently?")) return;
    const { error } = await supabase.from("teams").delete().eq("id", id);
    error ? toast.error(error.message) : navigate({ to: "/teams" });
  };

  return (
    <AppShell>
      <Link to="/teams" className="text-sm text-primary">
        {ar ? "→ الفرق" : "← Teams"}
      </Link>
      <h1 className="mt-1 text-2xl font-extrabold">{team?.name ?? "..."}</h1>
      {team?.description ? <p className="text-sm text-muted-foreground">{team.description}</p> : null}

      <Tabs defaultValue="chat" className="mt-4">
        <TabsList className="flex w-full flex-wrap justify-start gap-1">
          <TabsTrigger value="chat">{ar ? "الرسائل والملفات" : "Messages & files"}</TabsTrigger>
          <TabsTrigger value="members">
            {ar ? "الأعضاء" : "Members"} ({members.length})
          </TabsTrigger>
          {teamAdmin ? <TabsTrigger value="invites">{ar ? "الدعوات" : "Invites"}</TabsTrigger> : null}
          {teamAdmin ? <TabsTrigger value="settings">{ar ? "الإعدادات" : "Settings"}</TabsTrigger> : null}
        </TabsList>

        <TabsContent value="chat">
          <Card>
            <CardContent className="p-0">
              <div className="h-[55dvh] space-y-3 overflow-y-auto p-4">
                {msgs.length === 0 ? (
                  <p className="py-16 text-center text-sm text-muted-foreground">
                    {ar ? "ابدأ المحادثة: ملاحظات، صور، خرائط، تقارير..." : "Start the conversation: notes, photos, maps, reports..."}
                  </p>
                ) : null}
                {msgs.map((m) => {
                  const mine = m.user_id === user?.id;
                  const url = m.attachment_path ? urls[m.attachment_path] : undefined;
                  return (
                    <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                      <div className={`group min-w-0 max-w-[85%] rounded-lg border px-3 py-2 text-sm ${mine ? "bg-primary/10" : "bg-card"}`}>
                        <p className="text-[11px] font-semibold text-primary">{nameOf(m.user_id)}</p>
                        {m.body ? <p className="whitespace-pre-wrap break-words">{m.body}</p> : null}
                        {m.attachment_path ? (
                          m.attachment_type?.startsWith("image/") && url ? (
                            <a href={url} target="_blank" rel="noreferrer">
                              <img src={url} alt={m.attachment_name ?? ""} className="mt-1 max-h-64 rounded-lg" />
                            </a>
                          ) : (
                            <button type="button" onClick={() => downloadFile(m)} className="mt-1 flex w-full items-center gap-2 rounded-lg border bg-background p-2 text-start text-xs underline-offset-2 hover:underline">
                              <FileText className="size-4 text-primary" />
                              <span className="min-w-0 flex-1 truncate">{m.attachment_name}</span>
                              <Download className="size-4 shrink-0 text-primary" />
                            </button>
                          )
                        ) : null}
                        <div className="mt-1 flex items-center justify-between gap-2">
                          <span className="text-[10px] text-muted-foreground">{new Date(m.created_at).toLocaleString(ar ? "ar" : "en")}</span>
                          {mine || teamAdmin ? (
                            <Button variant="ghost" size="icon" onClick={() => delMsg(m)} aria-label={ar ? "حذف الرسالة" : "Delete message"}>
                              <Trash2 className="size-3 text-destructive" />
                            </Button>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={endRef} />
              </div>
              <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-end gap-2 border-t p-3">
                <input
                  ref={fileRef}
                  type="file"
                  className="hidden"
                  accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.csv,.kml,.kmz,.geojson,.json,.zip,.txt"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void send(f);
                    e.target.value = "";
                  }}
                />
                <Button variant="outline" size="icon" onClick={() => fileRef.current?.click()} disabled={sending} aria-label={ar ? "إرفاق ملف" : "Attach"}>
                  <Paperclip className="size-4" />
                </Button>
                <Textarea
                  rows={1}
                  className="min-h-9 min-w-0"
                  value={text}
                  placeholder={ar ? "اكتب رسالة أو ملاحظة ميدانية..." : "Write a message or field note..."}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void send();
                    }
                  }}
                />
                <Button size="icon" onClick={() => send()} disabled={sending || !text.trim()} aria-label={ar ? "إرسال" : "Send"}>
                  {sending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="members">
          <Card>
            <CardContent className="space-y-2 p-4">
              {members.map((m) => (
                <div key={m.user_id} className="flex flex-wrap items-center gap-2 rounded-xl border p-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{m.full_name || m.email}</p>
                    <p className="truncate text-xs text-muted-foreground" dir="ltr">{m.email}</p>
                  </div>
                  {teamAdmin && m.role !== "owner" ? (
                    <select className="h-8 rounded-md border bg-background px-2 text-xs" value={m.role} onChange={(e) => changeRole(m, e.target.value)}>
                      <option value="member">{ar ? "عضو" : "Member"}</option>
                      <option value="admin">{ar ? "مشرف الفريق" : "Team admin"}</option>
                    </select>
                  ) : (
                    <Badge variant="secondary">{m.role === "owner" ? (ar ? "المالك" : "Owner") : m.role === "admin" ? (ar ? "مشرف" : "Admin") : ar ? "عضو" : "Member"}</Badge>
                  )}
                  {m.role !== "owner" && (teamAdmin || m.user_id === user?.id) ? (
                    <Button variant="ghost" size="icon" onClick={() => removeMember(m)} aria-label={ar ? "إزالة" : "Remove"}>
                      <UserMinus className="size-4 text-destructive" />
                    </Button>
                  ) : null}
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {teamAdmin ? (
          <TabsContent value="invites">
            <Card>
              <CardContent className="space-y-4 p-4">
                <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
                  <Input dir="ltr" type="email" placeholder={ar ? "البريد الإلكتروني (اختياري)" : "Email (optional)"} value={invEmail} onChange={(e) => setInvEmail(e.target.value)} />
                  <select className="h-9 rounded-md border bg-background px-3 text-sm" value={invRole} onChange={(e) => setInvRole(e.target.value)}>
                    <option value="member">{ar ? "عضو" : "Member"}</option>
                    <option value="admin">{ar ? "مشرف الفريق" : "Team admin"}</option>
                  </select>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button onClick={() => createInvite(false)}>
                    <Copy className="size-4" />
                    {ar ? "إنشاء رابط دعوة" : "Create invite link"}
                  </Button>
                  <Button variant="secondary" onClick={() => createInvite(true)}>
                    <Mail className="size-4" />
                    {ar ? "إرسال بالبريد" : "Send by email"}
                  </Button>
                </div>
                <div className="space-y-2">
                  {invites.map((i) => {
                    const link = linkFor(i.token);
                    const expired = new Date(i.expires_at) < new Date();
                    return (
                      <div key={i.id} className="space-y-2 rounded-xl border p-3 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold" dir="ltr">{i.email ?? (ar ? "رابط عام" : "Open link")}</span>
                          <Badge variant={i.used_at ? "default" : expired ? "destructive" : "secondary"}>
                            {i.used_at ? (ar ? "مستخدمة" : "Used") : expired ? (ar ? "منتهية" : "Expired") : ar ? "فعالة" : "Active"}
                          </Badge>
                          <span className="text-muted-foreground">{new Date(i.expires_at).toLocaleDateString(ar ? "ar" : "en")}</span>
                        </div>
                        <p className="truncate text-muted-foreground" dir="ltr">{link}</p>
                        <div className="flex flex-wrap gap-1">
                          <Button size="sm" variant="outline" onClick={() => navigator.clipboard.writeText(link).then(() => toast.success(ar ? "تم النسخ" : "Copied"))}>
                            {ar ? "نسخ" : "Copy"}
                          </Button>
                          <a href={`https://wa.me/?text=${encodeURIComponent(msgText(link))}`} target="_blank" rel="noreferrer"><Button size="sm" variant="outline">WhatsApp</Button></a>
                          <a href={`https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(msgText(""))}`} target="_blank" rel="noreferrer"><Button size="sm" variant="outline">Telegram</Button></a>
                          <a href={mailtoFor(i.email ?? "", link)}><Button size="sm" variant="outline">Email</Button></a>
                          <Button size="sm" variant="outline" onClick={() => { if (navigator.share) void navigator.share({ title: team?.name ?? "Loyal GeoGround", text: msgText(link) }).catch(() => undefined); else void navigator.clipboard.writeText(link); }}>
                              {ar ? "مشاركة" : "Share"}
                          </Button>
                          <Button size="sm" variant="ghost" onClick={async () => { await supabase.from("team_invites").delete().eq("id", i.id); void loadInvites(); }}>
                            <Trash2 className="size-3 text-destructive" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        ) : null}

        {teamAdmin && team ? (
          <TabsContent value="settings">
            <Card>
              <CardContent className="space-y-3 p-4">
                <Input value={team.name} onChange={(e) => setTeam({ ...team, name: e.target.value })} />
                <select className="h-9 w-full rounded-md border bg-background px-3 text-sm" value={team.kind} onChange={(e) => setTeam({ ...team, kind: e.target.value })}>
                  <option value="exploration">{ar ? "فريق استكشاف" : "Exploration team"}</option>
                  <option value="research">{ar ? "فريق بحثي" : "Research team"}</option>
                  <option value="survey">{ar ? "فريق مسوحات" : "Survey team"}</option>
                  <option value="field_project">{ar ? "مشروع ميداني" : "Field project"}</option>
                </select>
                <Textarea value={team.description ?? ""} onChange={(e) => setTeam({ ...team, description: e.target.value })} />
                <div className="flex flex-wrap gap-2">
                  <Button onClick={saveTeam}>{ar ? "حفظ" : "Save"}</Button>
                  <Button variant="destructive" onClick={deleteTeam}>{ar ? "حذف الفريق" : "Delete team"}</Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        ) : null}
      </Tabs>
    </AppShell>
  );
}
