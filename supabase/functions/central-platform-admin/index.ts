import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, "Content-Type": "application/json" },
});
const permissionKeys = ["view_analytics", "manage_schools", "manage_users", "manage_platform_admins", "manage_library", "manage_system_settings"] as const;
type Permission = typeof permissionKeys[number];
const cleanPermissions = (value: unknown, defaults = false): Record<Permission, boolean> => {
  const input = value && typeof value === "object" ? value as Record<string, unknown> : {};
  return Object.fromEntries(permissionKeys.map(key => [key, input[key] === true || (defaults && input[key] === undefined)])) as Record<Permission, boolean>;
};
const hasPermission = (permissions: Record<string, boolean>, key: Permission) => permissions[key] === true;
const count = async (client: any, table: string, filters: Record<string, unknown> = {}) => {
  let q = client.from(table).select("id", { count: "exact", head: true });
  for (const [key, value] of Object.entries(filters)) q = q.eq(key, value);
  const { count: n, error } = await q;
  if (error) throw error;
  return n || 0;
};
const fetchAll = async (client: any, table: string, columns: string, orderBy?: string) => {
  const rows: any[] = [];
  for (let from = 0; ; from += 1000) {
    let query = client.from(table).select(columns).range(from, from + 999);
    if (orderBy) query = query.order(orderBy, { ascending: false });
    const { data, error } = await query;
    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  return { data: rows, error: null };
};
const audit = async (admin: any, actorId: string, action: string, table: string, entityId: string | null, schoolId: string | null, metadata: Record<string, unknown> = {}) => {
  const { error } = await admin.from("audit_logs").insert({
    actor_id: actorId, action, entity_table: table, entity_id: entityId, school_id: schoolId, metadata,
  });
  if (error) throw error;
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  let createdAuthUserId: string | null = null;
  let createdSchoolId: string | null = null;
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !anonKey || !serviceKey) throw new Error("Server configuration is incomplete");
    const authorization = req.headers.get("Authorization") || "";
    const token = authorization.replace(/^Bearer\s+/i, "");
    if (!token) return json({ error: "يجب تسجيل الدخول أولاً." }, 401);

    const userClient = createClient(supabaseUrl, anonKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data: authData, error: authError } = await userClient.auth.getUser(token);
    if (authError || !authData.user) return json({ error: "جلسة الدخول غير صالحة." }, 401);
    const caller = authData.user;
    const admin = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data: actor, error: actorError } = await admin.from("platform_admins")
      .select("user_id,permissions,is_active").eq("user_id", caller.id).maybeSingle();
    if (actorError) throw actorError;
    if (!actor || actor.is_active === false) return json({ error: "هذا الحساب غير مخول لإدارة المنصة." }, 403);
    const permissions = cleanPermissions(actor.permissions);
    const body = await req.json();
    const action = String(body.action || "");
    const required: Record<string, Permission> = {
      create_school: "manage_schools",
      set_school_status: "manage_schools",
      set_user_status: "manage_users",
      create_platform_admin: "manage_platform_admins",
      update_platform_admin: "manage_platform_admins",
      update_system_settings: "manage_system_settings",
    };
    const permission = required[action];
    if (action !== "snapshot" && !permission) return json({ error: "العملية المطلوبة غير مدعومة." }, 400);
    if (action === "snapshot" && !permissionKeys.some(key => permissions[key])) return json({ error: "لا توجد صلاحيات نشطة لهذا الحساب." }, 403);
    if (permission && !hasPermission(permissions, permission)) return json({ error: "ليس لديك الصلاحية اللازمة لتنفيذ هذه العملية." }, 403);

    if (action === "snapshot") {
      const [schoolR, profilesR, classesR, platformR, activitiesR, settingsR, subjects, quizzes, attempts, grades, announcements, library, schedules] = await Promise.all([
        fetchAll(admin, "schools", "id,name,city,address,phone,email,is_active,is_listed,created_at", "created_at"),
        fetchAll(admin, "profiles", "id,full_name,role,school_id,phone,is_active,is_suspended,created_at", "created_at"),
        fetchAll(admin, "classes", "id,school_id"),
        fetchAll(admin, "platform_admins", "user_id,permissions,is_active,note,created_at,created_by,updated_at", "created_at"),
        admin.from("audit_logs").select("id,school_id,actor_id,action,entity_table,entity_id,metadata,created_at").order("created_at", { ascending: false }).limit(30),
        permissions.manage_system_settings ? admin.from("platform_settings").select("key,value,description,updated_at").order("key") : Promise.resolve({ data: [], error: null }),
        count(admin, "subjects"), count(admin, "quizzes"), count(admin, "quiz_attempts"), count(admin, "grade_records"),
        count(admin, "announcements"), count(admin, "learning_library_items"), count(admin, "class_schedules"),
      ]);
      for (const result of [schoolR, profilesR, classesR, platformR, activitiesR, settingsR]) if (result.error) throw result.error;
      const schoolRows = schoolR.data || [];
      const profiles = profilesR.data || [];
      const classRows = classesR.data || [];
      const platformRows = platformR.data || [];
      const platformIds = new Set(platformRows.map((x: any) => x.user_id));
      const schools = schoolRows.map((s: any) => {
        const members = profiles.filter((p: any) => p.school_id === s.id);
        return { ...s, users_count: members.length, students_count: members.filter((p: any) => p.role === "student").length,
          teachers_count: members.filter((p: any) => p.role === "teacher").length, classes_count: classRows.filter((c: any) => c.school_id === s.id).length };
      });
      const users = profiles.slice(0, 500).map((p: any) => ({
        ...p, role: platformIds.has(p.id) ? "platform_admin" : p.role,
        school_name: schoolRows.find((s: any) => s.id === p.school_id)?.name || null,
      }));
      const ids = platformRows.map((p: any) => p.user_id);
      const adminProfiles = ids.length ? await admin.from("profiles").select("id,full_name,phone,created_at").in("id", ids) : { data: [], error: null };
      if (adminProfiles.error) throw adminProfiles.error;
      const adminUsers = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
      if (adminUsers.error) throw adminUsers.error;
      const emails = new Map((adminUsers.data.users || []).map((u: any) => [u.id, u.email || ""]));
      const admins = platformRows.map((row: any) => ({
        ...row, full_name: adminProfiles.data?.find((p: any) => p.id === row.user_id)?.full_name || "مسؤول منصة",
        email: emails.get(row.user_id) || "",
      }));
      const activity = (activitiesR.data || []).map((a: any) => ({
        ...a, actor_name: profiles.find((p: any) => p.id === a.actor_id)?.full_name || "مستخدم",
        school_name: schoolRows.find((s: any) => s.id === a.school_id)?.name || null,
      }));
      const activeUsers = profiles.filter((p: any) => p.is_active && !p.is_suspended).length;
      const canSeeAnalytics = hasPermission(permissions, "view_analytics");
      const metrics: Record<string, number> = {};
      if (canSeeAnalytics || hasPermission(permissions, "manage_schools")) {
        metrics.schools = schoolRows.length;
        metrics.active_schools = schoolRows.filter((s: any) => s.is_active).length;
        metrics.inactive_schools = schoolRows.filter((s: any) => !s.is_active).length;
      }
      if (canSeeAnalytics || hasPermission(permissions, "manage_users")) {
        metrics.users = profiles.length; metrics.active_users = activeUsers; metrics.suspended_users = profiles.length - activeUsers;
      }
      if (canSeeAnalytics) {
        metrics.students = profiles.filter((p: any) => p.role === "student").length;
        metrics.teachers = profiles.filter((p: any) => p.role === "teacher").length;
        metrics.school_admins = profiles.filter((p: any) => p.role === "admin" && !platformIds.has(p.id)).length;
        metrics.classes = classRows.length; metrics.subjects = subjects; metrics.quizzes = quizzes; metrics.quiz_attempts = attempts;
        metrics.grade_records = grades; metrics.announcements = announcements; metrics.library_items = library;
        metrics.timetable_entries = schedules; metrics.platform_admins = platformRows.length;
      } else if (hasPermission(permissions, "manage_platform_admins")) {
        metrics.platform_admins = platformRows.length;
      }
      return json({
        metrics,
        schools: (canSeeAnalytics || hasPermission(permissions, "manage_schools")) ? schools : [],
        users: (canSeeAnalytics || hasPermission(permissions, "manage_users")) ? users : [],
        admins: hasPermission(permissions, "manage_platform_admins") ? admins : [],
        recent_activity: canSeeAnalytics ? activity : [],
        settings: hasPermission(permissions, "manage_system_settings")
          ? Object.fromEntries((settingsR.data || []).map((row: any) => [row.key, row.value]))
          : {},
        my_permissions: permissions,
      });
    }

    if (action === "create_school") {
      const name = String(body.name || "").trim();
      const city = String(body.city || "").trim();
      const address = String(body.address || "").trim();
      const phone = String(body.phone || "").trim();
      const email = String(body.directorEmail || "").trim().toLowerCase();
      const directorName = String(body.directorName || "").trim();
      if (name.length < 3 || directorName.length < 3 || !email.includes("@")) return json({ error: "أدخل اسم المدرسة واسم المدير وبريداً إلكترونياً صحيحاً." }, 400);
      const { data: school, error: schoolError } = await admin.from("schools").insert({
        name, city: city || null, address: address || null, phone: phone || null,
        email: String(body.schoolEmail || "").trim().toLowerCase() || null,
        created_by: caller.id, is_active: true, is_listed: false,
      }).select("id,name").single();
      if (schoolError) throw schoolError;
      createdSchoolId = school.id;
      const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
        data: { full_name: directorName, school_name: name, invited_by_platform: true },
      });
      if (inviteError || !invited.user) throw inviteError || new Error("تعذر إرسال دعوة مدير المدرسة.");
      createdAuthUserId = invited.user.id;
      const { error: profileError } = await admin.from("profiles").upsert({
        id: invited.user.id, school_id: school.id, full_name: directorName, role: "admin",
        is_active: true, is_suspended: false,
      }, { onConflict: "id" });
      if (profileError) throw profileError;
      await audit(admin, caller.id, "platform_school_created", "schools", school.id, school.id, {
        school_name: name, director_email: email, director_name: directorName,
      });
      createdSchoolId = null;
      createdAuthUserId = null;
      return json({ success: true, school, directorEmail: email, invitationSent: true }, 201);
    }

    if (action === "set_school_status") {
      const schoolId = String(body.schoolId || "");
      const active = body.active === true;
      if (!schoolId) return json({ error: "حدد المدرسة أولاً." }, 400);
      const { data: school, error } = await admin.from("schools").update({ is_active: active, updated_at: new Date().toISOString() })
        .eq("id", schoolId).select("id,name,is_active").maybeSingle();
      if (error) throw error;
      if (!school) return json({ error: "المدرسة غير موجودة." }, 404);
      await audit(admin, caller.id, active ? "platform_school_activated" : "platform_school_deactivated", "schools", school.id, school.id, { school_name: school.name });
      return json({ success: true, school });
    }

    if (action === "set_user_status") {
      const userId = String(body.userId || "");
      const suspended = body.suspended === true;
      const reason = String(body.reason || "").trim();
      if (!userId || userId === caller.id) return json({ error: "لا يمكنك تغيير حالة حسابك من هذه الشاشة." }, 400);
      const { data: target } = await admin.from("profiles").select("id,full_name,school_id,role").eq("id", userId).maybeSingle();
      if (!target) return json({ error: "المستخدم غير موجود." }, 404);
      if (await admin.from("platform_admins").select("user_id").eq("user_id", userId).maybeSingle().then((r: any) => r.data)) return json({ error: "إدارة حسابات مسؤولي المنصة تتم من قسم مسؤولي المنصة." }, 403);
      const { error } = await admin.from("profiles").update({
        is_active: !suspended, is_suspended: suspended,
        suspension_reason: suspended ? (reason || "قرار إداري من المنصة") : null,
        suspended_until: null, updated_at: new Date().toISOString(),
      }).eq("id", userId);
      if (error) throw error;
      await audit(admin, caller.id, "platform_user_status_changed", "profiles", userId, target.school_id, {
        full_name: target.full_name, is_active: !suspended, is_suspended: suspended, reason,
      });
      return json({ success: true });
    }

    if (action === "create_platform_admin") {
      const fullName = String(body.fullName || "").trim();
      const email = String(body.email || "").trim().toLowerCase();
      const note = String(body.note || "").trim();
      const newPermissions = cleanPermissions(body.permissions);
      if (fullName.length < 3 || !email.includes("@")) return json({ error: "أدخل الاسم وبريداً إلكترونياً صحيحاً." }, 400);
      if (!permissionKeys.some(key => newPermissions[key])) return json({ error: "امنح مسؤول المنصة صلاحية واحدة على الأقل." }, 400);
      const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
        data: { full_name: fullName, platform_admin_invite: true },
      });
      if (inviteError || !invited.user) throw inviteError || new Error("تعذر إرسال دعوة مسؤول المنصة.");
      createdAuthUserId = invited.user.id;
      const { error: profileError } = await admin.from("profiles").upsert({
        id: invited.user.id, school_id: null, full_name: fullName, role: "admin",
        is_active: true, is_suspended: false,
      }, { onConflict: "id" });
      if (profileError) throw profileError;
      const { error: insertError } = await admin.from("platform_admins").insert({
        user_id: invited.user.id, permissions: newPermissions, note: note || null,
        is_active: true, created_by: caller.id,
      });
      if (insertError) throw insertError;
      await audit(admin, caller.id, "platform_admin_invited", "platform_admins", invited.user.id, null, { full_name: fullName, email, permissions: newPermissions });
      createdAuthUserId = null;
      return json({ success: true, fullName, email, invitationSent: true }, 201);
    }

    if (action === "update_system_settings") {
      const input = body.settings && typeof body.settings === "object" ? body.settings as Record<string, unknown> : {};
      const definitions: Record<string, { max: number; required?: boolean; email?: boolean; description: string }> = {
        platform_name: { max: 80, required: true, description: "اسم المنصة" },
        support_email: { max: 160, email: true, description: "بريد الدعم الفني" },
        support_phone: { max: 40, description: "هاتف الدعم الفني" },
        announcement_banner: { max: 500, description: "رسالة عامة في صفحة الدخول" },
      };
      const rows: any[] = [];
      for (const [key, definition] of Object.entries(definitions)) {
        const value = String(input[key] ?? "").trim();
        if (definition.required && value.length < 3) return json({ error: "اسم المنصة يجب أن يحتوي على ثلاثة أحرف على الأقل." }, 400);
        if (value.length > definition.max) return json({ error: "قيمة أحد الإعدادات أطول من الحد المسموح." }, 400);
        if (definition.email && value && !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(value)) return json({ error: "بريد الدعم الفني غير صحيح." }, 400);
        rows.push({ key, value, description: definition.description, updated_by: caller.id, updated_at: new Date().toISOString() });
      }
      const { error } = await admin.from("platform_settings").upsert(rows, { onConflict: "key" });
      if (error) throw error;
      await audit(admin, caller.id, "platform_system_settings_updated", "platform_settings", null, null, { changed_keys: rows.map(row => row.key) });
      return json({ success: true, settings: Object.fromEntries(rows.map(row => [row.key, row.value])) });
    }

    if (action === "update_platform_admin") {
      const userId = String(body.userId || "");
      const active = body.active === true;
      const newPermissions = cleanPermissions(body.permissions);
      const note = String(body.note || "").trim();
      if (!userId || userId === caller.id) return json({ error: "لا يمكنك تعديل صلاحيات حسابك من هذه الشاشة." }, 400);
      if (!permissionKeys.some(key => newPermissions[key]) && active) return json({ error: "يجب منح صلاحية واحدة على الأقل." }, 400);
      const { data: target, error: targetError } = await admin.from("platform_admins").select("user_id,permissions,is_active").eq("user_id", userId).maybeSingle();
      if (targetError) throw targetError;
      if (!target) return json({ error: "مسؤول المنصة غير موجود." }, 404);
      if (target.is_active && cleanPermissions(target.permissions).manage_platform_admins &&
          (!active || !newPermissions.manage_platform_admins)) {
        const { count: managers, error: managerError } = await admin.from("platform_admins").select("user_id", { count: "exact", head: true })
          .eq("is_active", true).contains("permissions", { manage_platform_admins: true });
        if (managerError) throw managerError;
        if ((managers || 0) <= 1) return json({ error: "لا يمكن سحب صلاحية آخر مسؤول قادر على إدارة مسؤولي المنصة." }, 409);
      }
      const { error } = await admin.from("platform_admins").update({
        is_active: active, permissions: newPermissions, note: note || null, updated_at: new Date().toISOString(),
      }).eq("user_id", userId);
      if (error) throw error;
      await audit(admin, caller.id, "platform_admin_permissions_updated", "platform_admins", userId, null, { is_active: active, permissions: newPermissions });
      return json({ success: true });
    }
    return json({ error: "العملية المطلوبة غير مدعومة." }, 400);
  } catch (error) {
    if (createdAuthUserId) {
      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const admin = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
      await admin.auth.admin.deleteUser(createdAuthUserId);
    }
    if (createdSchoolId) {
      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const admin = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
      await admin.from("schools").delete().eq("id", createdSchoolId);
    }
    return json({ error: error instanceof Error ? error.message : "Unexpected server error" }, 400);
  }
});