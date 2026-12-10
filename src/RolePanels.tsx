import React,{useEffect,useMemo,useState} from 'react';
import {supabase} from './lib/supabase';
import {Award,BookOpen,CalendarDays,ChartNoAxesCombined,GraduationCap} from 'lucide-react';

export function StudentAcademicPanel({userId,name,schoolName,grade,track}:{userId:string;name:string;schoolName:string;grade:string;track:string}) {
 const [grades,setGrades]=useState<any[]>([]);
 const [enrollments,setEnrollments]=useState<any[]>([]);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 useEffect(()=>{let alive=true;(async()=>{
  setLoading(true);setError('');
  const [g,e]=await Promise.all([
   supabase.from('grade_records').select('id,assessment_name,score,max_score,created_at,subject:subjects(name),class:classes(name)').eq('student_id',userId).order('created_at',{ascending:false}).limit(50),
   supabase.from('class_enrollments').select('id,academic_year,class:classes(name,grade_level,academic_year)').eq('student_id',userId).order('enrolled_at',{ascending:false})
  ]);
  if(!alive)return;
  if(g.error||e.error)setError('تعذر تحميل السجل الأكاديمي. تحقق من صلاحيات قراءة السجلات.');
  setGrades(g.data||[]);setEnrollments(e.data||[]);setLoading(false);
 })();return()=>{alive=false}},[userId]);
 const average=useMemo(()=>grades.length?Math.round(grades.reduce((s,x)=>s+(Number(x.max_score)?Number(x.score)/Number(x.max_score)*100:0),0)/grades.length):0,[grades]);
 const courses=useMemo(()=>Array.from(new Map(enrollments.map(x=>[x.class?.name||x.id,x.class])).values()).filter(Boolean),[enrollments]);
 return <div className="space-y-5">
  <section className="overflow-hidden rounded-3xl bg-gradient-to-l from-indigo-700 via-blue-700 to-sky-600 p-6 text-white shadow-lg">
   <div className="flex flex-wrap items-center justify-between gap-4"><div><div className="text-xs text-indigo-100">الملف الأكاديمي للطالب</div><h2 className="mt-1 text-2xl font-black">{name}</h2><p className="mt-1 text-sm text-indigo-100">{schoolName}</p></div><div className="rounded-2xl bg-white/15 p-4"><GraduationCap className="h-9 w-9"/></div></div>
   <div className="mt-5 grid gap-3 sm:grid-cols-2"><div className="rounded-xl bg-white/10 p-3"><div className="text-[11px] text-indigo-100">الصف الدراسي</div><div className="mt-1 font-bold">{grade||'لم يحدد بعد'}</div></div><div className="rounded-xl bg-white/10 p-3"><div className="text-[11px] text-indigo-100">المسار</div><div className="mt-1 font-bold">{track||'غير محدد'}</div></div></div>
  </section>
  <div className="grid gap-3 sm:grid-cols-3">
   <div className="rounded-2xl border bg-white p-4 dark:border-slate-700 dark:bg-slate-800"><Award className="mb-2 h-5 w-5 text-amber-500"/><div className="text-xs text-slate-500">متوسط الدرجات</div><div className="mt-1 text-2xl font-black">{loading?'—':average+'%'}</div></div>
   <div className="rounded-2xl border bg-white p-4 dark:border-slate-700 dark:bg-slate-800"><BookOpen className="mb-2 h-5 w-5 text-indigo-500"/><div className="text-xs text-slate-500">الفصول المسجل بها</div><div className="mt-1 text-2xl font-black">{loading?'—':enrollments.length}</div></div>
   <div className="rounded-2xl border bg-white p-4 dark:border-slate-700 dark:bg-slate-800"><ChartNoAxesCombined className="mb-2 h-5 w-5 text-emerald-500"/><div className="text-xs text-slate-500">التقييمات المسجلة</div><div className="mt-1 text-2xl font-black">{loading?'—':grades.length}</div></div>
  </div>
  {error&&<div className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
  <div className="grid gap-4 lg:grid-cols-2">
   <section className="rounded-2xl border bg-white p-5 dark:border-slate-700 dark:bg-slate-800"><h3 className="mb-3 flex items-center gap-2 font-black"><BookOpen className="h-5 w-5 text-indigo-600"/>التسجيل الدراسي</h3>
    {loading?<p className="text-sm text-slate-400">جارٍ التحميل...</p>:courses.length?courses.map((c:any,i)=><div key={i} className="mb-2 rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-900"><div className="font-bold">{c.name||'الفصل الدراسي'}</div><div className="mt-1 text-xs text-slate-500">{c.grade_level||''} · {c.academic_year||''}</div></div>):<p className="text-sm text-slate-400">لا يوجد فصل دراسي مرتبط بالحساب بعد.</p>}
   </section>
   <section className="rounded-2xl border bg-white p-5 dark:border-slate-700 dark:bg-slate-800"><h3 className="mb-3 flex items-center gap-2 font-black"><CalendarDays className="h-5 w-5 text-indigo-600"/>آخر الدرجات والتقييمات</h3>
    {loading?<p className="text-sm text-slate-400">جارٍ التحميل...</p>:grades.length?grades.slice(0,8).map(x=><div key={x.id} className="flex items-center justify-between gap-3 border-b border-slate-100 py-3 text-sm last:border-0 dark:border-slate-700"><div><div className="font-bold">{x.assessment_name}</div><div className="mt-1 text-xs text-slate-500">{x.subject?.name||'مقرر'} · {new Date(x.created_at).toLocaleDateString('ar')}</div></div><div className="shrink-0 text-left"><div className="font-black">{x.score}/{x.max_score}</div><div className="text-[10px] text-slate-500">{Math.round(Number(x.score)/Number(x.max_score)*100)}%</div></div></div>):<p className="text-sm text-slate-400">لم تُسجل درجات بعد. ستظهر النتائج المعتمدة هنا.</p>}
   </section>
  </div>
 </div>;
}
