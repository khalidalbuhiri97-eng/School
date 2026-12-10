import React,{useEffect,useMemo,useState} from 'react';
import {supabase} from './lib/supabase';
import {CalendarDays,BookOpen,Plus,Edit3,Trash2,ExternalLink,Library,RefreshCw,ShieldCheck} from 'lucide-react';

type User={id:string;role:string;name?:string};
const field='w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900';
const primary='rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50';
const days=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];

export function SchoolTimetable({user}:{user:User}) {
 const [rows,setRows]=useState<any[]>([]),[classes,setClasses]=useState<any[]>([]),[subjects,setSubjects]=useState<any[]>([]),[teachers,setTeachers]=useState<any[]>([]);
 const [schoolId,setSchoolId]=useState(''),[canManage,setCanManage]=useState(false),[editing,setEditing]=useState<any>(null),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const blank={class_id:'',subject_id:'',teacher_id:'',weekday:'0',period_number:'1',starts_at:'08:00',ends_at:'08:45',room:'',academic_year:new Date().getFullYear()+'/'+(new Date().getFullYear()+1)};
 const [form,setForm]=useState<any>(blank);
 const isStudent=user.role==='student',isTeacher=user.role==='teacher';
 const load=async()=>{
  const {data:p}=await supabase.from('profiles').select('school_id').eq('id',user.id).single();if(!p?.school_id)return;setSchoolId(p.school_id);
  const [{data:c},{data:s},{data:t},{data:perm},{data:admin}]=await Promise.all([
   supabase.from('classes').select('id,name,grade_level,academic_year').eq('school_id',p.school_id).eq('is_active',true).order('name'),
   supabase.from('subjects').select('id,name').eq('school_id',p.school_id).order('name'),
   supabase.from('profiles').select('id,full_name').eq('school_id',p.school_id).eq('role','teacher').eq('is_active',true).order('full_name'),
   supabase.from('school_staff_permissions').select('permissions').eq('user_id',user.id).maybeSingle(),
   supabase.from('profiles').select('role').eq('id',user.id).single()
  ]);
  setClasses(c||[]);setSubjects(s||[]);setTeachers(t||[]);
  const allowed=admin?.role==='admin'||admin?.role==='vice_principal'||admin?.role==='academic_supervisor'||perm?.permissions?.manage_schedule===true;
  setCanManage(!!allowed);
  let q=supabase.from('class_schedules').select('id,class_id,subject_id,teacher_id,weekday,period_number,starts_at,ends_at,room,academic_year').eq('school_id',p.school_id).order('weekday').order('period_number');
  if(isStudent){const {data:e}=await supabase.from('class_enrollments').select('class_id').eq('student_id',user.id);const ids=(e||[]).map(x=>x.class_id);q=ids.length?q.in('class_id',ids):q.eq('class_id','00000000-0000-0000-0000-000000000000')}
  if(isTeacher)q=q.eq('teacher_id',user.id);
  const {data,error}=await q;if(error)setNotice(error.message);else setRows(data||[]);
 };
 useEffect(()=>{load()},[user.id]);
 const classMap=useMemo(()=>Object.fromEntries(classes.map(x=>[x.id,x])),[classes]);
 const subjectMap=useMemo(()=>Object.fromEntries(subjects.map(x=>[x.id,x.name])),[subjects]);
 const teacherMap=useMemo(()=>Object.fromEntries(teachers.map(x=>[x.id,x.full_name])),[teachers]);
 const save=async(e:React.FormEvent)=>{e.preventDefault();setBusy(true);setNotice('');
  const payload={school_id:schoolId,class_id:form.class_id,subject_id:form.subject_id,teacher_id:form.teacher_id,weekday:Number(form.weekday),period_number:Number(form.period_number),starts_at:form.starts_at,ends_at:form.ends_at,room:form.room||null,academic_year:form.academic_year};
  if(form.ends_at<=form.starts_at){setNotice('وقت نهاية الحصة يجب أن يكون بعد وقت البداية.');setBusy(false);return}
  const result=editing?await supabase.from('class_schedules').update(payload).eq('id',editing.id):await supabase.from('class_schedules').insert(payload);
  if(result.error)setNotice(result.error.message);else{setNotice(editing?'تم تحديث الحصة.':'تمت إضافة الحصة إلى الجدول.');setEditing(null);setForm(blank);await load()}setBusy(false);
 };
 const remove=async(id:string)=>{if(!window.confirm('هل تريد حذف هذه الحصة من الجدول؟'))return;const {error}=await supabase.from('class_schedules').delete().eq('id',id);setNotice(error?.message||'تم حذف الحصة.');if(!error)load()};
 const startEdit=(x:any)=>{setEditing(x);setForm({...x,weekday:String(x.weekday),period_number:String(x.period_number),starts_at:String(x.starts_at).slice(0,5),ends_at:String(x.ends_at).slice(0,5),room:x.room||''})};
 return <section dir="rtl" className="space-y-5">
  <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-2xl font-black flex items-center gap-2"><CalendarDays className="h-6 w-6 text-indigo-600"/>الجدول المدرسي</h2><p className="mt-1 text-sm text-slate-500">جدول الحصص حسب الفصل والمعلم واليوم، مع عرض مخصص لكل حساب.</p></div><button onClick={load} className="rounded-xl border p-2"><RefreshCw className="h-4 w-4"/></button></div>
  {notice&&<p className="rounded-xl bg-indigo-50 p-3 text-sm text-indigo-700">{notice}</p>}
  {canManage&&<form onSubmit={save} className="grid gap-3 rounded-2xl border bg-white p-4 dark:border-slate-700 dark:bg-slate-800 md:grid-cols-4">
   <h3 className="font-black md:col-span-4">{editing?'تعديل الحصة':'إضافة حصة جديدة'}</h3>
   <select className={field} required value={form.class_id} onChange={e=>setForm((p:any)=>({...p,class_id:e.target.value}))}><option value="">الفصل</option>{classes.map(x=><option key={x.id} value={x.id}>{x.name} · {x.grade_level}</option>)}</select>
   <select className={field} required value={form.subject_id} onChange={e=>setForm((p:any)=>({...p,subject_id:e.target.value}))}><option value="">المقرر</option>{subjects.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select>
   <select className={field} required value={form.teacher_id} onChange={e=>setForm((p:any)=>({...p,teacher_id:e.target.value}))}><option value="">المعلم</option>{teachers.map(x=><option key={x.id} value={x.id}>{x.full_name}</option>)}</select>
   <select className={field} value={form.weekday} onChange={e=>setForm((p:any)=>({...p,weekday:e.target.value}))}>{days.map((d,i)=><option key={i} value={i}>{d}</option>)}</select>
   <label className="text-xs font-bold">رقم الحصة<input className={field+' mt-1'} type="number" min="1" max="15" required value={form.period_number} onChange={e=>setForm((p:any)=>({...p,period_number:e.target.value}))}/></label>
   <label className="text-xs font-bold">من<input className={field+' mt-1'} type="time" required value={form.starts_at} onChange={e=>setForm((p:any)=>({...p,starts_at:e.target.value}))}/></label>
   <label className="text-xs font-bold">إلى<input className={field+' mt-1'} type="time" required value={form.ends_at} onChange={e=>setForm((p:any)=>({...p,ends_at:e.target.value}))}/></label>
   <input className={field} placeholder="القاعة (اختياري)" value={form.room} onChange={e=>setForm((p:any)=>({...p,room:e.target.value}))}/>
   <input className={field+' md:col-span-2'} placeholder="العام الدراسي" value={form.academic_year} onChange={e=>setForm((p:any)=>({...p,academic_year:e.target.value}))}/>
   <div className="flex gap-2 md:col-span-4"><button className={primary} disabled={busy}>{busy?'جارٍ الحفظ...':editing?'حفظ التعديل':'إضافة إلى الجدول'}</button>{editing&&<button type="button" onClick={()=>{setEditing(null);setForm(blank)}} className="rounded-xl border px-4 py-2 text-sm">إلغاء</button>}</div>
  </form>}
  <div className="overflow-x-auto rounded-2xl border bg-white dark:border-slate-700 dark:bg-slate-800"><table className="w-full min-w-[760px] text-right text-sm"><thead className="bg-slate-50 text-xs dark:bg-slate-900"><tr><th className="p-3">اليوم</th><th className="p-3">الحصة</th><th className="p-3">الوقت</th><th className="p-3">الفصل</th><th className="p-3">المقرر</th><th className="p-3">المعلم</th><th className="p-3">القاعة</th>{canManage&&<th className="p-3">إجراءات</th>}</tr></thead><tbody>{rows.map(x=><tr key={x.id} className="border-t dark:border-slate-700"><td className="p-3 font-bold">{days[x.weekday]}</td><td className="p-3">{x.period_number}</td><td className="p-3" dir="ltr">{String(x.starts_at).slice(0,5)} - {String(x.ends_at).slice(0,5)}</td><td className="p-3">{classMap[x.class_id]?.name||'الفصل'}</td><td className="p-3">{subjectMap[x.subject_id]||'—'}</td><td className="p-3">{teacherMap[x.teacher_id]||'—'}</td><td className="p-3">{x.room||'—'}</td>{canManage&&<td className="p-3"><div className="flex gap-2"><button onClick={()=>startEdit(x)} className="rounded-lg border p-2"><Edit3 className="h-4 w-4"/></button><button onClick={()=>remove(x.id)} className="rounded-lg border p-2 text-rose-600"><Trash2 className="h-4 w-4"/></button></div></td>}</tr>)}</tbody></table>{!rows.length&&<p className="p-8 text-center text-sm text-slate-400">لا توجد حصص مدخلة لهذا الحساب حتى الآن.</p>}</div>
 </section>;
}

export function PlatformLibrary({user}:{user:User}) {
 const [items,setItems]=useState<any[]>([]),[isPlatformAdmin,setIsPlatformAdmin]=useState(false),[editing,setEditing]=useState<any>(null),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[query,setQuery]=useState(''),[type,setType]=useState('all');
 const blank={title:'',description:'',resource_type:'book',subject_name:'',author:'',grade_level:'',resource_url:'',is_published:true};
 const [form,setForm]=useState<any>(blank);
 const load=async()=>{const [{data:admin},{data,error}]=await Promise.all([supabase.from('platform_admins').select('user_id').eq('user_id',user.id).maybeSingle(),supabase.from('learning_library_items').select('*').order('created_at',{ascending:false})]);setIsPlatformAdmin(!!admin);if(error)setNotice(error.message);else setItems(data||[])};
 useEffect(()=>{load()},[user.id]);
 const save=async(e:React.FormEvent)=>{e.preventDefault();setBusy(true);setNotice('');if(!/^https?:\/\//i.test(form.resource_url)){setNotice('يجب أن يبدأ الرابط بـ https:// أو http://');setBusy(false);return}
  const payload={...form,created_by:user.id,updated_by:user.id};
  const result=editing?await supabase.from('learning_library_items').update({...payload,created_by:editing.created_by}).eq('id',editing.id):await supabase.from('learning_library_items').insert(payload);
  if(result.error)setNotice(result.error.message);else{setNotice('تم حفظ المورد في المكتبة العامة.');setEditing(null);setForm(blank);await load()}setBusy(false)
 };
 const remove=async(id:string)=>{if(!window.confirm('حذف هذا المورد من المكتبة؟'))return;const {error}=await supabase.from('learning_library_items').delete().eq('id',id);setNotice(error?.message||'تم حذف المورد.');if(!error)load()};
 const filtered=items.filter(x=>(type==='all'||x.resource_type===type)&&(!query||[x.title,x.subject_name,x.author,x.description].join(' ').toLowerCase().includes(query.toLowerCase())));
 const types:any={book:'كتاب',course:'مقرر',reference:'مرجع',video:'فيديو',website:'موقع تعليمي'};
 return <section dir="rtl" className="space-y-5">
  <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="flex items-center gap-2 text-2xl font-black"><Library className="h-6 w-6 text-indigo-600"/>المكتبة التعليمية العامة</h2><p className="mt-1 text-sm text-slate-500">كتب ومراجع ومقررات وروابط تعليمية مشتركة لجميع المدارس والمستخدمين المسجلين.</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">{items.length} مورد</span></div>
  {notice&&<p className="rounded-xl bg-indigo-50 p-3 text-sm text-indigo-700">{notice}</p>}
  {isPlatformAdmin?<form onSubmit={save} className="grid gap-3 rounded-2xl border bg-white p-4 dark:border-slate-700 dark:bg-slate-800 md:grid-cols-2">
   <h3 className="font-black md:col-span-2">{editing?'تعديل مورد المكتبة':'إضافة كتاب أو مقرر أو رابط جديد'}</h3>
   <input className={field} required minLength={2} value={form.title} onChange={e=>setForm((p:any)=>({...p,title:e.target.value}))} placeholder="عنوان الكتاب / المقرر / المورد"/>
   <select className={field} value={form.resource_type} onChange={e=>setForm((p:any)=>({...p,resource_type:e.target.value}))}><option value="book">كتاب</option><option value="course">مقرر دراسي</option><option value="reference">مرجع</option><option value="video">فيديو تعليمي</option><option value="website">موقع تعليمي</option></select>
   <input className={field} value={form.subject_name} onChange={e=>setForm((p:any)=>({...p,subject_name:e.target.value}))} placeholder="المادة / التخصص"/>
   <input className={field} value={form.author} onChange={e=>setForm((p:any)=>({...p,author:e.target.value}))} placeholder="المؤلف أو الجهة"/>
   <input className={field} value={form.grade_level} onChange={e=>setForm((p:any)=>({...p,grade_level:e.target.value}))} placeholder="الصف أو المستوى"/>
   <input className={field} type="url" required value={form.resource_url} onChange={e=>setForm((p:any)=>({...p,resource_url:e.target.value}))} placeholder="رابط الكتاب أو المقرر (URL)"/>
   <textarea className={field+' md:col-span-2'} rows={2} value={form.description} onChange={e=>setForm((p:any)=>({...p,description:e.target.value}))} placeholder="وصف مختصر للمورد"/>
   <label className="flex items-center gap-2 text-sm font-bold md:col-span-2"><input type="checkbox" checked={form.is_published} onChange={e=>setForm((p:any)=>({...p,is_published:e.target.checked}))}/>إتاحته للمستخدمين</label>
   <div className="flex gap-2 md:col-span-2"><button className={primary} disabled={busy}>{busy?'جارٍ الحفظ...':editing?'حفظ التعديل':'إضافة إلى المكتبة'}</button>{editing&&<button type="button" className="rounded-xl border px-4" onClick={()=>{setEditing(null);setForm(blank)}}>إلغاء</button>}</div>
  </form>:<div className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm text-sky-800 dark:bg-sky-950/30 dark:text-sky-200"><ShieldCheck className="ml-1 inline h-4 w-4"/>إدارة المحتوى وإضافة الكتب والمقررات متاحة لمسؤول منصة التعليم فقط.</div>}
  <div className="grid gap-2 sm:grid-cols-[1fr_220px]"><input className={field} value={query} onChange={e=>setQuery(e.target.value)} placeholder="ابحث في الكتب والمقررات والمراجع"/><select className={field} value={type} onChange={e=>setType(e.target.value)}><option value="all">كل الأنواع</option>{Object.entries(types).map(([k,v])=><option key={k} value={k}>{v as string}</option>)}</select></div>
  <div className="grid gap-3 md:grid-cols-2">{filtered.map(x=><article key={x.id} className="rounded-2xl border bg-white p-5 dark:border-slate-700 dark:bg-slate-800"><div className="flex items-start justify-between gap-2"><div><span className="rounded-full bg-indigo-50 px-2 py-1 text-[10px] font-bold text-indigo-700">{types[x.resource_type]||x.resource_type}</span><h3 className="mt-2 font-black">{x.title}</h3></div>{isPlatformAdmin&&<div className="flex gap-1"><button onClick={()=>{setEditing(x);setForm({...x})}} className="rounded-lg border p-2"><Edit3 className="h-4 w-4"/></button><button onClick={()=>remove(x.id)} className="rounded-lg border p-2 text-rose-600"><Trash2 className="h-4 w-4"/></button></div>}</div><p className="mt-2 text-sm text-slate-500">{x.description||'لا يوجد وصف.'}</p><p className="mt-2 text-xs text-slate-400">{[x.subject_name,x.grade_level,x.author].filter(Boolean).join(' · ')}</p><a href={x.resource_url} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white">فتح المورد <ExternalLink className="h-4 w-4"/></a></article>)}</div>
  {!filtered.length&&<p className="rounded-2xl border bg-white p-8 text-center text-sm text-slate-400 dark:bg-slate-800">لا توجد موارد منشورة تطابق البحث.</p>}
 </section>;
}
