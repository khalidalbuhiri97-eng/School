import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const allowedRoles = new Set(["teacher", "vice_principal", "secretary", "academic_supervisor", "registrar", "student", "parent"]);
const staffRoles = new Set(["vice_principal", "secretary", "academic_supervisor", "registrar"]);
const randomToken = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
};
const hashToken = async (token: string) => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest)).map(x => x.toString(16).padStart(2, "0")).join("");
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !anonKey || !serviceKey) throw new Error("Server configuration is incomplete");
    const admin = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const body = await req.json();
    const action = String(body.action || "");

    if (action === "preview_invitation") {
      const token = String(body.token || "");
      if (token.length < 30) return json({ error: "رابط الدعوة غير صالح." }, 400);
      const tokenHash = await hashToken(token);
      const { data: invite } = await admin.from("school_invitations").select("school_id,role,class_id,grade_level,expires_at,max_uses,uses_count,revoked_at").eq("token_hash", tokenHash).maybeSingle();
      if (!invite || invite.revoked_at || new Date(invite.expires_at).getTime() <= Date.now() || invite.uses_count >= invite.max_uses) return json({ error: "رابط الدعوة غير صالح أو منتهي أو استُنفد." }, 404);
      const { data: school } = await admin.from("schools").select("name,is_active").eq("id", invite.school_id).maybeSingle();
      if (!school?.is_active) return json({ error: "المدرسة غير نشطة حالياً." }, 403);
      let gradeLevel = invite.grade_level || "";
      if (invite.class_id) {
        const { data: cls } = await admin.from("classes").select("name,grade_level").eq("id", invite.class_id).eq("school_id", invite.school_id).maybeSingle();
        if (!cls) return json({ error: "الفصل المرتبط بالدعوة لم يعد متاحاً." }, 404);
        gradeLevel = cls.name + (cls.grade_level ? " · " + cls.grade_level : "");
      }
      return json({ valid: true, role: invite.role, schoolName: school.name, gradeLevel });
    }

    if (action === "accept_invitation") {
      const token = String(body.token || "");
      const fullName = String(body.fullName || "").trim();
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      const phone = String(body.phone || "").trim();
      if (token.length < 30 || fullName.length < 3 || !email.includes("@") || password.length < 8) return json({ error: "تحقق من الاسم والبريد وكلمة المرور." }, 400);
      const tokenHash = await hashToken(token);
      const { data: found } = await admin.from("school_invitations").select("*").eq("token_hash", tokenHash).maybeSingle();
      if (!found || found.revoked_at || new Date(found.expires_at).getTime() <= Date.now() || found.uses_count >= found.max_uses) return json({ error: "رابط الدعوة غير صالح أو منتهي أو استُنفد." }, 404);
      if (found.email_restriction && found.email_restriction.toLowerCase() !== email) return json({ error: "هذه الدعوة مخصصة لبريد إلكتروني آخر." }, 403);
      const { data: school } = await admin.from("schools").select("name,is_active").eq("id", found.school_id).maybeSingle();
      if (!school?.is_active) return json({ error: "المدرسة غير نشطة." }, 403);
      const { data: claimed, error: claimError } = await admin.from("school_invitations")
        .update({ uses_count: found.uses_count + 1 })
        .eq("id", found.id).eq("uses_count", found.uses_count).is("revoked_at", null)
        .gt("expires_at", new Date().toISOString()).lt("uses_count", found.max_uses).select("*").maybeSingle();
      if (claimError || !claimed) return json({ error: "تم استخدام رابط الدعوة أو لم يعد متاحاً." }, 409);
      let newUserId: string | null = null;
      try {
        const { data: created, error: createError } = await admin.auth.admin.createUser({
          email, password, email_confirm: true,
          user_metadata: { full_name: fullName, school_id: found.school_id, invited_role: found.role }
        });
        if (createError || !created.user) throw createError || new Error("تعذر إنشاء حساب الدخول.");
        newUserId = created.user.id;
        let gradeLevel = found.grade_level || null;
        let academicYear: string | null = null;
        if (found.class_id) {
          const { data: cls, error: classError } = await admin.from("classes").select("id,grade_level,academic_year,is_active").eq("id", found.class_id).eq("school_id", found.school_id).single();
          if (classError || !cls?.is_active) throw new Error("الفصل غير متاح حالياً.");
          gradeLevel = gradeLevel || cls.grade_level;
          academicYear = cls.academic_year;
        }
        const { error: profileError } = await admin.from("profiles").upsert({
          id: newUserId, school_id: found.school_id, full_name: fullName, role: found.role,
          phone: phone || null, grade_level: found.role === "student" ? gradeLevel : null,
          academic_track: found.role === "student" ? (String(body.academicTrack || found.academic_track || "").trim() || null) : null,
          is_active: true, is_suspended: false
        }, { onConflict: "id" });
        if (profileError) throw profileError;
        if (found.role === "student" && found.class_id) {
          const { error: enrollmentError } = await admin.from("class_enrollments").insert({
            school_id: found.school_id, class_id: found.class_id, student_id: newUserId,
            academic_year: academicYear || new Date().getFullYear().toString()
          });
          if (enrollmentError) throw enrollmentError;
        }
        if (staffRoles.has(found.role)) {
          const { error: permissionError } = await admin.from("school_staff_permissions").upsert({
            school_id: found.school_id, user_id: newUserId, granted_by: found.created_by,
            permissions: found.permissions || {}, updated_at: new Date().toISOString()
          }, { onConflict: "school_id,user_id" });
          if (permissionError) throw permissionError;
        }
        return json({ success: true, role: found.role, schoolName: school.name }, 201);
      } catch (error) {
        if (newUserId) await admin.auth.admin.deleteUser(newUserId);
        await admin.from("school_invitations").update({ uses_count: Math.max(0, claimed.uses_count - 1) }).eq("id", found.id).eq("uses_count", claimed.uses_count);
        throw error;
      }
    }

    const authHeader = req.headers.get("Authorization") || "";
    if (!authHeader.startsWith("Bearer ")) return json({ error: "Authentication required" }, 401);
    const callerClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });
    const { data: { user: caller }, error: authError } = await callerClient.auth.getUser();
    if (authError || !caller) return json({ error: "Invalid session" }, 401);
    const { data: manager, error: managerError } = await admin.from("profiles").select("school_id,role,is_active,is_suspended").eq("id", caller.id).single();
    if (managerError || !manager?.school_id || manager.is_active !== true || manager.is_suspended === true) return json({ error: "An active school account is required" }, 403);
    let canManageStaff = manager.role === "admin";
    if (!canManageStaff && action === "send_notification") {
      const { data: grant } = await admin.from("school_staff_permissions").select("id").eq("school_id", manager.school_id).eq("user_id", caller.id).contains("permissions", { manage_notifications: true }).maybeSingle();
      canManageStaff = Boolean(grant);
    }
    if (!canManageStaff) {
      const { data: grant } = await admin.from("school_staff_permissions").select("id").eq("school_id", manager.school_id).eq("user_id", caller.id).contains("permissions", { manage_staff: true }).maybeSingle();
      canManageStaff = Boolean(grant);
    }
    if (!canManageStaff) return json({ error: "لا تملك صلاحية تنفيذ هذه العملية الإدارية." }, 403);

    if (action === "send_notification") {
      let allowed = manager.role === "admin";
      if (!allowed) {
        const { data: grant } = await admin.from("school_staff_permissions").select("id").eq("school_id", manager.school_id).eq("user_id", caller.id).contains("permissions", { manage_notifications: true }).maybeSingle();
        allowed = Boolean(grant);
      }
      if (!allowed) return json({ error: "لا تملك صلاحية إرسال إشعارات المدرسة." }, 403);
      const title = String(body.title || "").trim();
      const message = String(body.message || "").trim();
      const targetRole = String(body.targetRole || "all");
      if (title.length < 3 || title.length > 160 || message.length < 3 || message.length > 3000) return json({ error: "تحقق من عنوان الإشعار ومحتواه." }, 400);
      const query = admin.from("profiles").select("id").eq("school_id", manager.school_id).eq("is_active", true).eq("is_suspended", false);
      if (targetRole !== "all") query.eq("role", targetRole);
      const { data: recipients, error: recipientsError } = await query.limit(5000);
      if (recipientsError) throw recipientsError;
      const rows = (recipients || []).map((p: any) => ({ school_id: manager.school_id, user_id: p.id, title, body: message, notification_type: "announcement" }));
      if (!rows.length) return json({ success: true, sent: 0 });
      const { error: insertError } = await admin.from("notifications").insert(rows);
      if (insertError) throw insertError;
      return json({ success: true, sent: rows.length });
    }

    if (action === "set_permissions") {
      if (manager.role !== "admin") return json({ error: "تعديل صلاحيات الحسابات متاح لمدير المدرسة فقط." }, 403);
      const targetId = String(body.userId || "");
      const permissions = body.permissions && typeof body.permissions === "object" ? body.permissions : {};
      if (!targetId || targetId === caller.id) return json({ error: "حدد حساباً صالحاً." }, 400);
      const { data: target } = await admin.from("profiles").select("id,role,school_id").eq("id", targetId).maybeSingle();
      if (!target || target.school_id !== manager.school_id || target.role === "admin" || (!staffRoles.has(target.role) && target.role !== "teacher")) return json({ error: "التفويض الإداري يقتصر على حسابات الموظفين والمعلمين، ولا يطبق على الطلاب أو أولياء الأمور." }, 403);
      const allowed = ["manage_classes","manage_staff","manage_students","view_students","view_grades","approve_grades","view_attendance","manage_attendance","manage_lessons","manage_announcements","manage_messages","manage_notifications","manage_school_profile"];
      const safePermissions: Record<string,boolean> = {};
      for (const key of allowed) safePermissions[key] = permissions[key] === true;
      const { error: saveError } = await admin.from("school_staff_permissions").upsert({
        school_id: manager.school_id, user_id: targetId, granted_by: caller.id,
        permissions: safePermissions, updated_at: new Date().toISOString()
      }, { onConflict: "school_id,user_id" });
      if (saveError) throw saveError;
      return json({ success: true, permissions: safePermissions });
    }

    if (action === "create_invitation") {
      const role = String(body.role || "");
      const classId = body.classId ? String(body.classId) : null;
      const emailRestriction = String(body.emailRestriction || "").trim().toLowerCase() || null;
      const days = Math.max(1, Math.min(30, Number(body.expiresDays) || 7));
      const maxUses = Math.max(1, Math.min(500, Number(body.maxUses) || 1));
      if (!allowedRoles.has(role)) return json({ error: "فئة الدعوة غير مسموحة." }, 400);
      if (manager.role !== "admin" && staffRoles.has(role)) return json({ error: "إصدار دعوات المناصب الإدارية العليا متاح لمدير المدرسة فقط." }, 403);
      if (role === "student" && !classId) return json({ error: "يجب تحديد فصل للطالب." }, 400);
      if (emailRestriction && !emailRestriction.includes("@")) return json({ error: "البريد المحدد غير صحيح." }, 400);
      if (classId) {
        const { data: cls } = await admin.from("classes").select("id,is_active").eq("id", classId).eq("school_id", manager.school_id).maybeSingle();
        if (!cls?.is_active) return json({ error: "الفصل المحدد غير موجود أو غير نشط." }, 400);
      }
      const token = randomToken();
      const tokenHash = await hashToken(token);
      const permissions = staffRoles.has(role) && body.permissions && typeof body.permissions === "object" ? body.permissions : {};
      const { data: invitation, error: inviteError } = await admin.from("school_invitations").insert({
        school_id: manager.school_id, token_hash: tokenHash, role, class_id: classId,
        grade_level: String(body.gradeLevel || "").trim() || null,
        academic_track: String(body.academicTrack || "").trim() || null,
        email_restriction: emailRestriction, permissions, created_by: caller.id,
        expires_at: new Date(Date.now() + days * 86400000).toISOString(), max_uses: maxUses
      }).select("id,role,expires_at,max_uses").single();
      if (inviteError) throw inviteError;
      return json({ success: true, token, invitation }, 201);
    }

    if (action === "list_invitations") {
      const { data: rows, error } = await admin.from("school_invitations")
        .select("id,role,class_id,created_at,expires_at,max_uses,uses_count,revoked_at,email_restriction")
        .eq("school_id", manager.school_id).order("created_at", { ascending: false }).limit(30);
      if (error) throw error;
      return json({ invitations: rows || [] });
    }

    if (action === "revoke_invitation") {
      const invitationId = String(body.invitationId || "");
      if (!invitationId) return json({ error: "حدد الدعوة المراد إلغاؤها." }, 400);
      const { data: row, error: revokeError } = await admin.from("school_invitations")
        .update({ revoked_at: new Date().toISOString() })
        .eq("id", invitationId).eq("school_id", manager.school_id).is("revoked_at", null)
        .select("id").maybeSingle();
      if (revokeError) throw revokeError;
      if (!row) return json({ error: "الدعوة غير موجودة أو ملغاة مسبقاً." }, 404);
      return json({ success: true });
    }

    if (action === "set_status") {
      const targetId = String(body.userId || "");
      const suspended = body.suspended === true;
      const reason = String(body.reason || "").trim();
      if (!targetId || targetId === caller.id) return json({ error: "Invalid account selected" }, 400);
      const { data: target } = await admin.from("profiles").select("id,school_id,role").eq("id", targetId).single();
      if (!target || target.school_id !== manager.school_id || target.role === "admin") return json({ error: "الحساب خارج المدرسة أو لا يمكن إيقافه." }, 403);
      const { error } = await admin.from("profiles").update({ is_suspended: suspended, is_active: !suspended, suspension_reason: suspended ? (reason || "قرار إداري") : null, suspended_until: null, updated_at: new Date().toISOString() }).eq("id", targetId).eq("school_id", manager.school_id);
      if (error) throw error;
      return json({ success: true, suspended });
    }

    return json({ error: "Unsupported action" }, 400);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Unexpected server error" }, 400);
  }
});
