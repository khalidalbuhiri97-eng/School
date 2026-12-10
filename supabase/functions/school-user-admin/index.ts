import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const allowedRoles = new Set(["teacher", "vice_principal", "secretary", "academic_supervisor", "registrar", "student", "parent"]);

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !anonKey || !serviceKey) throw new Error("Server configuration is incomplete");

    const authHeader = req.headers.get("Authorization") || "";
    if (!authHeader.startsWith("Bearer ")) return new Response(JSON.stringify({ error: "Authentication required" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const callerClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });
    const { data: { user: caller }, error: authError } = await callerClient.auth.getUser();
    if (authError || !caller) return new Response(JSON.stringify({ error: "Invalid session" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const admin = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data: manager, error: managerError } = await admin.from("profiles").select("school_id, role, is_active, is_suspended").eq("id", caller.id).single();
    if (managerError || !manager || !manager.school_id || manager.is_active !== true || manager.is_suspended === true) {
      return new Response(JSON.stringify({ error: "An active school account is required" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    let canManageStaff = manager.role === "admin";
    if (!canManageStaff) {
      const { data: grant } = await admin.from("school_staff_permissions")
        .select("id").eq("school_id", manager.school_id).eq("user_id", caller.id)
        .contains("permissions", { manage_staff: true }).maybeSingle();
      canManageStaff = Boolean(grant);
    }
    if (!canManageStaff) {
      return new Response(JSON.stringify({ error: "You do not have permission to manage school accounts" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const body = await req.json();
    if (body.action === "set_status") {
      const targetId = String(body.userId || "");
      const suspended = body.suspended === true;
      const reason = String(body.reason || "").trim();
      if (!targetId || targetId === caller.id) {
        return new Response(JSON.stringify({ error: "Invalid account selected" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      const { data: target, error: targetError } = await admin.from("profiles")
        .select("id,school_id,role").eq("id", targetId).single();
      if (targetError || !target || target.school_id !== manager.school_id || target.role === "admin") {
        return new Response(JSON.stringify({ error: "Account is outside this school or cannot be suspended" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      const { error: statusError } = await admin.from("profiles").update({
        is_suspended: suspended,
        is_active: !suspended,
        suspension_reason: suspended ? (reason || "قرار إداري") : null,
        suspended_until: null,
        updated_at: new Date().toISOString(),
      }).eq("id", targetId).eq("school_id", manager.school_id);
      if (statusError) throw statusError;
      return new Response(JSON.stringify({ success: true, suspended }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const fullName = String(body.fullName || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const role = String(body.role || "");
    const phone = String(body.phone || "").trim();
    const permissions = body.permissions && typeof body.permissions === "object" ? body.permissions : {};

    if (fullName.length < 3 || !email.includes("@") || password.length < 8 || !allowedRoles.has(role)) {
      return new Response(JSON.stringify({ error: "Enter a valid name, email, password (8+ characters), and permitted school role" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName, school_id: manager.school_id, provisioned_by: caller.id },
    });
    if (createError || !created.user) throw createError || new Error("Could not create account");

    const { error: profileError } = await admin.from("profiles").upsert({
      id: created.user.id,
      school_id: manager.school_id,
      full_name: fullName,
      role,
      phone: phone || null,
      is_active: true,
      is_suspended: false,
      updated_at: new Date().toISOString(),
    }, { onConflict: "id" });

    if (profileError) {
      await admin.auth.admin.deleteUser(created.user.id);
      throw profileError;
    }

    if (["vice_principal", "secretary", "academic_supervisor", "registrar"].includes(role)) {
      const { error: permissionError } = await admin.from("school_staff_permissions").upsert({
        school_id: manager.school_id,
        user_id: created.user.id,
        granted_by: caller.id,
        permissions,
        updated_at: new Date().toISOString(),
      }, { onConflict: "school_id,user_id" });
      if (permissionError) {
        await admin.auth.admin.deleteUser(created.user.id);
        throw permissionError;
      }
    }

    return new Response(JSON.stringify({ success: true, user: { id: created.user.id, email, fullName, role } }), {
      status: 201, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected server error";
    return new Response(JSON.stringify({ error: message }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
