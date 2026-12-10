import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from './lib/supabase';
import { PlatformLibrary } from './SchoolTimetableLibrary';
import { Activity, AlertCircle, BookMarked, Building2, ClipboardList, GraduationCap, Library, RefreshCw, Search, ShieldCheck, Users, UserRoundCheck, School, CalendarDays, FileText, LayoutDashboard, LogOut } from 'lucide-react';

type PlatformUser = { id:string; name:string; role:string; email:string; schoolName:string; grade:string; track:string; avatar:string; schoolLogo:string };
type Snapshot = { metrics:Record<string,number>; schools:any[]; users:any[]; recent_activity:any[] };
const roleLabels:Record<string,string>={admin:'مدير مدرسة',vice_principal:'وكيل مدرسة',secretary:'سكرتارية',academic_supervisor:'مشرف أكاديمي',registrar:'مسؤول تسجيل',teacher:'معلم',student:'طالب',parent:'ولي أمر',platform_admin:'مسؤول منصة'};
const number=(v:any)=>new Intl.NumberFormat('ar').format(Number(v||0));
const date=(v:string)=>v?new Date(v).toLocaleString('ar',{dateStyle:'medium',timeStyle:'short'}):'—';

export default function PlatformAdminDashboard({user,onLogout}:{user:PlatformUser;onLogout:()=>void}) {
 const [snapshot,setSnapshot]=useState<Snapshot|null>(null),[loading,setLoading]=useState(true),[notice,setNotice]=useState('');
 const [tab,setTab]=useState<'overview'|'schools'|'users'|'activity'|'library'>('overview'),[query,setQuery]=useState(''),[busyId,setBusyId]=useState(''),[refreshing,setRefreshing]=useState(false);
 const load=useCallback(async(quiet=false)=>{
  if(!quiet)setLoading(true);else setRefreshing(true);setNotice('');
  const [schoolR,profileR,classR,subjectR,quizR,attemptR,gradeR,announcementR,libraryR,scheduleR,activityR,platformR]=await Promise.all([
   supabase.from('schools').select('id,name,city,address,phone,email,is_active,is_listed,created_at').order('created_at',{ascending:false}),
   supabase.from('profiles').select('id,full_name,role,school_id,phone,is_active,is_suspended,created_at',{count:'exact'}).order('created_at',{ascending:false}).range(0,999),
   supabase.from('classes').select('id,school_id'),
   supabase.from('subjects').select('id',{count:'exact',head:true}),
   supabase.from('quizzes').select('id',{count:'exact',head:true}),
   supabase.from('quiz_attempts').select('id',{count:'exact',head:true}),
   supabase.from('grade_records').select('id',{count:'exact',head:true}),
   supabase.from('announcements').select('id',{count:'exact',head:true}),
   supabase.from('learning_library_items').select('id',{count:'exact',head:true}),
   supabase.from('class_schedules').select('id',{count:'exact',head:true}),
   supabase.from('audit_logs').select('id,school_id,actor_id,action,entity_table,entity_id,metadata,created_at').order('created_at',{ascending:false}).limit(20),
   supabase.from('platform_admins').select('user_id')
  ]);
  const failed=[schoolR,profileR,classR,subjectR,quizR,attemptR,gradeR,announcementR,libraryR,scheduleR,activityR,platformR].find(x=>x.error);
  if(failed){setNotice(failed.error?.message||'تعذر تحميل بعض بيانات المنصة.');setLoading(false);setRefreshing(false);return}
  const schoolRows=schoolR.data||[], classes=classR.data||[];
  const profiles=[...(profileR.data||[])];
  for(let from=1000;from<(profileR.count||0);from+=1000){
   const page=await supabase.from('profiles').select('id,full_name,role,school_id,phone,is_active,is_suspended,created_at').order('created_at',{ascending:false}).range(from,from+999);
   if(page.error){setNotice(page.error.message);setLoading(false);setRefreshing(false);return}
   profiles.push(...(page.data||[]));
  }
  const platformIds=new Set((platformR.data||[]).map(x=>x.user_id));
  const users=profiles.slice(0,200).map(p=>({...p,role:platformIds.has(p.id)?'platform_admin':p.role,school_name:schoolRows.find(s=>s.id===p.school_id)?.name||null}));
  const schools=schoolRows.map(s=>{const members=profiles.filter(p=>p.school_id===s.id);return {...s,users_count:members.length,students_count:members.filter(p=>p.role==='student'&&!platformIds.has(p.id)).length,teachers_count:members.filter(p=>p.role==='teacher').length,classes_count:classes.filter(c=>c.school_id===s.id).length}});
  const active=profiles.filter(p=>p.is_active&&!p.is_suspended).length;
  setSnapshot({metrics:{
   schools:schoolRows.length,active_schools:schoolRows.filter(s=>s.is_active).length,inactive_schools:schoolRows.filter(s=>!s.is_active).length,
   users:profileR.count||profiles.length,active_users:active,suspended_users:profiles.length-active,
   students:profiles.filter(p=>p.role==='student'&&!platformIds.has(p.id)).length,teachers:profiles.filter(p=>p.role==='teacher').length,
   school_admins:profiles.filter(p=>p.role==='admin').length,classes:classes.length,subjects:subjectR.count||0,quizzes:quizR.count||0,
   quiz_attempts:attemptR.count||0,grade_records:gradeR.count||0,announcements:announcementR.count||0,
   library_items:libraryR.count||0,timetable_entries:scheduleR.count||0
  },schools,users,recent_activity:(activityR.data||[]).map(a=>({...a,actor_name:profiles.find(p=>p.id===a.actor_id)?.full_name||null,school_name:schoolRows.find(s=>s.id===a.school_id)?.name||null}))});
  setLoading(false);setRefreshing(false);
 },[]);
 useEffect(()=>{void load()},[load]);
 const changeSchoolStatus=async(s:any)=>{const next=!s.is_active;if(!window.confirm(`هل تريد ${next?'تفعيل':'إيقاف'} مدرسة «${s.name}»؟`))return;setBusyId(s.id);const {error}=await supabase.from('schools').update({is_active:next,updated_at:new Date().toISOString()}).eq('id',s.id);if(error)setNotice(error.message);else{const audit=await supabase.from('audit_logs').insert({school_id:s.id,actor_id:user.id,action:next?'platform_school_activated':'platform_school_deactivated',entity_table:'schools',entity_id:s.id,metadata:{school_name:s.name,is_active:next}});if(audit.error)setNotice('تم تحديث المدرسة لكن تعذر تسجيل العملية: '+audit.error.message);else setNotice(`تم ${next?'تفعيل':'إيقاف'} المدرسة بنجاح.`);await load(true)}setBusyId('')};
 const changeUserStatus=async(p:any)=>{const next=!(p.is_active&&!p.is_suspended);const reason=next?(window.prompt('سبب إيقاف الحساب (اختياري):')||'قرار إداري من المنصة'):null;setBusyId(p.id);const {error}=await supabase.from('profiles').update({is_active:!next,is_suspended:next,suspension_reason:reason,updated_at:new Date().toISOString()}).eq('id',p.id);if(error)setNotice(error.message);else{const audit=await supabase.from('audit_logs').insert({school_id:p.school_id,actor_id:user.id,action:'platform_user_status_changed',entity_table:'profiles',entity_id:p.id,metadata:{full_name:p.full_name,is_active:!next,is_suspended:next,reason}});if(audit.error)setNotice('تم تحديث الحساب لكن تعذر تسجيل العملية: '+audit.error.message);else setNotice(next?'تم إيقاف الحساب.':'تمت إعادة تفعيل الحساب.');await load(true)}setBusyId('')};
 const metrics=snapshot?.metrics||{},schools=snapshot?.schools||[],users=snapshot?.users||[],activities=snapshot?.recent_activity||[];
 const filteredSchools=useMemo(()=>schools.filter(x=>!query||[x.name,x.city,x.address].filter(Boolean).join(' ').toLowerCase().includes(query.toLowerCase())),[schools,query]);
 const filteredUsers=useMemo(()=>users.filter(x=>!query||[x.full_name,x.school_name,roleLabels[x.role]||x.role,x.phone].filter(Boolean).join(' ').toLowerCase().includes(query.toLowerCase())),[users,query]);
 const cards=[
  {label:'إجمالي المدارس',value:metrics.schools,sub:`${number(metrics.active_schools)} مدرسة مفعلة`,icon:Building2},
  {label:'إجمالي المستخدمين',value:metrics.users,sub:`${number(metrics.active_users)} حساب نشط`,icon:Users},
  {label:'الطلاب',value:metrics.students,sub:'في جميع المدارس',icon:GraduationCap},
  {label:'المعلمون',value:metrics.teachers,sub:'في جميع المدارس',icon:UserRoundCheck},
  {label:'مديرو المدارس',value:metrics.school_admins,sub:'حسابات الإدارة المدرسية',icon:ShieldCheck},
  {label:'الفصول',value:metrics.classes,sub:'على مستوى المنصة',icon:School},
  {label:'المقررات',value:metrics.subjects,sub:'المقررات المعتمدة',icon:BookMarked},
  {label:'الاختبارات',value:metrics.quizzes,sub:`${number(metrics.quiz_attempts)} محاولة اختبار`,icon:ClipboardList},
  {label:'سجلات الدرجات',value:metrics.grade_records,sub:'جميع المدارس',icon:FileText},
  {label:'جداول الحصص',value:metrics.timetable_entries,sub:'إدخالات الجداول المدرسية',icon:CalendarDays},
  {label:'موارد المكتبة',value:metrics.library_items,sub:'المكتبة المركزية',icon:Library},
  {label:'الإعلانات',value:metrics.announcements,sub:'إعلانات المدارس',icon:Activity}
 ];
 const nav=[{id:'overview',label:'نظرة عامة',icon:LayoutDashboard},{id:'schools',label:'إدارة المدارس',icon:Building2},{id:'users',label:'إدارة المستخدمين',icon:Users},{id:'activity',label:'سجل عمليات المنصة',icon:Activity},{id:'library',label:'المكتبة المركزية',icon:Library}] as const;
 return <div dir="rtl" className="min-h-screen bg-slate-50 text-slate-800"><div className="mx-auto max-w-7xl space-y-6 p-4 md:p-7">
  <header className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-gradient-to-l from-slate-950 via-indigo-950 to-blue-900 p-5 text-white shadow-lg md:p-7">
   <div className="flex items-center gap-3"><div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15"><ShieldCheck className="h-7 w-7"/></div><div><p className="text-xs font-bold text-blue-200">الإدارة المركزية</p><h1 className="text-xl font-black md:text-2xl">إدارة منصة التعليم</h1><p className="mt-1 text-xs text-slate-300">تحكم شامل في المدارس والمستخدمين والخدمات والموارد</p></div></div>
   <div className="flex items-center gap-3"><div className="text-left"><p className="text-sm font-bold">{user.name}</p><p className="text-[11px] text-blue-200">مسؤول النظام المركزي</p></div><button onClick={()=>void load(true)} disabled={refreshing} className="rounded-xl border border-white/20 bg-white/10 p-3 hover:bg-white/20 disabled:opacity-50" title="تحديث البيانات"><RefreshCw className={`h-4 w-4 ${refreshing?'animate-spin':''}`}/></button><button onClick={onLogout} className="rounded-xl border border-white/20 bg-white/10 p-3 hover:bg-rose-500/30" title="تسجيل الخروج"><LogOut className="h-4 w-4"/></button></div>
  </header>
  <nav className="flex gap-2 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">{nav.map(item=>{const Icon=item.icon;return <button key={item.id} onClick={()=>{setTab(item.id);setQuery('')}} className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-3 text-xs font-bold transition ${tab===item.id?'bg-indigo-600 text-white shadow':'text-slate-600 hover:bg-slate-100'}`}><Icon className="h-4 w-4"/>{item.label}</button>})}</nav>
  {notice&&<div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{notice}</div>}
  {loading?<div className="rounded-2xl border bg-white p-12 text-center text-sm text-slate-500"><RefreshCw className="mx-auto mb-3 h-6 w-6 animate-spin"/>جارٍ تحميل إحصائيات المنصة...</div>:<>
   {tab==='overview'&&<section className="space-y-5"><div><h2 className="text-lg font-black">المؤشرات العامة للمنصة</h2><p className="mt-1 text-xs text-slate-500">أرقام مباشرة من قاعدة البيانات وليست بيانات تجريبية.</p></div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{cards.map(c=>{const Icon=c.icon;return <article key={c.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="flex items-center justify-between"><span className="text-xs font-bold text-slate-500">{c.label}</span><span className="rounded-xl bg-indigo-50 p-2 text-indigo-700"><Icon className="h-5 w-5"/></span></div><p className="mt-3 text-2xl font-black tabular-nums">{number(c.value)}</p><p className="mt-1 text-[11px] text-slate-400">{c.sub}</p></article>})}</div>
    <div className="grid gap-4 lg:grid-cols-2"><article className="rounded-2xl border bg-white p-5"><div className="mb-4 flex items-center justify-between"><h3 className="font-black">حالة المدارس</h3><button onClick={()=>setTab('schools')} className="text-xs font-bold text-indigo-600">إدارة المدارس</button></div><div className="grid grid-cols-2 gap-3"><div className="rounded-xl bg-emerald-50 p-4"><p className="text-xs text-emerald-700">مدارس مفعلة</p><p className="mt-1 text-2xl font-black text-emerald-800">{number(metrics.active_schools)}</p></div><div className="rounded-xl bg-rose-50 p-4"><p className="text-xs text-rose-700">مدارس متوقفة</p><p className="mt-1 text-2xl font-black text-rose-800">{number(metrics.inactive_schools)}</p></div></div><p className="mt-3 text-xs text-slate-500">إجمالي المدارس: {number(metrics.schools)}</p></article>
     <article className="rounded-2xl border bg-white p-5"><div className="mb-4 flex items-center justify-between"><h3 className="font-black">حالة الحسابات</h3><button onClick={()=>setTab('users')} className="text-xs font-bold text-indigo-600">إدارة المستخدمين</button></div><div className="grid grid-cols-2 gap-3"><div className="rounded-xl bg-blue-50 p-4"><p className="text-xs text-blue-700">حسابات نشطة</p><p className="mt-1 text-2xl font-black text-blue-800">{number(metrics.active_users)}</p></div><div className="rounded-xl bg-amber-50 p-4"><p className="text-xs text-amber-700">حسابات موقوفة</p><p className="mt-1 text-2xl font-black text-amber-800">{number(metrics.suspended_users)}</p></div></div><p className="mt-3 text-xs text-slate-500">إجمالي الحسابات: {number(metrics.users)}</p></article></div>
    <article className="rounded-2xl border bg-white p-5"><div className="mb-4 flex items-center justify-between"><h3 className="font-black">أحدث المدارس</h3><button onClick={()=>setTab('schools')} className="text-xs font-bold text-indigo-600">عرض الكل</button></div>{schools.slice(0,5).length?<div className="divide-y">{schools.slice(0,5).map(s=><div key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="text-sm font-bold">{s.name}</p><p className="mt-1 text-xs text-slate-400">{s.city||s.address||'لم يحدد الموقع'} · {number(s.users_count)} مستخدم</p></div><span className={`rounded-full px-3 py-1 text-[11px] font-bold ${s.is_active?'bg-emerald-50 text-emerald-700':'bg-rose-50 text-rose-700'}`}>{s.is_active?'مفعلة':'متوقفة'}</span></div>)}</div>:<p className="py-8 text-center text-sm text-slate-400">لا توجد مدارس مسجلة بعد.</p>}</article>
   </section>}
   {tab==='schools'&&<section className="space-y-4"><div><h2 className="text-lg font-black">إدارة جميع المدارس</h2><p className="mt-1 text-xs text-slate-500">عرض موحد للمدارس وإحصائياتها والتحكم في حالة تفعيلها.</p></div><div className="relative"><Search className="absolute right-3 top-3 h-4 w-4 text-slate-400"/><input value={query} onChange={e=>setQuery(e.target.value)} className="w-full rounded-xl border bg-white py-3 pr-10 pl-3 text-sm outline-none focus:border-indigo-500" placeholder="ابحث باسم المدرسة أو المدينة..."/></div>
    <div className="overflow-x-auto rounded-2xl border bg-white"><table className="w-full min-w-[760px] text-right text-sm"><thead className="bg-slate-100 text-xs"><tr>{['المدرسة','الموقع','المستخدمون','الطلاب','المعلمون','الفصول','الحالة','الإجراء'].map(x=><th key={x} className="p-3">{x}</th>)}</tr></thead><tbody>{filteredSchools.map(s=><tr key={s.id} className="border-t"><td className="p-3 font-bold">{s.name}</td><td className="p-3 text-slate-500">{s.city||s.address||'—'}</td><td className="p-3">{number(s.users_count)}</td><td className="p-3">{number(s.students_count)}</td><td className="p-3">{number(s.teachers_count)}</td><td className="p-3">{number(s.classes_count)}</td><td className="p-3"><span className={`rounded-full px-2 py-1 text-[10px] font-bold ${s.is_active?'bg-emerald-100 text-emerald-700':'bg-rose-100 text-rose-700'}`}>{s.is_active?'مفعلة':'متوقفة'}</span></td><td className="p-3"><button disabled={busyId===s.id} onClick={()=>void changeSchoolStatus(s)} className={`rounded-lg px-3 py-2 text-xs font-bold disabled:opacity-50 ${s.is_active?'bg-rose-50 text-rose-700':'bg-emerald-50 text-emerald-700'}`}>{busyId===s.id?'جارٍ...':s.is_active?'إيقاف':'تفعيل'}</button></td></tr>)}</tbody></table>{!filteredSchools.length&&<p className="p-8 text-center text-sm text-slate-400">لا توجد مدارس مطابقة للبحث.</p>}</div>
   </section>}
   {tab==='users'&&<section className="space-y-4"><div><h2 className="text-lg font-black">إدارة مستخدمي المنصة</h2><p className="mt-1 text-xs text-slate-500">أحدث 200 حساب. لا يمكن تعليق حساب مسؤول منصة من هذه الشاشة.</p></div><div className="relative"><Search className="absolute right-3 top-3 h-4 w-4 text-slate-400"/><input value={query} onChange={e=>setQuery(e.target.value)} className="w-full rounded-xl border bg-white py-3 pr-10 pl-3 text-sm outline-none focus:border-indigo-500" placeholder="ابحث بالاسم أو المدرسة أو الدور أو الهاتف..."/></div>
    <div className="overflow-x-auto rounded-2xl border bg-white"><table className="w-full min-w-[720px] text-right text-sm"><thead className="bg-slate-100 text-xs"><tr>{['الاسم','الدور','المدرسة','الهاتف','تاريخ التسجيل','الحالة','الإجراء'].map(x=><th key={x} className="p-3">{x}</th>)}</tr></thead><tbody>{filteredUsers.map(p=><tr key={p.id} className="border-t"><td className="p-3 font-bold">{p.full_name}</td><td className="p-3">{roleLabels[p.role]||p.role}</td><td className="p-3">{p.school_name||'مسؤول منصة / غير مرتبط'}</td><td className="p-3" dir="ltr">{p.phone||'—'}</td><td className="p-3 text-xs text-slate-500">{date(p.created_at)}</td><td className="p-3"><span className={`rounded-full px-2 py-1 text-[10px] font-bold ${p.is_active&&!p.is_suspended?'bg-emerald-100 text-emerald-700':'bg-rose-100 text-rose-700'}`}>{p.is_active&&!p.is_suspended?'نشط':'موقوف'}</span></td><td className="p-3"><button disabled={busyId===p.id||p.id===user.id} onClick={()=>void changeUserStatus(p)} className="rounded-lg border px-3 py-2 text-xs font-bold disabled:opacity-40">{busyId===p.id?'جارٍ...':p.is_active&&!p.is_suspended?'إيقاف الحساب':'إعادة التفعيل'}</button></td></tr>)}</tbody></table>{!filteredUsers.length&&<p className="p-8 text-center text-sm text-slate-400">لا توجد حسابات مطابقة للبحث.</p>}</div>
   </section>}
   {tab==='activity'&&<section className="space-y-4"><div><h2 className="text-lg font-black">سجل عمليات المنصة</h2><p className="mt-1 text-xs text-slate-500">آخر 20 عملية مسجلة في سجل التدقيق.</p></div><div className="rounded-2xl border bg-white p-4">{activities.length?<div className="divide-y">{activities.map(a=><div key={a.id} className="flex gap-3 py-3"><span className="mt-1 rounded-xl bg-indigo-50 p-2 text-indigo-700"><Activity className="h-4 w-4"/></span><div className="min-w-0 flex-1"><p className="text-sm font-bold">{a.action}</p><p className="mt-1 text-xs text-slate-500">{a.actor_name||'مستخدم'} · {a.school_name||'عملية على مستوى المنصة'} · {a.entity_table}</p><p className="mt-1 text-[11px] text-slate-400">{date(a.created_at)}</p></div></div>)}</div>:<p className="py-10 text-center text-sm text-slate-400">لا توجد عمليات مسجلة حتى الآن.</p>}</div></section>}
   {tab==='library'&&<PlatformLibrary user={{id:user.id,role:'platform_admin',name:user.name}}/>}
  </>}
  <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4 text-[11px] text-slate-400"><span>منصة التعليم · الإدارة المركزية</span><span>تُعرض البيانات حسب الصلاحيات المركزية المعتمدة.</span></footer>
 </div></div>;
}
