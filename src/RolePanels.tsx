import React,{useEffect,useMemo,useState} from 'react';
import {supabase} from './lib/supabase';
import {Award,BookOpen,CalendarDays,ChartNoAxesCombined,GraduationCap} from 'lucide-react';

export function StudentAcademicPanel({userId,name,schoolName,grade,track}:{userId:string;name:string;schoolName:string;grade:string;track:string}) {
 const [grades,setGrades]=useState<any[]>([]);
 const [enrollments,setEnrollments]=useState<any[]>([]);
 const [subjects,setSubjects]=useState<any[]>([]);
 const [attendance,setAttendance]=useState<any[]>([]);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 useEffect(()=>{let alive=true;(async()=>{
  setLoading(true);setError('');
  const [g,e,att]=await Promise.all([
   supabase.from('grade_records').select('id,assessment_name,score,max_score,created_at,subject:subjects(name),class:classes(name)').eq('student_id',userId).order('created_at',{ascending:false}).limit(50),
   supabase.from('class_enrollments').select('id,class_id,academic_year,class:classes(name,grade_level,academic_year)').eq('student_id',userId).order('enrolled_at',{ascending:false}),
   supabase.from('attendance_records').select('id,attendance_date,status,notes,class:classes(name)').eq('student_id',userId).order('attendance_date',{ascending:false}).limit(30)
  ]);
  if(!alive)return;
  if(g.error||e.error||att.error)setError('تعذر تحميل السجل الأكاديمي كاملاً. تحقق من صلاحيات قراءة السجلات.');
  setGrades(g.data||[]);setEnrollments(e.data||[]);setAttendance(att.data||[]);
  const classIds=(e.data||[]).map((x:any)=>x.class_id).filter(Boolean);
  if(classIds.length){const a=await supabase.from('teacher_assignments').select('id,subject:subjects(id,name)').in('class_id',classIds);if(alive)setSubjects(Array.from(new Map((a.data||[]).map((x:any)=>[x.subject?.id,x.subject])).values()).filter(Boolean));}
  setLoading(false);
 })();return()=>{alive=false}},[userId]);
 const average=useMemo(()=>grades.length?Math.round(grades.reduce((s,x)=>s+(Number(x.max_score)?Number(x.score)/Number(x.max_score)*100:0),0)/grades.length):0,[grades]);
 const classes=useMemo(()=>Array.from(new Map(enrollments.map(x=>[x.class?.name||x.id,x.class])).values()).filter(Boolean),[enrollments]);
 return <div className="space-y-5">
  <section className="overflow-hidden rounded-3xl bg-gradient-to-l from-indigo-700 via-blue-700 to-sky-600 p-6 text-white shadow-lg">
   <div className="flex flex-wrap items-center justify-between gap-4"><div><div className="text-xs text-indigo-100">الملف الأكاديمي للطالب</div><h2 className="mt-1 text-2xl font-black">{name}</h2><p className="mt-1 text-sm text-indigo-100">{schoolName}</p></div><div className="rounded-2xl bg-white/15 p-4"><GraduationCap className="h-9 w-9"/></div></div>
   <div className="mt-5 grid gap-3 sm:grid-cols-2"><div className="rounded-xl bg-white/10 p-3"><div className="text-[11px] text-indigo-100">الصف الدراسي</div><div className="mt-1 font-bold">{grade||'لم يحدد بعد'}</div></div><div className="rounded-xl bg-white/10 p-3"><div className="text-[11px] text-indigo-100">المسار</div><div className="mt-1 font-bold">{track||'غير محدد'}</div></div></div>
  </section>
  <div className="grid gap-3 sm:grid-cols-3">
   <div className="rounded-2xl border bg-white p-4 dark:border-slate-700 dark:bg-slate-800"><Award className="mb-2 h-5 w-5 text-amber-500"/><div className="text-xs text-slate-500">متوسط الدرجات</div><div className="mt-1 text-2xl font-black">{loading?'—':grades.length?average+'%':'—'}</div></div>
   <div className="rounded-2xl border bg-white p-4 dark:border-slate-700 dark:bg-slate-800"><BookOpen className="mb-2 h-5 w-5 text-indigo-500"/><div className="text-xs text-slate-500">المقررات المرتبطة بالفصل</div><div className="mt-1 text-2xl font-black">{loading?'—':subjects.length}</div></div>
   <div className="rounded-2xl border bg-white p-4 dark:border-slate-700 dark:bg-slate-800"><ChartNoAxesCombined className="mb-2 h-5 w-5 text-emerald-500"/><div className="text-xs text-slate-500">التقييمات المسجلة</div><div className="mt-1 text-2xl font-black">{loading?'—':grades.length}</div></div>
  </div>
  {error&&<div className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
  <section className="rounded-2xl border bg-white p-5 dark:border-slate-700 dark:bg-slate-800"><h3 className="mb-3 flex items-center gap-2 font-black"><CalendarDays className="h-5 w-5 text-indigo-600"/>سجل الحضور والغياب</h3><div className="mb-3 grid grid-cols-3 gap-2 text-center"><div className="rounded-xl bg-emerald-50 p-3"><div className="text-xs text-emerald-700">حضور</div><div className="text-xl font-black text-emerald-700">{attendance.filter(x=>x.status==='present').length}</div></div><div className="rounded-xl bg-rose-50 p-3"><div className="text-xs text-rose-700">غياب</div><div className="text-xl font-black text-rose-700">{attendance.filter(x=>x.status==='absent').length}</div></div><div className="rounded-xl bg-amber-50 p-3"><div className="text-xs text-amber-700">تأخر</div><div className="text-xl font-black text-amber-700">{attendance.filter(x=>x.status==='late').length}</div></div></div>{loading?<p className="text-sm text-slate-400">جارٍ التحميل...</p>:attendance.length?attendance.slice(0,10).map(x=><div key={x.id} className="flex items-center justify-between border-b py-2 text-sm dark:border-slate-700"><span>{x.class?.name||'الفصل'} · {new Date(x.attendance_date).toLocaleDateString('ar')}</span><b className={x.status==='present'?'text-emerald-600':x.status==='absent'?'text-rose-600':'text-amber-600'}>{({present:'حاضر',absent:'غائب',late:'متأخر',excused:'بعذر'} as Record<string,string>)[x.status]||x.status}</b></div>):<p className="text-sm text-slate-400">لا توجد سجلات حضور مسجلة.</p>}</section>
  <div className="grid gap-4 lg:grid-cols-2">
   <section className="rounded-2xl border bg-white p-5 dark:border-slate-700 dark:bg-slate-800"><h3 className="mb-3 flex items-center gap-2 font-black"><BookOpen className="h-5 w-5 text-indigo-600"/>الفصول والمقررات</h3>
    {loading?<p className="text-sm text-slate-400">جارٍ التحميل...</p>:<><div className="mb-2 text-xs font-bold text-slate-500">الفصول المسجل بها</div>{classes.length?classes.map((x:any,i)=><div key={i} className="mb-2 rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-900"><div className="font-bold">{x.name||'الفصل الدراسي'}</div><div className="mt-1 text-xs text-slate-500">{x.grade_level||''} · {x.academic_year||''}</div></div>):<p className="text-sm text-slate-400">لا يوجد فصل دراسي مرتبط بالحساب بعد.</p>}<div className="mb-2 mt-4 text-xs font-bold text-slate-500">المقررات المعتمدة</div>{subjects.length?subjects.map((x:any)=><div key={x.id} className="mb-2 rounded-xl border border-indigo-100 p-3 text-sm font-bold dark:border-slate-700">{x.name}</div>):<p className="text-sm text-slate-400">لم يتم إسناد مقررات للفصل بعد.</p>}</>}
   </section>
   <section className="rounded-2xl border bg-white p-5 dark:border-slate-700 dark:bg-slate-800"><h3 className="mb-3 flex items-center gap-2 font-black"><CalendarDays className="h-5 w-5 text-indigo-600"/>آخر الدرجات والتقييمات</h3>
    {loading?<p className="text-sm text-slate-400">جارٍ التحميل...</p>:grades.length?grades.slice(0,8).map(x=><div key={x.id} className="flex items-center justify-between gap-3 border-b border-slate-100 py-3 text-sm last:border-0 dark:border-slate-700"><div><div className="font-bold">{x.assessment_name}</div><div className="mt-1 text-xs text-slate-500">{x.subject?.name||'مقرر'} · {new Date(x.created_at).toLocaleDateString('ar')}</div></div><div className="shrink-0 text-left"><div className="font-black">{x.score}/{x.max_score}</div><div className="text-[10px] text-slate-500">{Math.round(Number(x.score)/Number(x.max_score)*100)}%</div></div></div>):<p className="text-sm text-slate-400">لم تُسجل درجات بعد. ستظهر النتائج المعتمدة هنا.</p>}
   </section>
  </div>
 </div>;
}

export function TeacherAcademicPanel({userId,name,schoolName}:{userId:string;name:string;schoolName:string}) {
 const [assignments,setAssignments]=useState<any[]>([]);
 const [loading,setLoading]=useState(true);
 useEffect(()=>{let alive=true;supabase.from('teacher_assignments').select('id,class:classes(name,grade_level,academic_year),subject:subjects(name)').eq('teacher_id',userId).then(({data,error})=>{if(!alive)return;setAssignments(error?[]:data||[]);setLoading(false);});return()=>{alive=false}},[userId]);
 const subjects=Array.from(new Set(assignments.map(x=>x.subject?.name).filter(Boolean)));
 const classes=Array.from(new Set(assignments.map(x=>x.class?.name).filter(Boolean)));
 return <div className="space-y-5">
  <section className="rounded-3xl bg-gradient-to-l from-slate-900 via-indigo-900 to-blue-700 p-6 text-white"><div className="text-xs text-indigo-100">لوحة المعلم</div><h2 className="mt-1 text-2xl font-black">{name}</h2><p className="mt-1 text-sm text-indigo-100">{schoolName}</p><div className="mt-5 grid grid-cols-2 gap-3"><div className="rounded-xl bg-white/10 p-3"><div className="text-xs text-indigo-100">المقررات المسندة</div><div className="mt-1 text-2xl font-black">{loading?'—':subjects.length}</div></div><div className="rounded-xl bg-white/10 p-3"><div className="text-xs text-indigo-100">الفصول</div><div className="mt-1 text-2xl font-black">{loading?'—':classes.length}</div></div></div></section>
  <section className="rounded-2xl border bg-white p-5 dark:border-slate-700 dark:bg-slate-800"><h3 className="mb-3 font-black">تكليفاتي التعليمية</h3>{loading?<p className="text-sm text-slate-400">جارٍ تحميل التكليفات...</p>:assignments.length?assignments.map(x=><div key={x.id} className="mb-2 flex items-center justify-between rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-900"><div><div className="font-bold">{x.subject?.name||'مقرر'}</div><div className="mt-1 text-xs text-slate-500">{x.class?.name||'فصل'} · {x.class?.grade_level||''} · {x.class?.academic_year||''}</div></div><span className="rounded-full bg-emerald-100 px-2 py-1 text-[10px] font-bold text-emerald-700">مسند</span></div>):<p className="text-sm text-slate-400">لا توجد تكليفات مرتبطة بحسابك بعد. تواصل مع مدير المدرسة لإسناد الفصول والمقررات.</p>}</section>
 </div>;
}
