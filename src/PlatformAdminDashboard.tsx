import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from './lib/supabase';
import { PlatformLibrary } from './SchoolTimetableLibrary';
import {
  Activity, BookMarked, Building2, CalendarDays, Check, ClipboardList, FileText,
  GraduationCap, Library, LayoutDashboard, LogOut, Mail, Plus, RefreshCw, Search,
  ShieldCheck, UserRoundCheck, Users, School, X
} from 'lucide-react';

type PlatformUser = { id:string; name:string; role:string; email:string; schoolName:string; grade:string; track:string; avatar:string; schoolLogo:string };
type PermissionKey = 'view_analytics'|'manage_schools'|'manage_users'|'manage_platform_admins'|'manage_library'|'manage_system_settings';
type PermissionMap = Record<PermissionKey,boolean>;
type AdminRecord = { user_id:string; full_name:string; email:string; permissions:PermissionMap; is_active:boolean; note:string|null; created_at:string };
type Snapshot = { metrics:Record<string,number>; schools:any[]; users:any[]; admins:AdminRecord[]; recent_activity:any[]; my_permissions:PermissionMap };
const permissionLabels:Record<PermissionKey,string> = {
 view_analytics:'عرض الإحصائيات والتقارير', manage_schools:'إنشاء المدارس وإدارتها',
 manage_users:'إدارة حسابات المستخدمين', manage_platform_admins:'إدارة مسؤولي المنصة وصلاحياتهم',
 manage_library:'إدارة المكتبة المركزية', manage_system_settings:'إدارة إعدادات النظام'
};
const permissionKeys = Object.keys(permissionLabels) as PermissionKey[];
const roleLabels:Record<string,string>={admin:'مدير مدرسة',vice_principal:'وكيل مدرسة',secretary:'سكرتارية',academic_supervisor:'مشرف أكاديمي',registrar:'مسؤول تسجيل',teacher:'معلم',student:'طالب',parent:'ولي أمر',platform_admin:'مسؤول منصة'};
const number=(v:any)=>new Intl.NumberFormat('ar').format(Number(v||0));
const date=(v:string)=>v?new Date(v).toLocaleString('ar',{dateStyle:'medium',timeStyle:'short'}):'—';
const blankPermissions=():PermissionMap=>({view_analytics:true,manage_schools:false,manage_users:false,manage_platform_admins:false,manage_library:false,manage_system_settings:false});
const invoke=async(action:string,payload:Record<string,unknown>={})=>{
 const {data,error}=await supabase.functions.invoke('central-platform-admin',{body:{action,...payload}});
 if(error) throw new Error(error.message||'تعذر الاتصال بخدمة إدارة المنصة.');
 if(data?.error) throw new Error(data.error);
 return data;
};

function AdminAccessCard({record,currentId,onSave,busy}:{record:AdminRecord;currentId:string;onSave:(data:any)=>void;busy:boolean}) {
 const [active,setActive]=useState(record.is_active);
 const [permissions,setPermissions]=useState<PermissionMap>(record.permissions||blankPermissions());
 const [note,setNote]=useState(record.note||'');
 useEffect(()=>{setActive(record.is_active);setPermissions(record.permissions||blankPermissions());setNote(record.note||'')},[record]);
 const changed=active!==record.is_active||note!==(record.note||'')||permissionKeys.some(k=>permissions[k]!==record.permissions?.[k]);
 return <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
  <div className="flex flex-wrap items-start justify-between gap-3">
   <div><p className="font-black">{record.full_name}</p><p className="mt-1 flex items-center gap-1 text-xs text-slate-500"><Mail className="h-3 w-3"/>{record.email||'البريد غير متاح'}</p><p className="mt-1 text-[11px] text-slate-400">تاريخ الإضافة: {date(record.created_at)}</p></div>
   <span className={`rounded-full px-3 py-1 text-[11px] font-bold ${active?'bg-emerald-50 text-emerald-700':'bg-rose-50 text-rose-700'}`}>{active?'نشط':'موقوف'}</span>
  </div>
  <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{permissionKeys.map(key=><label key={key} className="flex cursor-pointer items-center gap-2 rounded-xl bg-slate-50 p-3 text-xs font-semibold"><input type="checkbox" checked={!!permissions[key]} onChange={e=>setPermissions(old=>({...old,[key]:e.target.checked}))} disabled={record.user_id===currentId} className="h-4 w-4 accent-indigo-600"/>{permissionLabels[key]}</label>)}</div>
  <div className="mt-3 flex flex-wrap items-center gap-3">
   <label className="flex items-center gap-2 text-xs font-bold"><input type="checkbox" checked={active} onChange={e=>setActive(e.target.checked)} disabled={record.user_id===currentId} className="h-4 w-4 accent-indigo-600"/>حساب نشط</label>
   <input value={note} onChange={e=>setNote(e.target.value)} placeholder="ملاحظة إدارية (اختياري)" disabled={record.user_id===currentId} className="min-w-0 flex-1 rounded-xl border px-3 py-2 text-xs outline-none focus:border-indigo-500"/>
   <button onClick={()=>onSave({userId:record.user_id,active,permissions,note})} disabled={!changed||busy||record.user_id===currentId} className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-40">{busy?'جارٍ الحفظ...':'حفظ الصلاحيات'}</button>
  </div>
  {record.user_id===currentId&&<p className="mt-2 text-[11px] text-slate-400">لا يمكن تعديل صلاحيات حسابك من هذه الشاشة.</p>}
 </article>;
}

export default function PlatformAdminDashboard({user,onLogout}:{user:PlatformUser;onLogout:()=>void}) {
 const [snapshot,setSnapshot]=useState<Snapshot|null>(null),[loading,setLoading]=useState(true),[notice,setNotice]=useState('');
 const [tab,setTab]=useState<'overview'|'schools'|'users'|'admins'|'activity'|'library'>('overview');
 const [query,setQuery]=useState(''),[busyId,setBusyId]=useState(''),[refreshing,setRefreshing]=useState(false);
 const [showSchoolForm,setShowSchoolForm]=useState(false),[showAdminForm,setShowAdminForm]=useState(false);
 const [schoolForm,setSchoolForm]=useState({name:'',city:'',address:'',phone:'',schoolEmail:'',directorName:'',directorEmail:''});
 const [adminForm,setAdminForm]=useState({fullName:'',email:'',note:''});
 const [newPermissions,setNewPermissions]=useState<PermissionMap>(blankPermissions());
 const [saving,setSaving]=useState(false);
 const permissions=snapshot?.my_permissions||blankPermissions();
 const can=(key:PermissionKey)=>permissions[key]===true;

 const load=useCallback(async(quiet=false)=>{
  if(!quiet)setLoading(true);else setRefreshing(true);setNotice('');
  try { const data=await invoke('snapshot'); setSnapshot(data as Snapshot); }
  catch(error){setNotice(error instanceof Error?error.message:'تعذر تحميل لوحة المنصة.');}
  finally{setLoading(false);setRefreshing(false);}
 },[]);
 useEffect(()=>{void load()},[load]);

 const schools=snapshot?.schools||[],users=snapshot?.users||[],admins=snapshot?.admins||[],activities=snapshot?.recent_activity||[],metrics=snapshot?.metrics||{};
 const filteredSchools=useMemo(()=>schools.filter(x=>!query||[x.name,x.city,x.address].filter(Boolean).join(' ').toLowerCase().includes(query.toLowerCase())),[schools,query]);
 const filteredUsers=useMemo(()=>users.filter(x=>!query||[x.full_name,x.school_name,roleLabels[x.role]||x.role,x.phone].filter(Boolean).join(' ').toLowerCase().includes(query.toLowerCase())),[users,query]);

 const run=async(id:string,action:()=>Promise<any>,success:string)=>{
  setBusyId(id);setNotice('');
  try{await action();await load(true);setNotice(success)}
  catch(error){setNotice(error instanceof Error?error.message:'تعذر تنفيذ العملية.')}
  finally{setBusyId('')}
 };
 const changeSchoolStatus=(school:any)=>{const active=!school.is_active;if(!window.confirm(`هل تريد ${active?'تفعيل':'إيقاف'} مدرسة «${school.name}»؟`))return;void run(school.id,()=>invoke('set_school_status',{schoolId:school.id,active}),active?'تم تفعيل المدرسة.':'تم إيقاف المدرسة.');};
 const changeUserStatus=(person:any)=>{const suspended=person.is_active&&!person.is_suspended;const reason=suspended?(window.prompt('سبب إيقاف الحساب (اختياري):')||'قرار إداري من المنصة'):'';if(!window.confirm(`هل تريد ${suspended?'إيقاف':'إعادة تفعيل'} حساب «${person.full_name}»؟`))return;void run(person.id,()=>invoke('set_user_status',{userId:person.id,suspended,reason}),suspended?'تم إيقاف الحساب.':'تمت إعادة تفعيل الحساب.');};
 const saveAdmin=(payload:any)=>void run(payload.userId,()=>invoke('update_platform_admin',payload),'تم تحديث صلاحيات مسؤول المنصة.');
 const createSchool=async(e:React.FormEvent)=>{e.preventDefault();setSaving(true);setNotice('');try{await invoke('create_school',schoolForm);setSchoolForm({name:'',city:'',address:'',phone:'',schoolEmail:'',directorName:'',directorEmail:''});setShowSchoolForm(false);await load(true);setNotice('تم إنشاء المدرسة وإرسال دعوة مديرها إلى البريد المحدد.')}catch(error){setNotice(error instanceof Error?error.message:'تعذر إنشاء المدرسة.')}finally{setSaving(false)}};
 const createAdmin=async(e:React.FormEvent)=>{e.preventDefault();setSaving(true);setNotice('');try{await invoke('create_platform_admin',{...adminForm,permissions:newPermissions});setAdminForm({fullName:'',email:'',note:''});setNewPermissions(blankPermissions());setShowAdminForm(false);await load(true);setNotice('تمت إضافة مسؤول المنصة وإرسال دعوة الدخول إلى بريده.')}catch(error){setNotice(error instanceof Error?error.message:'تعذر إضافة مسؤول المنصة.')}finally{setSaving(false)}};

 const allNav=[
  {id:'overview',label:'نظرة عامة',icon:LayoutDashboard,allowed:can('view_analytics')},
  {id:'schools',label:'إدارة المدارس',icon:Building2,allowed:can('manage_schools')},
  {id:'users',label:'إدارة المستخدمين',icon:Users,allowed:can('manage_users')},
  {id:'admins',label:'مسؤولو المنصة',icon:ShieldCheck,allowed:can('manage_platform_admins')},
  {id:'activity',label:'سجل العمليات',icon:Activity,allowed:can('view_analytics')},
  {id:'library',label:'المكتبة المركزية',icon:Library,allowed:can('manage_library')},
 ];
 const nav=allNav.filter(x=>x.allowed);
 useEffect(()=>{if(snapshot&&nav.length&&!nav.some(x=>x.id===tab))setTab(nav[0].id as any)},[snapshot?.my_permissions]);

 const cards=[
  {label:'إجمالي المدارس',value:metrics.schools,sub:`${number(metrics.active_schools)} مدرسة مفعلة`,icon:Building2},
  {label:'إجمالي المستخدمين',value:metrics.users,sub:`${number(metrics.active_users)} حساب نشط`,icon:Users},
  {label:'الطلاب',value:metrics.students,sub:'في جميع المدارس',icon:GraduationCap},
  {label:'المعلمون',value:metrics.teachers,sub:'في جميع المدارس',icon:UserRoundCheck},
  {label:'مديرو المدارس',value:metrics.school_admins,sub:'حسابات الإدارة المدرسية',icon:ShieldCheck},
  {label:'مسؤولو المنصة',value:metrics.platform_admins,sub:'الإدارة المركزية',icon:Users},
  {label:'الفصول',value:metrics.classes,sub:'على مستوى المنصة',icon:School},
  {label:'المقررات',value:metrics.subjects,sub:'المقررات المسجلة',icon:BookMarked},
  {label:'الاختبارات',value:metrics.quizzes,sub:`${number(metrics.quiz_attempts)} محاولة اختبار`,icon:ClipboardList},
  {label:'سجلات الدرجات',value:metrics.grade_records,sub:'جميع المدارس',icon:FileText},
  {label:'الجداول',value:metrics.timetable_entries,sub:'إدخالات الجداول',icon:CalendarDays},
  {label:'موارد المكتبة',value:metrics.library_items,sub:'المكتبة المركزية',icon:Library},
 ];
 return <div dir="rtl" className="min-h-screen bg-slate-50 text-slate-800"><div className="mx-auto max-w-7xl space-y-6 p-4 md:p-7">
  <header className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-gradient-to-l from-slate-950 via-indigo-950 to-blue-900 p-5 text-white shadow-lg md:p-7">
   <div className="flex items-center gap-3"><div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15"><ShieldCheck className="h-7 w-7"/></div><div><p className="text-xs font-bold text-blue-200">الإدارة المركزية</p><h1 className="text-xl font-black md:text-2xl">إدارة منصة التعليم</h1><p className="mt-1 text-xs text-slate-300">إدارة المدارس والمستخدمين ومسؤولي النظام والخدمات المركزية</p></div></div>
   <div className="flex items-center gap-3"><div className="text-left"><p className="text-sm font-bold">{user.name}</p><p className="text-[11px] text-blue-200">مسؤول النظام المركزي</p></div><button onClick={()=>void load(true)} disabled={refreshing} className="rounded-xl border border-white/20 bg-white/10 p-3 hover:bg-white/20 disabled:opacity-50" title="تحديث البيانات"><RefreshCw className={`h-4 w-4 ${refreshing?'animate-spin':''}`}/></button><button onClick={onLogout} className="rounded-xl border border-white/20 bg-white/10 p-3 hover:bg-rose-500/30" title="تسجيل الخروج"><LogOut className="h-4 w-4"/></button></div>
  </header>
  <nav className="flex gap-2 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">{nav.map(item=>{const Icon=item.icon;return <button key={item.id} onClick={()=>{setTab(item.id as any);setQuery('')}} className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-3 text-xs font-bold transition ${tab===item.id?'bg-indigo-600 text-white shadow':'text-slate-600 hover:bg-slate-100'}`}><Icon className="h-4 w-4"/>{item.label}</button>})}</nav>
  {notice&&<div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-700"><Activity className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600"/><span>{notice}</span><button onClick={()=>setNotice('')} className="mr-auto text-slate-400"><X className="h-4 w-4"/></button></div>}
  {loading?<div className="rounded-2xl border bg-white p-12 text-center text-sm text-slate-500"><RefreshCw className="mx-auto mb-3 h-6 w-6 animate-spin"/>جارٍ تحميل إحصائيات المنصة...</div>:<>
   {tab==='overview'&&can('view_analytics')&&<section className="space-y-5"><div><h2 className="text-lg font-black">المؤشرات العامة للمنصة</h2><p className="mt-1 text-xs text-slate-500">بيانات مباشرة من قاعدة البيانات المركزية.</p></div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{cards.map(c=>{const Icon=c.icon;return <article key={c.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="flex items-center justify-between"><span className="text-xs font-bold text-slate-500">{c.label}</span><span className="rounded-xl bg-indigo-50 p-2 text-indigo-700"><Icon className="h-5 w-5"/></span></div><p className="mt-3 text-2xl font-black tabular-nums">{number(c.value)}</p><p className="mt-1 text-[11px] text-slate-400">{c.sub}</p></article>})}</div>
    <div className="grid gap-4 lg:grid-cols-2"><article className="rounded-2xl border bg-white p-5"><div className="mb-4 flex items-center justify-between"><h3 className="font-black">حالة المدارس</h3>{can('manage_schools')&&<button onClick={()=>setTab('schools')} className="text-xs font-bold text-indigo-600">إدارة المدارس</button>}</div><div className="grid grid-cols-2 gap-3"><div className="rounded-xl bg-emerald-50 p-4"><p className="text-xs text-emerald-700">مدارس مفعلة</p><p className="mt-1 text-2xl font-black text-emerald-800">{number(metrics.active_schools)}</p></div><div className="rounded-xl bg-rose-50 p-4"><p className="text-xs text-rose-700">مدارس متوقفة</p><p className="mt-1 text-2xl font-black text-rose-800">{number(metrics.inactive_schools)}</p></div></div></article>
     <article className="rounded-2xl border bg-white p-5"><h3 className="mb-4 font-black">حالة الحسابات</h3><div className="grid grid-cols-2 gap-3"><div className="rounded-xl bg-blue-50 p-4"><p className="text-xs text-blue-700">حسابات نشطة</p><p className="mt-1 text-2xl font-black text-blue-800">{number(metrics.active_users)}</p></div><div className="rounded-xl bg-amber-50 p-4"><p className="text-xs text-amber-700">حسابات موقوفة</p><p className="mt-1 text-2xl font-black text-amber-800">{number(metrics.suspended_users)}</p></div></div></article></div>
    <article className="rounded-2xl border bg-white p-5"><div className="mb-4 flex items-center justify-between"><h3 className="font-black">أحدث المدارس</h3>{can('manage_schools')&&<button onClick={()=>setTab('schools')} className="text-xs font-bold text-indigo-600">عرض الكل</button>}</div>{schools.slice(0,5).length?<div className="divide-y">{schools.slice(0,5).map(s=><div key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="text-sm font-bold">{s.name}</p><p className="mt-1 text-xs text-slate-400">{s.city||s.address||'لم يحدد الموقع'} · {number(s.users_count)} مستخدم</p></div><span className={`rounded-full px-3 py-1 text-[11px] font-bold ${s.is_active?'bg-emerald-50 text-emerald-700':'bg-rose-50 text-rose-700'}`}>{s.is_active?'مفعلة':'متوقفة'}</span></div>)}</div>:<p className="py-8 text-center text-sm text-slate-400">لا توجد مدارس مسجلة بعد. يمكنك إنشاء أول مدرسة من قسم إدارة المدارس.</p>}</article>
   </section>}
   {tab==='schools'&&can('manage_schools')&&<section className="space-y-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-black">إدارة جميع المدارس</h2><p className="mt-1 text-xs text-slate-500">إنشاء المدرسة وربط مديرها وإدارة حالة المدارس من مكان واحد.</p></div><button onClick={()=>setShowSchoolForm(v=>!v)} className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-xs font-bold text-white"><Plus className="h-4 w-4"/>إنشاء مدرسة جديدة</button></div>
    {showSchoolForm&&<form onSubmit={createSchool} className="space-y-4 rounded-2xl border border-indigo-100 bg-white p-5 shadow-sm"><div><h3 className="font-black">بيانات المدرسة ومديرها</h3><p className="mt-1 text-xs text-slate-500">سيتم إنشاء المدرسة وإرسال دعوة تفعيل حساب المدير إلى بريده الإلكتروني.</p></div><div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-bold">اسم المدرسة<input required minLength={3} value={schoolForm.name} onChange={e=>setSchoolForm(v=>({...v,name:e.target.value}))} className="mt-1 w-full rounded-xl border px-3 py-3 font-normal outline-none focus:border-indigo-500" placeholder="اسم المدرسة"/></label><label className="text-xs font-bold">المدينة<input value={schoolForm.city} onChange={e=>setSchoolForm(v=>({...v,city:e.target.value}))} className="mt-1 w-full rounded-xl border px-3 py-3 font-normal outline-none focus:border-indigo-500" placeholder="المدينة"/></label><label className="text-xs font-bold">العنوان<input value={schoolForm.address} onChange={e=>setSchoolForm(v=>({...v,address:e.target.value}))} className="mt-1 w-full rounded-xl border px-3 py-3 font-normal outline-none focus:border-indigo-500" placeholder="العنوان"/></label><label className="text-xs font-bold">هاتف المدرسة<input value={schoolForm.phone} onChange={e=>setSchoolForm(v=>({...v,phone:e.target.value}))} className="mt-1 w-full rounded-xl border px-3 py-3 font-normal outline-none focus:border-indigo-500" placeholder="رقم الهاتف"/></label><label className="text-xs font-bold">بريد المدرسة (اختياري)<input type="email" value={schoolForm.schoolEmail} onChange={e=>setSchoolForm(v=>({...v,schoolEmail:e.target.value}))} className="mt-1 w-full rounded-xl border px-3 py-3 font-normal outline-none focus:border-indigo-500" placeholder="school@example.com"/></label><div className="hidden sm:block"/></div><div className="border-t pt-4"><h4 className="mb-3 text-sm font-black">حساب مدير المدرسة الأول</h4><div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-bold">اسم المدير<input required minLength={3} value={schoolForm.directorName} onChange={e=>setSchoolForm(v=>({...v,directorName:e.target.value}))} className="mt-1 w-full rounded-xl border px-3 py-3 font-normal outline-none focus:border-indigo-500" placeholder="الاسم الكامل"/></label><label className="text-xs font-bold">بريد المدير الإلكتروني<input required type="email" value={schoolForm.directorEmail} onChange={e=>setSchoolForm(v=>({...v,directorEmail:e.target.value}))} className="mt-1 w-full rounded-xl border px-3 py-3 font-normal outline-none focus:border-indigo-500" placeholder="director@example.com"/></label></div></div><div className="flex justify-end gap-2"><button type="button" onClick={()=>setShowSchoolForm(false)} className="rounded-xl border px-4 py-2 text-xs font-bold">إلغاء</button><button disabled={saving} className="rounded-xl bg-indigo-600 px-5 py-2 text-xs font-bold text-white disabled:opacity-50">{saving?'جارٍ الإنشاء وإرسال الدعوة...':'إنشاء المدرسة وإرسال الدعوة'}</button></div></form>}
    <div className="relative"><Search className="absolute right-3 top-3 h-4 w-4 text-slate-400"/><input value={query} onChange={e=>setQuery(e.target.value)} className="w-full rounded-xl border bg-white py-3 pr-10 pl-3 text-sm outline-none focus:border-indigo-500" placeholder="ابحث باسم المدرسة أو المدينة..."/></div>
    <div className="overflow-x-auto rounded-2xl border bg-white"><table className="w-full min-w-[800px] text-right text-sm"><thead className="bg-slate-100 text-xs"><tr>{['المدرسة','الموقع','المستخدمون','الطلاب','المعلمون','الفصول','الحالة','الإجراء'].map(x=><th key={x} className="p-3">{x}</th>)}</tr></thead><tbody>{filteredSchools.map(s=><tr key={s.id} className="border-t"><td className="p-3 font-bold">{s.name}</td><td className="p-3 text-slate-500">{s.city||s.address||'—'}</td><td className="p-3">{number(s.users_count)}</td><td className="p-3">{number(s.students_count)}</td><td className="p-3">{number(s.teachers_count)}</td><td className="p-3">{number(s.classes_count)}</td><td className="p-3"><span className={`rounded-full px-2 py-1 text-[10px] font-bold ${s.is_active?'bg-emerald-100 text-emerald-700':'bg-rose-100 text-rose-700'}`}>{s.is_active?'مفعلة':'متوقفة'}</span></td><td className="p-3"><button disabled={busyId===s.id} onClick={()=>changeSchoolStatus(s)} className={`rounded-lg px-3 py-2 text-xs font-bold disabled:opacity-50 ${s.is_active?'bg-rose-50 text-rose-700':'bg-emerald-50 text-emerald-700'}`}>{busyId===s.id?'جارٍ...':s.is_active?'إيقاف':'تفعيل'}</button></td></tr>)}</tbody></table>{!filteredSchools.length&&<p className="p-8 text-center text-sm text-slate-400">لا توجد مدارس مطابقة للبحث.</p>}</div>
   </section>}
   {tab==='users'&&can('manage_users')&&<section className="space-y-4"><div><h2 className="text-lg font-black">إدارة مستخدمي المنصة</h2><p className="mt-1 text-xs text-slate-500">عرض الحسابات على مستوى جميع المدارس. إدارة مسؤولي المنصة مستقلة في قسم خاص.</p></div><div className="relative"><Search className="absolute right-3 top-3 h-4 w-4 text-slate-400"/><input value={query} onChange={e=>setQuery(e.target.value)} className="w-full rounded-xl border bg-white py-3 pr-10 pl-3 text-sm outline-none focus:border-indigo-500" placeholder="ابحث بالاسم أو المدرسة أو الدور أو الهاتف..."/></div>
    <div className="overflow-x-auto rounded-2xl border bg-white"><table className="w-full min-w-[760px] text-right text-sm"><thead className="bg-slate-100 text-xs"><tr>{['الاسم','الدور','المدرسة','الهاتف','تاريخ التسجيل','الحالة','الإجراء'].map(x=><th key={x} className="p-3">{x}</th>)}</tr></thead><tbody>{filteredUsers.filter(p=>p.role!=='platform_admin').map(p=><tr key={p.id} className="border-t"><td className="p-3 font-bold">{p.full_name}</td><td className="p-3">{roleLabels[p.role]||p.role}</td><td className="p-3">{p.school_name||'غير مرتبط بمدرسة'}</td><td className="p-3" dir="ltr">{p.phone||'—'}</td><td className="p-3 text-xs text-slate-500">{date(p.created_at)}</td><td className="p-3"><span className={`rounded-full px-2 py-1 text-[10px] font-bold ${p.is_active&&!p.is_suspended?'bg-emerald-100 text-emerald-700':'bg-rose-100 text-rose-700'}`}>{p.is_active&&!p.is_suspended?'نشط':'موقوف'}</span></td><td className="p-3"><button disabled={busyId===p.id} onClick={()=>changeUserStatus(p)} className="rounded-lg border px-3 py-2 text-xs font-bold disabled:opacity-40">{busyId===p.id?'جارٍ...':p.is_active&&!p.is_suspended?'إيقاف الحساب':'إعادة التفعيل'}</button></td></tr>)}</tbody></table>{!filteredUsers.filter(p=>p.role!=='platform_admin').length&&<p className="p-8 text-center text-sm text-slate-400">لا توجد حسابات مطابقة للبحث.</p>}</div>
   </section>}
   {tab==='admins'&&can('manage_platform_admins')&&<section className="space-y-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-black">مسؤولو المنصة وصلاحياتهم</h2><p className="mt-1 text-xs text-slate-500">إنشاء حسابات الإدارة المركزية وتحديد نطاق صلاحية كل مسؤول.</p></div><button onClick={()=>setShowAdminForm(v=>!v)} className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-xs font-bold text-white"><Plus className="h-4 w-4"/>إضافة مسؤول منصة</button></div>
    {showAdminForm&&<form onSubmit={createAdmin} className="space-y-4 rounded-2xl border border-indigo-100 bg-white p-5 shadow-sm"><div><h3 className="font-black">دعوة مسؤول جديد</h3><p className="mt-1 text-xs text-slate-500">سيصل رابط تفعيل الحساب إلى البريد الإلكتروني المدخل.</p></div><div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-bold">الاسم الكامل<input required minLength={3} value={adminForm.fullName} onChange={e=>setAdminForm(v=>({...v,fullName:e.target.value}))} className="mt-1 w-full rounded-xl border px-3 py-3 font-normal outline-none focus:border-indigo-500"/></label><label className="text-xs font-bold">البريد الإلكتروني<input required type="email" value={adminForm.email} onChange={e=>setAdminForm(v=>({...v,email:e.target.value}))} className="mt-1 w-full rounded-xl border px-3 py-3 font-normal outline-none focus:border-indigo-500"/></label></div><label className="block text-xs font-bold">ملاحظة إدارية<input value={adminForm.note} onChange={e=>setAdminForm(v=>({...v,note:e.target.value}))} className="mt-1 w-full rounded-xl border px-3 py-3 font-normal outline-none focus:border-indigo-500"/></label><div><p className="mb-2 text-xs font-black">الصلاحيات الممنوحة</p><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{permissionKeys.map(k=><label key={k} className="flex items-center gap-2 rounded-xl bg-slate-50 p-3 text-xs font-semibold"><input type="checkbox" checked={newPermissions[k]} onChange={e=>setNewPermissions(v=>({...v,[k]:e.target.checked}))} className="h-4 w-4 accent-indigo-600"/>{permissionLabels[k]}</label>)}</div></div><div className="flex justify-end gap-2"><button type="button" onClick={()=>setShowAdminForm(false)} className="rounded-xl border px-4 py-2 text-xs font-bold">إلغاء</button><button disabled={saving} className="rounded-xl bg-indigo-600 px-5 py-2 text-xs font-bold text-white disabled:opacity-50">{saving?'جارٍ إرسال الدعوة...':'إرسال الدعوة'}</button></div></form>}
    <div className="space-y-3">{admins.map(a=><AdminAccessCard key={a.user_id} record={a} currentId={user.id} onSave={saveAdmin} busy={busyId===a.user_id}/>)}</div>
   </section>}
   {tab==='activity'&&can('view_analytics')&&<section className="space-y-4"><div><h2 className="text-lg font-black">سجل عمليات المنصة</h2><p className="mt-1 text-xs text-slate-500">آخر العمليات الإدارية المسجلة في سجل التدقيق.</p></div><div className="rounded-2xl border bg-white p-4">{activities.length?<div className="divide-y">{activities.map(a=><div key={a.id} className="flex gap-3 py-3"><span className="mt-1 rounded-xl bg-indigo-50 p-2 text-indigo-700"><Activity className="h-4 w-4"/></span><div className="min-w-0 flex-1"><p className="text-sm font-bold">{a.action}</p><p className="mt-1 text-xs text-slate-500">{a.actor_name||'مستخدم'} · {a.school_name||'عملية على مستوى المنصة'} · {a.entity_table}</p><p className="mt-1 text-[11px] text-slate-400">{date(a.created_at)}</p></div></div>)}</div>:<p className="py-10 text-center text-sm text-slate-400">لا توجد عمليات مسجلة حتى الآن.</p>}</div></section>}
   {tab==='library'&&can('manage_library')&&<PlatformLibrary user={{id:user.id,role:'platform_admin',name:user.name}}/>}
  </>}
  <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4 text-[11px] text-slate-400"><span>منصة التعليم · الإدارة المركزية</span><span>الصلاحيات تدار مركزياً وتطبق على كل طلب من الخادم.</span></footer>
 </div></div>;
}
