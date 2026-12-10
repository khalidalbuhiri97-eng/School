import React,{useEffect,useMemo,useState} from 'react';
import {supabase} from './lib/supabase';
import {Bell,Building2,Check,CheckCheck,MessageCircle,Plus,RefreshCw,Search,Send,Shield,UploadCloud} from 'lucide-react';

type User={id:string;role:string;schoolName:string};
const field='w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900';
const primary='rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50';

export function SchoolMessenger({user}:{user:User}) {
 const [contacts,setContacts]=useState<any[]>([]);
 const [threads,setThreads]=useState<any[]>([]);
 const [selected,setSelected]=useState<any>(null);
 const [messages,setMessages]=useState<any[]>([]);
 const [draft,setDraft]=useState('');
 const [recipient,setRecipient]=useState('');
 const [title,setTitle]=useState('');
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState('');
 const load=async()=>{
  const [people,members]=await Promise.all([
   supabase.rpc('list_school_contacts'),
   supabase.from('conversation_members').select('conversation_id').eq('user_id',user.id)
  ]);
  setContacts(people.data||[]);
  const ids=(members.data||[]).map((x:any)=>x.conversation_id);
  if(!ids.length){setThreads([]);return;}
  const {data}=await supabase.from('conversations').select('id,title,conversation_type,created_at').in('id',ids).order('created_at',{ascending:false});
  setThreads(data||[]);
 };
 useEffect(()=>{load();},[user.id]);
 const loadMessages=async(id:string)=>{
  const {data,error}=await supabase.from('messages').select('id,sender_id,body,created_at,edited_at,deleted_at').eq('conversation_id',id).order('created_at');
  if(!error)setMessages(data||[]);
 };
 useEffect(()=>{
  if(!selected?.id)return;
  loadMessages(selected.id);
  const ch=supabase.channel('school-chat-'+selected.id)
   .on('postgres_changes',{event:'INSERT',schema:'public',table:'messages',filter:'conversation_id=eq.'+selected.id},payload=>{
    setMessages(prev=>prev.some(x=>x.id===payload.new.id)?prev:[...prev,payload.new]);
   }).subscribe();
  return()=>{supabase.removeChannel(ch)};
 },[selected?.id]);
 const createThread=async()=>{
  if(!recipient)return;
  setBusy(true);setNotice('');
  const {data:profile}=await supabase.from('profiles').select('school_id').eq('id',user.id).single();
  if(!profile?.school_id){setNotice('تعذر تحديد المدرسة.');setBusy(false);return;}
  const {data:conv,error}=await supabase.from('conversations').insert({school_id:profile.school_id,title:title.trim()||contacts.find(x=>x.user_id===recipient)?.full_name||'محادثة مباشرة',conversation_type:'direct',created_by:user.id}).select('id,title,conversation_type,created_at').single();
  if(error||!conv){setNotice(error?.message||'تعذر إنشاء المحادثة.');setBusy(false);return;}
  const {error:memberError}=await supabase.from('conversation_members').insert([{conversation_id:conv.id,user_id:user.id},{conversation_id:conv.id,user_id:recipient}]);
  if(memberError){setNotice(memberError.message);setBusy(false);return;}
  setThreads(p=>[conv,...p]);setSelected(conv);setMessages([]);setRecipient('');setTitle('');setNotice('تم إنشاء المحادثة.');setBusy(false);
 };
 const send=async(e:React.FormEvent)=>{
  e.preventDefault();if(!selected||!draft.trim())return;
  setBusy(true);
  const body=draft.trim();
  const {error}=await supabase.from('messages').insert({conversation_id:selected.id,sender_id:user.id,body});
  if(error)setNotice(error.message);else setDraft('');
  setBusy(false);
 };
 return <section dir="rtl" className="space-y-4">
  <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-2xl font-black">المراسلات الفورية</h2><p className="mt-1 text-sm text-slate-500">محادثات خاصة بين حسابات المدرسة، مع تحديث فوري للرسائل.</p></div><button onClick={load} className="rounded-xl border p-2 text-slate-600"><RefreshCw className="h-4 w-4"/></button></div>
  {notice&&<p className="rounded-xl bg-indigo-50 p-3 text-sm text-indigo-700">{notice}</p>}
  <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
   <aside className="space-y-3 rounded-2xl border bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
    <h3 className="font-black">بدء محادثة</h3>
    <select className={field} value={recipient} onChange={e=>setRecipient(e.target.value)}><option value="">اختر حساباً من المدرسة</option>{contacts.map(x=><option key={x.user_id} value={x.user_id}>{x.full_name} · {x.role}</option>)}</select>
    <input className={field} value={title} onChange={e=>setTitle(e.target.value)} placeholder="عنوان المحادثة (اختياري)"/>
    <button disabled={!recipient||busy} onClick={createThread} className={primary}><Plus className="ml-1 inline h-4 w-4"/>إنشاء محادثة</button>
    <div className="border-t pt-3 dark:border-slate-700"><h3 className="mb-2 font-black">محادثاتي</h3>
     <div className="max-h-[420px] space-y-2 overflow-y-auto">{threads.map(t=><button key={t.id} onClick={()=>setSelected(t)} className={`w-full rounded-xl p-3 text-right text-sm ${selected?.id===t.id?'bg-indigo-600 text-white':'bg-slate-50 hover:bg-indigo-50 dark:bg-slate-900'}`}><div className="flex items-center gap-2 font-bold"><MessageCircle className="h-4 w-4"/>{t.title||'محادثة'}</div><div className="mt-1 text-[10px] opacity-70">{new Date(t.created_at).toLocaleString('ar')}</div></button>)}{!threads.length&&<p className="text-xs text-slate-400">لا توجد محادثات بعد.</p>}</div>
    </div>
   </aside>
   <div className="flex min-h-[500px] flex-col rounded-2xl border bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
    {selected?<><div className="border-b pb-3 font-black dark:border-slate-700">{selected.title||'المحادثة'}</div>
     <div className="flex-1 space-y-3 overflow-y-auto py-4">{messages.map(m=><div key={m.id} className={`max-w-[85%] rounded-2xl p-3 text-sm ${m.sender_id===user.id?'mr-auto bg-indigo-600 text-white':'ml-auto bg-slate-100 text-slate-800 dark:bg-slate-900 dark:text-slate-100'}`}><p>{m.deleted_at?'تم حذف هذه الرسالة':m.body}</p><div className="mt-1 text-[10px] opacity-70">{new Date(m.created_at).toLocaleTimeString('ar',{hour:'2-digit',minute:'2-digit'})}</div></div>)}{!messages.length&&<p className="text-center text-sm text-slate-400">ابدأ بإرسال أول رسالة.</p>}</div>
     <form onSubmit={send} className="flex gap-2 border-t pt-3 dark:border-slate-700"><input className={field} value={draft} onChange={e=>setDraft(e.target.value)} placeholder="اكتب رسالتك..." maxLength={5000}/><button disabled={busy||!draft.trim()} className={primary}><Send className="h-4 w-4"/></button></form>
    </>:<div className="flex flex-1 flex-col items-center justify-center text-center text-slate-400"><MessageCircle className="mb-3 h-12 w-12 opacity-40"/><p className="font-bold">اختر محادثة أو أنشئ محادثة جديدة</p></div>}
   </div>
  </div>
 </section>;
}

export function NotificationCenter({user}:{user:User}) {
 const [items,setItems]=useState<any[]>([]);
 const [loading,setLoading]=useState(true);
 const [canBroadcast,setCanBroadcast]=useState(user.role==='admin');
 const [broadcastTitle,setBroadcastTitle]=useState('');
 const [broadcastBody,setBroadcastBody]=useState('');
 const [broadcastRole,setBroadcastRole]=useState('all');
 const [broadcastNotice,setBroadcastNotice]=useState('');
 const [broadcastBusy,setBroadcastBusy]=useState(false);
 useEffect(()=>{if(user.role==='admin'){setCanBroadcast(true);return;}supabase.from('school_staff_permissions').select('permissions').eq('user_id',user.id).maybeSingle().then(({data})=>setCanBroadcast(data?.permissions?.manage_notifications===true));},[user.id,user.role]);
 const broadcast=async(e:React.FormEvent)=>{e.preventDefault();setBroadcastBusy(true);const {data,error}=await supabase.functions.invoke('school-user-admin',{body:{action:'send_notification',title:broadcastTitle,message:broadcastBody,targetRole:broadcastRole}});setBroadcastNotice(error?.message||data?.error||(data?.success?'تم إرسال الإشعار إلى '+data.sent+' حساب.':'تعذر إرسال الإشعار.'));if(!error&&!data?.error){setBroadcastTitle('');setBroadcastBody('')}setBroadcastBusy(false)};
 const load=async()=>{const {data,error}=await supabase.from('notifications').select('id,title,body,notification_type,related_table,related_id,read_at,created_at').eq('user_id',user.id).order('created_at',{ascending:false}).limit(100);if(!error)setItems(data||[]);setLoading(false)};
 useEffect(()=>{load();const ch=supabase.channel('notifications-'+user.id).on('postgres_changes',{event:'INSERT',schema:'public',table:'notifications',filter:'user_id=eq.'+user.id},p=>setItems(prev=>[p.new,...prev]));ch.subscribe();return()=>{supabase.removeChannel(ch)}},[user.id]);
 const unread=items.filter(x=>!x.read_at).length;
 const mark=async(id:string)=>{const now=new Date().toISOString();await supabase.from('notifications').update({read_at:now}).eq('id',id).eq('user_id',user.id);setItems(p=>p.map(x=>x.id===id?{...x,read_at:now}:x))};
 const markAll=async()=>{const now=new Date().toISOString();await supabase.from('notifications').update({read_at:now}).eq('user_id',user.id).is('read_at',null);setItems(p=>p.map(x=>({...x,read_at:x.read_at||now})))};
 return <section dir="rtl" className="space-y-4"><div className="flex items-center justify-between gap-3"><div><h2 className="text-2xl font-black">مركز الإشعارات</h2><p className="mt-1 text-sm text-slate-500">إشعارات المحاضرات والرسائل والتحديثات الأكاديمية.</p></div><button onClick={markAll} disabled={!unread} className="rounded-xl border px-3 py-2 text-xs font-bold disabled:opacity-40"><CheckCheck className="ml-1 inline h-4 w-4"/>قراءة الكل ({unread})</button></div>
  {canBroadcast&&<form onSubmit={broadcast} className="space-y-3 rounded-2xl border bg-white p-4 dark:border-slate-700 dark:bg-slate-800"><h3 className="font-black">إرسال إشعار مدرسي</h3><div className="grid gap-2 sm:grid-cols-2"><input className={field} required minLength={3} maxLength={160} value={broadcastTitle} onChange={e=>setBroadcastTitle(e.target.value)} placeholder="عنوان الإشعار"/><select className={field} value={broadcastRole} onChange={e=>setBroadcastRole(e.target.value)}><option value="all">جميع الحسابات النشطة</option><option value="student">الطلاب</option><option value="teacher">المعلمون</option><option value="parent">أولياء الأمور</option></select></div><textarea className={field} required minLength={3} maxLength={3000} rows={3} value={broadcastBody} onChange={e=>setBroadcastBody(e.target.value)} placeholder="محتوى الإشعار..."/>{broadcastNotice&&<p className="text-xs text-indigo-600">{broadcastNotice}</p>}<button disabled={broadcastBusy} className={primary}>{broadcastBusy?'جارٍ الإرسال...':'إرسال الإشعار'}</button></form>}
  {loading?<p className="text-sm text-slate-400">جارٍ التحميل...</p>:items.length?items.map(x=><div key={x.id} className={`flex gap-3 rounded-2xl border p-4 ${x.read_at?'bg-white dark:bg-slate-800':'border-indigo-200 bg-indigo-50/70 dark:border-indigo-900 dark:bg-indigo-950/30'}`}><div className="rounded-xl bg-white p-2 text-indigo-600 dark:bg-slate-900"><Bell className="h-5 w-5"/></div><div className="min-w-0 flex-1"><div className="font-bold">{x.title}</div><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{x.body}</p><div className="mt-2 text-[10px] text-slate-400">{new Date(x.created_at).toLocaleString('ar')}</div></div>{!x.read_at&&<button onClick={()=>mark(x.id)} className="self-start rounded-lg p-2 text-indigo-600" title="تعليم كمقروء"><Check className="h-4 w-4"/></button>}</div>):<p className="rounded-2xl border bg-white p-8 text-center text-sm text-slate-400 dark:bg-slate-800">لا توجد إشعارات حتى الآن.</p>}
 </section>;
}

export function SchoolDirectory({user}:{user:User}) {
 const [query,setQuery]=useState('');
 const [schools,setSchools]=useState<any[]>([]);
 const [selected,setSelected]=useState<any>(null);
 const [subject,setSubject]=useState('');
 const [message,setMessage]=useState('');
 const [notice,setNotice]=useState('');
 const [busy,setBusy]=useState(false);
 const [inbox,setInbox]=useState<any[]>([]);
 const [replyId,setReplyId]=useState('');
 const [replyText,setReplyText]=useState('');
 const load=async()=>{const [{data,error},{data:profile}]=await Promise.all([supabase.rpc('search_school_directory',{p_query:query||null}),supabase.from('profiles').select('school_id').eq('id',user.id).single()]);if(error)setNotice(error.message);else setSchools((data||[]).filter((x:any)=>x.school_id!==profile?.school_id))};
 useEffect(()=>{load();if(user.role==='admin'){supabase.from('profiles').select('school_id').eq('id',user.id).single().then(async({data:p})=>{if(!p?.school_id)return;const {data}=await supabase.from('school_contact_requests').select('id,from_school_id,from_school_name,subject,message,status,response,created_at').eq('to_school_id',p.school_id).order('created_at',{ascending:false});setInbox(data||[])});}},[user.id]);
 const reply=async(id:string)=>{const {error}=await supabase.from('school_contact_requests').update({response:replyText,status:'replied',responded_by:user.id,responded_at:new Date().toISOString()}).eq('id',id);setNotice(error?.message||'تم حفظ رد المدرسة.');if(!error){setInbox(p=>p.map(x=>x.id===id?{...x,response:replyText,status:'replied'}:x));setReplyId('');setReplyText('')}};
 const send=async(e:React.FormEvent)=>{e.preventDefault();if(!selected)return;setBusy(true);const {data:profile}=await supabase.from('profiles').select('school_id').eq('id',user.id).single();const {error}=await supabase.from('school_contact_requests').insert({from_school_id:profile?.school_id,to_school_id:selected.school_id,sender_id:user.id,subject,message});setNotice(error?error.message:'تم إرسال طلب التواصل إلى إدارة المدرسة.');if(!error){setSubject('');setMessage('');setSelected(null)}setBusy(false)};
 return <section dir="rtl" className="space-y-4"><div><h2 className="text-2xl font-black">دليل المدارس والتواصل</h2><p className="mt-1 text-sm text-slate-500">اعثر على المدارس التي اختارت الظهور في الدليل، واطلع على إحصاءات عامة وتواصل مع مديرها.</p></div>
  <form onSubmit={e=>{e.preventDefault();load()}} className="flex gap-2"><input className={field} value={query} onChange={e=>setQuery(e.target.value)} placeholder="ابحث باسم المدرسة أو المدينة"/><button className={primary}><Search className="h-4 w-4"/></button></form>
  {notice&&<p className="rounded-xl bg-indigo-50 p-3 text-sm text-indigo-700">{notice}</p>}
  <div className="grid gap-3 md:grid-cols-2">{schools.map(s=><article key={s.school_id} className="rounded-2xl border bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800"><div className="flex items-center gap-3">{s.logo_path?<img src={s.logo_path} alt="شعار المدرسة" className="h-14 w-14 rounded-xl border bg-white object-contain p-1"/>:<div className="rounded-xl bg-indigo-50 p-3 text-indigo-700"><Building2 className="h-6 w-6"/></div>}<div><h3 className="font-black">{s.school_name}</h3><p className="text-xs text-slate-500">{s.city||s.address||'الموقع غير محدد'}</p></div></div><p className="mt-3 text-sm text-slate-600 dark:text-slate-300">{s.description||'لم تضف المدرسة نبذة تعريفية.'}</p><div className="mt-4 grid grid-cols-2 gap-2"><div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-900"><div className="text-xs text-slate-500">الفصول النشطة</div><div className="text-xl font-black">{s.class_count}</div></div><div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-900"><div className="text-xs text-slate-500">الطلاب النشطون</div><div className="text-xl font-black">{s.student_count}</div></div><div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-900"><div className="text-xs text-slate-500">متوسط النتائج المعتمدة</div><div className="text-xl font-black">{s.academic_average==null?'—':s.academic_average+'%'}</div></div><div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-900"><div className="text-xs text-slate-500">نسبة الحضور المسجلة</div><div className="text-xl font-black">{s.attendance_rate==null?'—':s.attendance_rate+'%'}</div></div></div>{s.website&&<a href={s.website} target="_blank" rel="noreferrer" className="mt-3 block text-xs text-indigo-600 underline">موقع المدرسة</a>}<button onClick={()=>setSelected(s)} className="mt-4 w-full rounded-xl border border-indigo-200 px-3 py-2 text-sm font-bold text-indigo-700">التواصل مع مدير المدرسة</button></article>)}</div>
  {!schools.length&&<p className="rounded-xl border bg-white p-6 text-center text-sm text-slate-400 dark:bg-slate-800">لا توجد مدارس معلنة في الدليل أو لا توجد نتائج مطابقة.</p>}
  {user.role==='admin'&&<section className="space-y-3 rounded-2xl border bg-white p-5 dark:border-slate-700 dark:bg-slate-800"><h3 className="text-lg font-black">رسائل المدارس الواردة</h3>{inbox.length?inbox.map(x=><article key={x.id} className="rounded-xl bg-slate-50 p-4 dark:bg-slate-900"><div className="flex justify-between gap-2"><div><div className="text-[10px] text-indigo-600">{x.from_school_name||"مدرسة أخرى"}</div><b>{x.subject}</b></div><span className="text-[10px] text-slate-500">{new Date(x.created_at).toLocaleString('ar')}</span></div><p className="mt-2 text-sm">{x.message}</p>{x.response?<div className="mt-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">رد المدرسة: {x.response}</div>:replyId===x.id?<div className="mt-3 space-y-2"><textarea className={field} rows={3} value={replyText} onChange={e=>setReplyText(e.target.value)} placeholder="اكتب رد مدير المدرسة"/><div className="flex gap-2"><button type="button" onClick={()=>reply(x.id)} className={primary}>إرسال الرد</button><button type="button" onClick={()=>setReplyId('')} className="rounded-xl border px-3 py-2 text-sm">إلغاء</button></div></div>:<button onClick={()=>setReplyId(x.id)} className="mt-3 rounded-xl border px-3 py-2 text-xs font-bold">الرد على المدرسة</button>}</article>):<p className="text-sm text-slate-400">لا توجد رسائل واردة من مدارس أخرى.</p>}</section>}
  {selected&&<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"><form onSubmit={send} className="w-full max-w-lg space-y-3 rounded-2xl bg-white p-5 shadow-xl dark:bg-slate-800"><div className="flex items-center justify-between"><h3 className="font-black">مراسلة مدير {selected.school_name}</h3><button type="button" onClick={()=>setSelected(null)}>✕</button></div><input className={field} required minLength={3} maxLength={160} value={subject} onChange={e=>setSubject(e.target.value)} placeholder="موضوع الرسالة"/><textarea className={field} required minLength={5} maxLength={5000} rows={5} value={message} onChange={e=>setMessage(e.target.value)} placeholder="اكتب رسالتك الرسمية..."/><button disabled={busy} className={primary}>{busy?'جارٍ الإرسال...':'إرسال إلى المدير'}</button></form></div>}
 </section>;
}

export function SchoolBrandingSettings({user}:{user:User}) {
 const [canEdit,setCanEdit]=useState(user.role==='admin');
 const [logoFile,setLogoFile]=useState<File|null>(null);
 const [values,setValues]=useState({name:user.schoolName,address:'',phone:'',email:'',logo:''});
 const [directory,setDirectory]=useState({listed:false,description:'',city:'',website:''});
 const [notice,setNotice]=useState('');
 const [busy,setBusy]=useState(false);
 useEffect(()=>{if(user.role==='admin'){setCanEdit(true)}else{supabase.from('school_staff_permissions').select('permissions').eq('user_id',user.id).maybeSingle().then(({data})=>setCanEdit(data?.permissions?.manage_school_profile===true))};(async()=>{const p=await supabase.from('profiles').select('school_id').eq('id',user.id).single();if(!p.data?.school_id)return;const s=await supabase.from('schools').select('name,address,phone,email,logo_path,city,website,public_description,is_listed').eq('id',p.data.school_id).single();if(s.data){setValues({name:s.data.name||'',address:s.data.address||'',phone:s.data.phone||'',email:s.data.email||'',logo:s.data.logo_path||''});setDirectory({listed:!!s.data.is_listed,description:s.data.public_description||'',city:s.data.city||'',website:s.data.website||''})}})()},[user.id]);
 const save=async()=>{setBusy(true);let logoPath=values.logo;if(logoFile){const p=await supabase.from('profiles').select('school_id').eq('id',user.id).single();if(!p.data?.school_id){setNotice('تعذر تحديد المدرسة.');setBusy(false);return}const safeName=logoFile.name.replace(/[^a-zA-Z0-9._-]/g,'_');const path=p.data.school_id+'/'+Date.now()+'-'+safeName;const upload=await supabase.storage.from('school-logos').upload(path,logoFile,{contentType:logoFile.type,upsert:true});if(upload.error){setNotice(upload.error.message);setBusy(false);return}logoPath=supabase.storage.from('school-logos').getPublicUrl(path).data.publicUrl}const {error}=await supabase.rpc('update_school_profile',{p_name:values.name,p_address:values.address,p_phone:values.phone,p_email:values.email,p_logo_path:logoPath});if(error){setNotice(error.message);setBusy(false);return}const {error:dirError}=await supabase.rpc('set_school_directory_visibility',{p_is_listed:directory.listed,p_description:directory.description,p_city:directory.city,p_website:directory.website});setNotice(dirError?dirError.message:'تم حفظ بيانات المدرسة وإعدادات ظهورها.');setValues(v=>({...v,logo:logoPath}));setLogoFile(null);setBusy(false)};
 if(!canEdit)return null;
 return <section dir="rtl" className="space-y-4 rounded-2xl border bg-white p-5 dark:border-slate-700 dark:bg-slate-800"><div><h3 className="text-xl font-black">هوية المدرسة وإعدادات الدليل</h3><p className="mt-1 text-sm text-slate-500">هذه الإعدادات متاحة لمدير المدرسة فقط.</p></div>
  <div className="grid gap-3 sm:grid-cols-2">{[['name','اسم المدرسة'],['address','العنوان'],['phone','الهاتف'],['email','البريد الرسمي'],['logo','رابط شعار المدرسة']].map(([key,label])=><label key={key} className="text-xs font-bold">{label}<input className={field+' mt-1'} value={(values as any)[key]} onChange={e=>setValues(v=>({...v,[key]:e.target.value}))}/></label>)}</div>
  <label className="block text-xs font-bold">رفع ملف شعار المدرسة (PNG / JPG / WEBP / SVG، حتى 5MB)<input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className={field+' mt-1'} onChange={e=>{const file=e.target.files?.[0]||null;if(file&&file.size>5*1024*1024){setNotice('حجم الشعار يجب ألا يتجاوز 5MB.');e.target.value='';return}setLogoFile(file)}}/></label>
  {logoFile&&<p className="text-xs text-slate-500">الملف المحدد: {logoFile.name}</p>}
  {values.logo&&<img src={values.logo} alt="شعار المدرسة" className="h-20 w-20 rounded-xl border object-contain p-2"/>}
  <div className="border-t pt-4 dark:border-slate-700"><label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" checked={directory.listed} onChange={e=>setDirectory(v=>({...v,listed:e.target.checked}))}/>إظهار المدرسة في دليل المدارس العام للمستخدمين المسجلين</label><div className="mt-3 grid gap-3 sm:grid-cols-2"><input className={field} placeholder="المدينة" value={directory.city} onChange={e=>setDirectory(v=>({...v,city:e.target.value}))}/><input className={field} placeholder="الموقع الإلكتروني" value={directory.website} onChange={e=>setDirectory(v=>({...v,website:e.target.value}))}/><textarea className={field+' sm:col-span-2'} rows={3} placeholder="نبذة عامة عن المدرسة" value={directory.description} onChange={e=>setDirectory(v=>({...v,description:e.target.value}))}/></div></div>
  {notice&&<p className="rounded-xl bg-indigo-50 p-3 text-sm text-indigo-700">{notice}</p>}<button disabled={busy||!canEdit} onClick={save} className={primary}>{busy?'جارٍ الحفظ...':'حفظ إعدادات المدرسة'}</button>
 </section>;
}

const delegatedOptions: [string,string][] = [
 ['manage_classes','إدارة الفصول والمقررات'],['manage_staff','إدارة الحسابات والدعوات'],
 ['manage_students','إدارة سجلات الطلاب'],['view_students','عرض بيانات الطلاب'],
 ['view_grades','عرض الدرجات'],['approve_grades','مراجعة واعتماد الدرجات'],
 ['view_attendance','عرض سجل الحضور'],['manage_attendance','تسجيل وتعديل الحضور'],
 ['manage_lessons','إدارة المحاضرات والروابط'],['manage_schedule','إدارة الجدول المدرسي'],['manage_announcements','إدارة الإعلانات'],
 ['manage_messages','إدارة المراسلات'],['manage_notifications','إرسال الإشعارات'],
 ['manage_school_profile','تعديل إعدادات المدرسة']
];
export function StaffAccessManager({user}:{user:User}) {
 const [members,setMembers]=useState<any[]>([]);
 const [grants,setGrants]=useState<Record<string,Record<string,boolean>>>({});
 const [busy,setBusy]=useState('');
 const [notice,setNotice]=useState('');
 const load=async()=>{
  const {data:self,error:selfError}=await supabase.from('profiles').select('school_id').eq('id',user.id).single();
  if(selfError||!self?.school_id){setNotice(selfError?.message||'تعذر تحديد المدرسة.');return}
  const [{data:g,error:grantError},{data:people,error}]=await Promise.all([
   supabase.from('school_staff_permissions').select('user_id,permissions').eq('school_id',self.school_id),
   supabase.from('profiles').select('id,full_name,role,is_active,is_suspended').eq('school_id',self.school_id).in('role',['teacher','vice_principal','secretary','academic_supervisor','registrar']).order('full_name')
  ]);
  if(error||grantError){setNotice(error?.message||grantError?.message||'تعذر تحميل صلاحيات الموظفين.');return}
  setMembers(people||[]);
  const map:Record<string,Record<string,boolean>>={};
  (g||[]).forEach((x:any)=>map[x.user_id]=x.permissions||{});
  setGrants(map);
 };
 useEffect(()=>{load()},[user.id]);
 const save=async(id:string)=>{
  setBusy(id);setNotice('');
  const {data,error}=await supabase.functions.invoke('school-user-admin',{body:{action:'set_permissions',userId:id,permissions:grants[id]||{}}});
  if(error||data?.error)setNotice(data?.error||error?.message||'تعذر حفظ الصلاحيات.');
  else setNotice('تم حفظ صلاحيات الحساب.');
  setBusy('');
 };
 return <section dir="rtl" className="space-y-4 rounded-2xl border bg-white p-5 dark:border-slate-700 dark:bg-slate-800">
  <div><h3 className="text-xl font-black">تفويض المهام والتحكم في الحسابات</h3><p className="mt-1 text-sm text-slate-500">حدد بدقة ما يمكن لكل موظف أو وكيل تنفيذه. لا تمنح هذه الإعدادات صلاحية مدير المدرسة.</p></div>
  {notice&&<p className="rounded-xl bg-indigo-50 p-3 text-sm text-indigo-700">{notice}</p>}
  {members.map(m=><article key={m.id} className="rounded-2xl border p-4 dark:border-slate-700">
   <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><div className="font-black">{m.full_name}</div><div className="text-xs text-slate-500">{m.role} · {m.is_active&&!m.is_suspended?'نشط':'موقوف'}</div></div><button disabled={busy===m.id} onClick={()=>save(m.id)} className={primary}>{busy===m.id?'حفظ...':'حفظ الصلاحيات'}</button></div>
   <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{delegatedOptions.map(([key,label])=><label key={key} className="flex items-center gap-2 rounded-lg bg-slate-50 p-2 text-xs dark:bg-slate-900"><input type="checkbox" checked={!!grants[m.id]?.[key]} onChange={e=>setGrants(p=>({...p,[m.id]:{...(p[m.id]||{}),[key]:e.target.checked}}))}/>{label}</label>)}</div>
  </article>)}
  {!members.length&&<p className="text-sm text-slate-400">لا توجد حسابات موظفين لتفويضها.</p>}
 </section>;
}

export function LessonCenter({user}:{user:User}) {
 const [canCreate,setCanCreate]=useState(user.role==='admin'||user.role==='teacher');
 const [classes,setClasses]=useState<any[]>([]);
 const [subjects,setSubjects]=useState<any[]>([]);
 const [lessons,setLessons]=useState<any[]>([]);
 const [classId,setClassId]=useState('');
 const [subjectId,setSubjectId]=useState('');
 const [title,setTitle]=useState('');
 const [description,setDescription]=useState('');
 const [url,setUrl]=useState('');
 const [publish,setPublish]=useState(true);
 const [notice,setNotice]=useState('');
 const [busy,setBusy]=useState(false);
 const [schoolId,setSchoolId]=useState('');
 const teacher=user.role==='teacher';
 const student=user.role==='student';
 const load=async()=>{
  const p=await supabase.from('profiles').select('school_id').eq('id',user.id).single();
  const sid=p.data?.school_id;if(!sid)return;setSchoolId(sid);
  let classRows:any[]=[];
  if(student){const {data}=await supabase.from('class_enrollments').select('class_id,class:classes(id,name,grade_level)').eq('student_id',user.id);classRows=(data||[]).map((x:any)=>x.class).filter(Boolean)}
  else if(teacher){const {data}=await supabase.from('teacher_assignments').select('class_id,subject_id,class:classes(id,name,grade_level),subject:subjects(id,name)').eq('teacher_id',user.id);classRows=Array.from(new Map((data||[]).map((x:any)=>[x.class_id,x.class])).values()).filter(Boolean);setSubjects(Array.from(new Map((data||[]).map((x:any)=>[x.subject_id,x.subject])).values()).filter(Boolean))}
  else {const [cl,su]=await Promise.all([supabase.from('classes').select('id,name,grade_level').eq('school_id',sid).eq('is_active',true),supabase.from('subjects').select('id,name').eq('school_id',sid)]);classRows=cl.data||[];setSubjects(su.data||[])}
  setClasses(classRows);
  const ids=classRows.map(x=>x.id).filter(Boolean);
  if(ids.length){let q=supabase.from('lessons').select('id,title,description,content_type,external_url,class_id,subject_id,teacher_id,is_published,published_at,created_at,class:classes(name),subject:subjects(name),teacher:profiles!lessons_teacher_id_fkey(full_name)').in('class_id',ids).order('created_at',{ascending:false});if(teacher)q=q.eq('teacher_id',user.id);const {data}=await q;setLessons(data||[])}else setLessons([]);
 };
 useEffect(()=>{load();if(user.role!=='admin'&&user.role!=='teacher')supabase.from('school_staff_permissions').select('permissions').eq('user_id',user.id).maybeSingle().then(({data})=>setCanCreate(data?.permissions?.manage_lessons===true));},[user.id,user.role]);
 const save=async(e:React.FormEvent)=>{
  e.preventDefault();setBusy(true);setNotice('');
  if(!/^https?:\/\//i.test(url)){setNotice('أدخل رابطاً يبدأ بـ https:// أو http://');setBusy(false);return}
  const {error}=await supabase.from('lessons').insert({school_id:schoolId,class_id:classId,subject_id:subjectId||null,teacher_id:user.id,title,description,content_type:'link',external_url:url,is_published:publish,published_at:publish?new Date().toISOString():null});
  setNotice(error?error.message:'تم حفظ المحاضرة. '+(publish?'أصبحت ظاهرة لطلاب الفصل وأُرسل إشعار لهم.':'حُفظت كمسودة غير منشورة.'));
  if(!error){setTitle('');setDescription('');setUrl('');await load()}
  setBusy(false);
 };
 return <section dir="rtl" className="space-y-4">
  <div><h2 className="text-2xl font-black">{student?'محاضراتي وروابط الدروس':'إدارة المحاضرات والروابط'}</h2><p className="mt-1 text-sm text-slate-500">المحاضرات المنشورة تظهر فقط للطلاب المسجلين في الفصل المرتبط بها.</p></div>
  {notice&&<p className="rounded-xl bg-indigo-50 p-3 text-sm text-indigo-700">{notice}</p>}
  {canCreate&&<form onSubmit={save} className="grid gap-3 rounded-2xl border bg-white p-5 dark:border-slate-700 dark:bg-slate-800 md:grid-cols-2">
   <h3 className="font-black md:col-span-2">إضافة رابط محاضرة أو لقاء مباشر</h3>
   <input className={field} required value={title} onChange={e=>setTitle(e.target.value)} placeholder="عنوان المحاضرة"/>
   <select className={field} required value={classId} onChange={e=>setClassId(e.target.value)}><option value="">اختر الفصل</option>{classes.map(x=><option key={x.id} value={x.id}>{x.name} · {x.grade_level||''}</option>)}</select>
   <select className={field} value={subjectId} onChange={e=>setSubjectId(e.target.value)}><option value="">اختر المقرر (اختياري)</option>{subjects.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select>
   <input className={field} required type="url" value={url} onChange={e=>setUrl(e.target.value)} placeholder="رابط المحاضرة / Zoom / Meet / فيديو"/>
   <textarea className={field+' md:col-span-2'} rows={2} value={description} onChange={e=>setDescription(e.target.value)} placeholder="وصف مختصر أو تعليمات للطلاب"/>
   <label className="flex items-center gap-2 text-sm font-bold md:col-span-2"><input type="checkbox" checked={publish} onChange={e=>setPublish(e.target.checked)}/>نشر المحاضرة الآن وإشعار طلاب الفصل</label>
   <button disabled={busy||!classId} className={primary+' md:col-span-2'}>{busy?'جارٍ الحفظ...':'حفظ المحاضرة'}</button>
  </form>}
  <div className="grid gap-3 md:grid-cols-2">{lessons.map(x=><article key={x.id} className="rounded-2xl border bg-white p-5 dark:border-slate-700 dark:bg-slate-800"><div className="flex items-start justify-between gap-2"><div><h3 className="font-black">{x.title}</h3><p className="mt-1 text-xs text-slate-500">{x.subject?.name||'مقرر'} · {x.class?.name||'فصل'}</p></div><span className={`rounded-full px-2 py-1 text-[10px] font-bold ${x.is_published?'bg-emerald-100 text-emerald-700':'bg-amber-100 text-amber-700'}`}>{x.is_published?'منشورة':'مسودة'}</span></div>{x.description&&<p className="mt-3 text-sm text-slate-600 dark:text-slate-300">{x.description}</p>}{x.teacher?.full_name&&<p className="mt-2 text-xs text-slate-500">المعلم: {x.teacher.full_name}</p>}{x.is_published&&x.external_url&&<a href={x.external_url} target="_blank" rel="noreferrer" className="mt-4 inline-flex rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white">فتح المحاضرة</a>}</article>)}</div>
  {!lessons.length&&<p className="rounded-2xl border bg-white p-8 text-center text-sm text-slate-400 dark:bg-slate-800">{student?'لا توجد محاضرات منشورة لفصولك حالياً.':'لا توجد محاضرات مسجلة بعد.'}</p>}
 </section>;
}

export function AccountProfileSettings({user}:{user:User}) {
 const [profile,setProfile]=useState({fullName:'',phone:'',avatar:'',grade:'',track:''});
 const [notice,setNotice]=useState('');
 const [busy,setBusy]=useState(false);
 useEffect(()=>{supabase.from('profiles').select('full_name,phone,avatar_path,grade_level,academic_track').eq('id',user.id).single().then(({data})=>{if(data)setProfile({fullName:data.full_name||'',phone:data.phone||'',avatar:data.avatar_path||'',grade:data.grade_level||'',track:data.academic_track||''})})},[user.id]);
 const save=async(e:React.FormEvent)=>{e.preventDefault();setBusy(true);const {error}=await supabase.rpc('update_own_profile',{p_full_name:profile.fullName,p_phone:profile.phone,p_avatar_path:profile.avatar});setNotice(error?.message||'تم تحديث بيانات حسابك.');setBusy(false)};
 return <form dir="rtl" onSubmit={save} className="space-y-4 rounded-2xl border bg-white p-5 dark:border-slate-700 dark:bg-slate-800"><div><h3 className="text-lg font-black">تخصيص الحساب الشخصي</h3><p className="mt-1 text-sm text-slate-500">يمكنك تعديل بياناتك الشخصية دون تغيير دورك أو صلاحياتك.</p></div>
  {profile.avatar&&<img src={profile.avatar} alt="الصورة الشخصية" className="h-16 w-16 rounded-full border object-cover"/>}
  <div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-bold">الاسم الكامل<input className={field+' mt-1'} required minLength={3} value={profile.fullName} onChange={e=>setProfile(p=>({...p,fullName:e.target.value}))}/></label><label className="text-xs font-bold">رقم الهاتف<input className={field+' mt-1'} value={profile.phone} onChange={e=>setProfile(p=>({...p,phone:e.target.value}))}/></label><label className="text-xs font-bold sm:col-span-2">رابط الصورة الشخصية<input className={field+' mt-1'} type="url" value={profile.avatar} onChange={e=>setProfile(p=>({...p,avatar:e.target.value}))} placeholder="https://..."/></label>
  {user.role==='student'&&<p className="text-xs text-slate-500 sm:col-span-2">يتم تحديد الصف والمسار الدراسي من إدارة المدرسة لضمان دقة السجل الأكاديمي.</p>}</div>
  {notice&&<p className="rounded-xl bg-indigo-50 p-3 text-sm text-indigo-700">{notice}</p>}<button disabled={busy} className={primary}>{busy?'جارٍ الحفظ...':'حفظ بيانات الحساب'}</button>
 </form>;
}
