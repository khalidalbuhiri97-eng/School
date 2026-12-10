import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from './lib/supabase';
import { Copy, Link2, Users, GraduationCap, BookOpen, ShieldCheck, CheckCircle2, Clock3, UserPlus } from 'lucide-react';

type InviteRole = 'student' | 'teacher' | 'vice_principal' | 'secretary' | 'academic_supervisor' | 'registrar' | 'parent';
const roleLabels: Record<InviteRole, string> = {
  student: 'طالب', teacher: 'معلم', vice_principal: 'وكيل المدرسة',
  secretary: 'سكرتارية', academic_supervisor: 'مشرف أكاديمي',
  registrar: 'مسؤول التسجيل', parent: 'ولي أمر'
};

export function InvitationCenter({ user }: { user: { id: string; role: string; schoolName: string } }) {
  const [role, setRole] = useState<InviteRole>('student');
  const [classes, setClasses] = useState<any[]>([]);
  const [classId, setClassId] = useState('');
  const [grade, setGrade] = useState('');
  const [track, setTrack] = useState('');
  const [email, setEmail] = useState('');
  const [expiresDays, setExpiresDays] = useState('7');
  const [maxUses, setMaxUses] = useState('1');
  const [permissions, setPermissions] = useState({ manage_classes: false, manage_staff: false, manage_students: false, view_students: true, view_grades: true, approve_grades: false, view_attendance: true, manage_attendance: false, manage_lessons: false, manage_announcements: false, manage_messages: false, manage_notifications: false, manage_school_profile: false });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [inviteUrl, setInviteUrl] = useState('');
  const [invitations, setInvitations] = useState<any[]>([]);

  useEffect(() => {
    let alive = true;
    supabase.from('classes').select('id,name,grade_level,academic_year').eq('is_active', true).order('name')
      .then(({ data }) => { if (alive) setClasses(data || []); });
    return () => { alive = false; };
  }, []);

  const selectedClass = useMemo(() => classes.find(x => x.id === classId), [classes, classId]);
  useEffect(() => {
    if (selectedClass) setGrade(selectedClass.grade_level || '');
  }, [selectedClass]);

  const refreshInvitations = async () => {
    const { data, error } = await supabase.functions.invoke('school-user-admin', { body: { action: 'list_invitations' } });
    if (!error && !data?.error) setInvitations(data?.invitations || []);
  };
  useEffect(() => { refreshInvitations(); }, []);
  const revokeInvitation = async (id: string) => {
    const { data, error } = await supabase.functions.invoke('school-user-admin', { body: { action: 'revoke_invitation', invitationId: id } });
    if (error || data?.error) { setNotice(data?.error || error?.message || 'تعذر إلغاء الدعوة.'); return; }
    setNotice('تم إلغاء رابط الدعوة.'); refreshInvitations();
  };

  const createInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setNotice(''); setInviteUrl('');
    try {
      const { data, error } = await supabase.functions.invoke('school-user-admin', {
        body: {
          action: 'create_invitation', role,
          classId: role === 'student' ? classId : null,
          gradeLevel: grade || null, academicTrack: track || null,
          emailRestriction: email.trim() || null,
          expiresDays: Number(expiresDays), maxUses: Number(maxUses),
          permissions: ['vice_principal','secretary','academic_supervisor','registrar'].includes(role) ? permissions : {}
        }
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      const url = new URL(window.location.href);
      url.search = '';
      url.hash = '';
      url.searchParams.set('invite', data.token);
      setInviteUrl(url.toString());
      setNotice('تم إنشاء رابط الدعوة. أرسله إلى الشخص أو الأشخاص المحددين.');
      await refreshInvitations();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'تعذر إنشاء رابط الدعوة.');
    } finally { setBusy(false); }
  };

  const copyLink = async () => {
    try { await navigator.clipboard.writeText(inviteUrl); setNotice('تم نسخ رابط الدعوة.'); }
    catch { setNotice('تعذر النسخ التلقائي؛ انسخ الرابط من الحقل.'); }
  };

  return <section className="rounded-3xl border border-indigo-100 bg-gradient-to-br from-white to-indigo-50 p-5 shadow-sm dark:border-slate-700 dark:from-slate-800 dark:to-slate-900">
    <div className="mb-5 flex items-start justify-between gap-3">
      <div><div className="mb-1 flex items-center gap-2 text-indigo-700 dark:text-indigo-300"><Link2 className="h-5 w-5"/><h3 className="font-black">مركز دعوات الانضمام للمدرسة</h3></div>
        <p className="text-xs leading-6 text-slate-500">أصدر رابطاً مستقلاً لكل فئة. يحدد الرابط دور المستخدم ومدرسته، ولا يستطيع التسجيل العام اختيار الصلاحية بنفسه.</p></div>
      <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-bold text-indigo-700">{user.schoolName}</span>
    </div>
    <form onSubmit={createInvite} className="grid gap-3 md:grid-cols-2">
      <label className="text-xs font-bold text-slate-600 dark:text-slate-300">نوع الدعوة
        <select className="form-field mt-1" value={role} onChange={e=>{setRole(e.target.value as InviteRole);setClassId('');setInviteUrl('');}}>
          {Object.entries(roleLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      {role === 'student' && <label className="text-xs font-bold text-slate-600 dark:text-slate-300">الفصل الذي سيلتحق به الطالب
        <select className="form-field mt-1" required value={classId} onChange={e=>setClassId(e.target.value)}><option value="">اختر الفصل</option>{classes.map(c=><option key={c.id} value={c.id}>{c.name} · {c.grade_level}</option>)}</select>
      </label>}
      {role === 'student' && <label className="text-xs font-bold text-slate-600 dark:text-slate-300">المسار الدراسي
        <input className="form-field mt-1" value={track} onChange={e=>setTrack(e.target.value)} placeholder="مثال: علمي / أدبي"/>
      </label>}
      <label className="text-xs font-bold text-slate-600 dark:text-slate-300">ربط الدعوة ببريد محدد (اختياري)
        <input className="form-field mt-1" type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@example.com"/>
      </label>
      <label className="text-xs font-bold text-slate-600 dark:text-slate-300">صلاحية الرابط
        <select className="form-field mt-1" value={expiresDays} onChange={e=>setExpiresDays(e.target.value)}><option value="1">يوم واحد</option><option value="3">3 أيام</option><option value="7">7 أيام</option><option value="14">14 يوماً</option><option value="30">30 يوماً</option></select>
      </label>
      <label className="text-xs font-bold text-slate-600 dark:text-slate-300">عدد مرات الاستخدام
        <select className="form-field mt-1" value={maxUses} onChange={e=>setMaxUses(e.target.value)}><option value="1">مرة واحدة (موصى به)</option><option value="5">5 أشخاص</option><option value="10">10 أشخاص</option><option value="25">25 شخصاً</option><option value="100">100 شخص</option></select>
      </label>
      {['vice_principal','secretary','academic_supervisor','registrar'].includes(role) && <div className="md:col-span-2 rounded-2xl border border-blue-100 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
        <div className="mb-3 flex items-center gap-2 text-sm font-black"><ShieldCheck className="h-4 w-4 text-indigo-600"/>الصلاحيات المفوضة لهذا المسؤول</div>
        <div className="grid gap-2 sm:grid-cols-2">
          {([['manage_classes','إدارة الفصول والمقررات'],['manage_staff','إدارة الحسابات والدعوات'],['manage_students','إدارة سجلات الطلاب'],['view_students','عرض بيانات الطلاب'],['view_grades','عرض الدرجات'],['approve_grades','مراجعة واعتماد الدرجات'],['view_attendance','عرض سجل الحضور'],['manage_attendance','تسجيل وتعديل الحضور'],['manage_lessons','إدارة المحاضرات والروابط'],['manage_announcements','إدارة الإعلانات'],['manage_messages','إدارة المراسلات'],['manage_notifications','إرسال الإشعارات'],['manage_school_profile','تعديل إعدادات المدرسة']] as [keyof typeof permissions,string][]).map(([key,label])=><label key={key} className="flex items-center gap-2 text-xs"><input type="checkbox" checked={permissions[key]} onChange={e=>setPermissions(p=>({...p,[key]:e.target.checked}))}/>{label}</label>)}
        </div>
      </div>}
      <button disabled={busy || (role==='student' && !classId)} className="md:col-span-2 flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-black text-white shadow hover:bg-indigo-700 disabled:opacity-50"><UserPlus className="h-4 w-4"/>{busy?'جارٍ إصدار الرابط...':'إصدار رابط الدعوة'}</button>
    </form>
    {notice && <p className="mt-3 rounded-xl bg-blue-50 p-3 text-xs text-blue-800 dark:bg-blue-950 dark:text-blue-200">{notice}</p>}
    {inviteUrl && <div className="mt-3 rounded-2xl border border-emerald-200 bg-white p-3 dark:border-emerald-900 dark:bg-slate-800">
      <div className="mb-2 flex items-center gap-2 text-sm font-bold text-emerald-700"><CheckCircle2 className="h-4 w-4"/>رابط {roleLabels[role]} جاهز</div>
      <input readOnly value={inviteUrl} className="form-field text-xs" onFocus={e=>e.currentTarget.select()}/>
      <button type="button" onClick={copyLink} className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-bold text-white"><Copy className="h-4 w-4"/>نسخ الرابط</button>
    </div>}
    <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
      <div className="mb-3 flex items-center justify-between gap-2"><h4 className="text-sm font-black">روابط الدعوة الصادرة</h4><button type="button" onClick={refreshInvitations} className="text-xs font-bold text-indigo-600">تحديث القائمة</button></div>
      {invitations.length ? <div className="space-y-2">{invitations.map(inv => {
        const expired = new Date(inv.expires_at).getTime() <= Date.now();
        const exhausted = Number(inv.uses_count) >= Number(inv.max_uses);
        const status = inv.revoked_at ? 'ملغاة' : expired ? 'منتهية' : exhausted ? 'مكتملة الاستخدام' : 'نشطة';
        return <div key={inv.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-900">
          <div><div className="text-xs font-bold">{roleLabels[inv.role as InviteRole] || inv.role}</div><div className="mt-1 text-[10px] text-slate-500">الاستخدام {inv.uses_count}/{inv.max_uses} · تنتهي {new Date(inv.expires_at).toLocaleDateString('ar')}</div><div className="mt-1 text-[10px] text-slate-500">{inv.email_restriction || 'غير مرتبطة ببريد محدد'}</div></div>
          <div className="flex items-center gap-2"><span className={`rounded-full px-2 py-1 text-[10px] font-bold ${status==='نشطة'?'bg-emerald-100 text-emerald-700':'bg-slate-200 text-slate-600'}`}>{status}</span>{!inv.revoked_at && !expired && !exhausted && <button type="button" onClick={()=>revokeInvitation(inv.id)} className="rounded-lg border border-rose-200 px-2 py-1 text-[10px] font-bold text-rose-600">إلغاء الرابط</button>}</div>
        </div>;
      })}</div> : <p className="text-xs text-slate-400">لا توجد دعوات صادرة حتى الآن.</p>}
    </div>
    <div className="mt-4 grid gap-2 text-[11px] text-slate-500 sm:grid-cols-3">
      <div className="flex items-center gap-2"><Users className="h-4 w-4"/>تحديد فئة المستخدم</div>
      <div className="flex items-center gap-2"><Clock3 className="h-4 w-4"/>انتهاء تلقائي للرابط</div>
      <div className="flex items-center gap-2"><BookOpen className="h-4 w-4"/>ربط الطالب بفصله</div>
    </div>
  </section>;
}

export function InvitationFlow({ token }: { token: string }) {
  const [name,setName] = useState('');
  const [email,setEmail] = useState('');
  const [password,setPassword] = useState('');
  const [phone,setPhone] = useState('');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [role,setRole] = useState<string>('');
  const [school,setSchool] = useState('');
  const [grade,setGrade] = useState('');
  const [track,setTrack] = useState('');

  useEffect(() => {
    let alive = true;
    supabase.functions.invoke('school-user-admin',{body:{action:'preview_invitation',token}})
      .then(({data,error})=>{if(!alive)return;if(error||data?.error){setError(data?.error||'رابط الدعوة غير صالح أو منتهي.');return;}setRole(data.role);setSchool(data.schoolName);setGrade(data.gradeLevel||'');})
      .catch(()=>setError('تعذر التحقق من رابط الدعوة.'));
    return ()=>{alive=false;};
  },[token]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();setBusy(true);setError('');
    try {
      const {data,error}=await supabase.functions.invoke('school-user-admin',{body:{action:'accept_invitation',token,fullName:name,email,password,phone,academicTrack:track}});
      if(error) throw error;
      if(data?.error) throw new Error(data.error);
      const {error:loginError}=await supabase.auth.signInWithPassword({email,password});
      if(loginError) throw loginError;
      window.location.replace(window.location.origin);
    } catch(err) { setError(err instanceof Error?err.message:'تعذر إكمال إنشاء الحساب.'); }
    finally {setBusy(false);}
  };

  const label: Record<string,string> = {student:'حساب الطالب',teacher:'حساب المعلم',vice_principal:'حساب وكيل المدرسة',secretary:'حساب السكرتارية',academic_supervisor:'حساب المشرف الأكاديمي',registrar:'حساب مسؤول التسجيل',parent:'حساب ولي الأمر'};
  return <div dir="rtl" className="flex min-h-screen items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-sky-50 p-4">
    <div className="w-full max-w-lg rounded-3xl border border-slate-100 bg-white p-7 shadow-2xl">
      <div className="mb-6 text-center"><div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-600 text-white"><GraduationCap className="h-8 w-8"/></div>
        <h1 className="text-2xl font-black text-slate-900">الانضمام إلى المدرسة</h1>
        <p className="mt-2 text-sm text-slate-500">{school||'التحقق من دعوة المدرسة...'}</p>
        {role && <span className="mt-3 inline-flex rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">{label[role]||role}</span>}
      </div>
      {error && <div className="mb-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
      {role && <form onSubmit={submit} className="space-y-3">
        <label className="block text-xs font-bold">الاسم الكامل<input className="form-field mt-1" required minLength={3} value={name} onChange={e=>setName(e.target.value)} placeholder="الاسم كما سيظهر في سجلات المدرسة"/></label>
        <label className="block text-xs font-bold">البريد الإلكتروني<input className="form-field mt-1" required type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@example.com"/></label>
        <label className="block text-xs font-bold">رقم الهاتف (اختياري)<input className="form-field mt-1" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="رقم التواصل"/></label>
        {role==='student' && <div className="rounded-xl bg-indigo-50 p-3 text-xs text-indigo-800">سيتم تسجيلك في الفصل الذي حدده مدير المدرسة: {grade||'الفصل المعتمد في الدعوة'}.</div>}
        {role==='student' && <label className="block text-xs font-bold">المسار الدراسي<input className="form-field mt-1" value={track} onChange={e=>setTrack(e.target.value)} placeholder="اختياري"/></label>}
        <label className="block text-xs font-bold">كلمة المرور<input className="form-field mt-1" required minLength={8} type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="8 أحرف على الأقل"/></label>
        <button disabled={busy} className="w-full rounded-xl bg-indigo-600 py-3 text-sm font-black text-white disabled:opacity-50">{busy?'جارٍ إنشاء الحساب...':'إنشاء الحساب والدخول'}</button>
      </form>}
      {!role && !error && <p className="text-center text-sm text-slate-500">جارٍ التحقق من صلاحية الرابط...</p>}
      <p className="mt-5 text-center text-xs text-slate-400">الدعوة مخصصة للدور المحدد من إدارة المدرسة، ولا يمكن تغييره من هذه الصفحة.</p>
    </div>
  </div>;
}
