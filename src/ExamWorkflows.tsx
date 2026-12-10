import React, { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import { supabase } from './lib/supabase';
import { FileUp, Sparkles, Save, Send, Clock3, ShieldCheck, RefreshCw, ClipboardCheck, BookOpen, AlertCircle } from 'lucide-react';

type AppUser = { id: string; name: string; role: string; schoolName: string };
type GeneratedQuestion = { questionText: string; options: string[]; correctIndex: number; explanation: string; points?: number; timeLimitSeconds?: number | null };
type QuizRow = { id: string; title: string; status: string; question_count: number; duration_minutes: number; created_at: string; subject_id?: string | null; class_id?: string | null; difficulty?: string; ai_generated?: boolean };
type ReviewRow = { id: string; student_id: string; quiz_id: string; score: number | null; auto_score: number | null; reviewed_score: number | null; status: string; review_status: string; submitted_at: string | null; quiz_title?: string; student_name?: string };

const panel = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800';
const field = 'w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900';

export function TeacherExamStudio({ user }: { user: AppUser }) {
  const [schoolId, setSchoolId] = useState('');
  const [subjects, setSubjects] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [teacherAssignments, setTeacherAssignments] = useState<any[]>([]);
  const [subjectId, setSubjectId] = useState('');
  const [classId, setClassId] = useState('');
  const [topic, setTopic] = useState('');
  const [difficulty, setDifficulty] = useState('متوسط');
  const [count, setCount] = useState(10);
  const [duration, setDuration] = useState(30);
  const [availableFrom,setAvailableFrom]=useState('');
  const [availableUntil,setAvailableUntil]=useState('');
  const [sourceText, setSourceText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [draft, setDraft] = useState<{ title: string; questions: GeneratedQuestion[] } | null>(null);
  const [editingQuizId, setEditingQuizId] = useState<string | null>(null);
  const [draftGeneratedByAI, setDraftGeneratedByAI] = useState(false);
  const [quizzes, setQuizzes] = useState<QuizRow[]>([]);
  const [reviews, setReviews] = useState<ReviewRow[]>([]);
  const [studentNames, setStudentNames] = useState<Record<string,string>>({});
  const [reviewScores, setReviewScores] = useState<Record<string,string>>({});
  const [reviewNotes, setReviewNotes] = useState<Record<string,string>>({});
  const [attemptDetails, setAttemptDetails] = useState<Record<string,any[]>>({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [tab, setTab] = useState<'create'|'review'|'library'>(user.role==='academic_supervisor'?'review':'create');

  const loadData = useCallback(async () => {
    const { data: profile } = await supabase.from('profiles').select('school_id').eq('id', user.id).single();
    if (!profile?.school_id) return;
    setSchoolId(profile.school_id);
    let quizQuery=supabase.from('quizzes').select('id,title,status,question_count,duration_minutes,created_at,subject_id,class_id,difficulty,ai_generated').eq('school_id',profile.school_id).order('created_at',{ascending:false});
    if(user.role==='teacher') quizQuery=quizQuery.eq('created_by',user.id);
    const [s,c,q,assignments] = await Promise.all([
      supabase.from('subjects').select('id,name').eq('school_id',profile.school_id).order('name'),
      supabase.from('classes').select('id,name,grade_level').eq('school_id',profile.school_id).eq('is_active',true).order('grade_level'),
      quizQuery,
      user.role==='teacher' ? supabase.from('teacher_assignments').select('class_id,subject_id').eq('school_id',profile.school_id).eq('teacher_id',user.id) : Promise.resolve({data:[],error:null})
    ]);
    setTeacherAssignments(assignments.data||[]);
    setSubjects(user.role==='teacher'?(s.data||[]).filter((x:any)=>(assignments.data||[]).some((a:any)=>a.subject_id===x.id)):(s.data||[]));
    setClasses(user.role==='teacher'?(c.data||[]).filter((x:any)=>(assignments.data||[]).some((a:any)=>a.class_id===x.id)):(c.data||[]));
    setQuizzes(q.data || []);
    const quizIds=(q.data||[]).map((x:any)=>x.id);
    if (quizIds.length) {
      const { data: attempts } = await supabase.rpc('get_quiz_review_queue',{p_quiz_ids:quizIds});
      const normalized=(attempts||[]).map((a:any)=>({id:a.attempt_id,student_id:a.student_id,student_name:a.student_name,quiz_id:a.quiz_id,quiz_title:a.quiz_title,score:a.score,auto_score:a.auto_score,reviewed_score:a.reviewed_score,status:a.status,review_status:a.review_status,submitted_at:a.submitted_at}));
      setReviews(normalized);
      setStudentNames(Object.fromEntries(normalized.map((a:any)=>[a.student_id,a.student_name])));
    } else { setReviews([]); }
  },[user.id,user.role]);

  useEffect(()=>{loadData();},[loadData]);

  const generate = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setNotice('');
    try {
      const {data:{session}}=await supabase.auth.getSession();
      if(!session?.access_token) throw new Error('انتهت جلسة الدخول. سجّل الدخول مجدداً.');
      let pdfBase64='';
      if(file){
        if(file.type!=='application/pdf') throw new Error('ارفع ملف PDF فقط حالياً.');
        if(file.size>16*1024*1024) throw new Error('حجم PDF يتجاوز 16 ميغابايت.');
        pdfBase64=await new Promise<string>((resolve,reject)=>{
          const reader=new FileReader();
          reader.onload=()=>resolve(String(reader.result||'').split(',')[1]||'');
          reader.onerror=()=>reject(new Error('تعذر قراءة الملف.'));
          reader.readAsDataURL(file);
        });
      }
      if(!subjectId||!classId)throw new Error('حدد المقرر والفصل أولاً لتوليد اختبار مرتبط بالمادة الصحيحة.');
      const response=await fetch('/api/ai/generate-quiz',{
        method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${session.access_token}`},
        body:JSON.stringify({topic,sourceText,pdfBase64,fileName:file?.name,grade:classes.find(c=>c.id===classId)?.grade_level,subjectName:subjects.find(s=>s.id===subjectId)?.name,classId,subjectId,difficulty,count})
      });
      const data=await response.json();
      if(!response.ok||!data.success) throw new Error(data.error||'تعذر إنشاء الاختبار.');
      setDraftGeneratedByAI(true);
      setDraft({title:data.quiz.quizTitle,questions:data.quiz.questions.map((q:GeneratedQuestion)=>({...q,options:q.options.slice(0,4),points:1,timeLimitSeconds:null}))});
      setNotice(`أنشأ الذكاء الاصطناعي ${data.quiz.questions.length} سؤالاً. راجع كل سؤال والإجابة النموذجية قبل الحفظ والنشر.`);
    } catch(err:any){setNotice(err.message||'حدث خطأ أثناء التوليد.');}
    finally{setBusy(false);}
  };

  const updateQuestion=(index:number,patch:Partial<GeneratedQuestion>)=>{
    setDraft(old=>old?({...old,questions:old.questions.map((q,i)=>i===index?({...q,...patch}):q)}):old);
  };
  const updateOption=(qi:number,oi:number,value:string)=>{
    if(!draft)return;
    const q=draft.questions[qi];const options=[...q.options];options[oi]=value;
    updateQuestion(qi,{options});
  };
  const addQuestion=()=>setDraft(old=>old?({...old,questions:[...old.questions,{questionText:'',options:['','','',''],correctIndex:0,explanation:'',points:1,timeLimitSeconds:null}]}):old);
  const removeQuestion=(index:number)=>setDraft(old=>old?({...old,questions:old.questions.filter((_,i)=>i!==index)}):old);
  const startManualDraft=()=>{setEditingQuizId(null);setDraftGeneratedByAI(false);setDraft({title:topic||'اختبار جديد',questions:Array.from({length:5},()=>({questionText:'',options:['','','',''],correctIndex:0,explanation:'',points:1,timeLimitSeconds:null}))});setNotice('أكمل الأسئلة وحدد الإجابة الصحيحة ثم احفظ الاختبار كمسودة أو انشره بعد المراجعة.');};

  const saveDraft=async(publish:boolean)=>{
    if(!draft||!schoolId)return;
    if(!classId||!subjectId){setNotice('اختر الفصل والمقرر قبل حفظ الاختبار حتى يصل إلى طلابه فقط.');return;}
    setBusy(true);setNotice('');
    try{
      if(availableFrom&&availableUntil&&new Date(availableUntil)<=new Date(availableFrom))throw new Error('وقت انتهاء الاختبار يجب أن يكون بعد وقت بدايته.');
      if(draft.questions.some(q=>!q.questionText.trim()||q.options.length!==4||q.options.some(o=>!o.trim())||q.correctIndex<0||q.correctIndex>3)) throw new Error('راجع الأسئلة: يجب أن يحتوي كل سؤال على أربعة خيارات وإجابة صحيحة واحدة.');
      let sourcePath:string|null=null;
      if(file){
        const safeName=file.name.replace(/[^\w.\-\u0600-\u06FF]/g,'_');
        sourcePath=`${schoolId}/${user.id}/${Date.now()}_${safeName}`;
        const {error:uploadError}=await supabase.storage.from('exam-source-files').upload(sourcePath,file,{contentType:'application/pdf',upsert:false});
        if(uploadError) throw uploadError;
      }
      let quizId=editingQuizId;
      if(quizId){
        const {error:updateError}=await supabase.from('quizzes').update({
          title:draft.title,description:topic||null,subject_id:subjectId,class_id:classId,difficulty,
          duration_minutes:duration,available_from:availableFrom?new Date(availableFrom).toISOString():null,available_until:availableUntil?new Date(availableUntil).toISOString():null,question_count:draft.questions.length,
          ...(sourcePath?{source_file_path:sourcePath}:{})
        }).eq('id',quizId).eq('created_by',user.id).eq('status','draft');
        if(updateError)throw updateError;
        const {error:deleteError}=await supabase.from('quiz_questions').delete().eq('quiz_id',quizId);
        if(deleteError)throw deleteError;
      }else{
        const {data:quiz,error}=await supabase.from('quizzes').insert({
          school_id:schoolId,created_by:user.id,title:draft.title,description:topic||null,
          subject_id:subjectId,class_id:classId,difficulty,duration_minutes:duration,
          available_from:availableFrom?new Date(availableFrom).toISOString():null,available_until:availableUntil?new Date(availableUntil).toISOString():null,
          status:'draft',ai_generated:draftGeneratedByAI,source_file_path:sourcePath,question_count:draft.questions.length
        }).select('id').single();
        if(error||!quiz)throw error||new Error('تعذر حفظ الاختبار.');
        quizId=quiz.id;
      }
      for(let i=0;i<draft.questions.length;i++){
        const q=draft.questions[i];
        const {data:question,error:questionError}=await supabase.from('quiz_questions').insert({
          quiz_id:quizId,question_text:q.questionText,question_type:'single_choice',
          options:q.options,points:q.points||1,time_limit_seconds:q.timeLimitSeconds||null,sort_order:i+1,explanation:null
        }).select('id').single();
        if(questionError||!question)throw questionError||new Error('تعذر حفظ أحد الأسئلة.');
        const {error:keyError}=await supabase.from('quiz_answer_keys').insert({
          question_id:question.id,correct_option_index:q.correctIndex,rationale:q.explanation||null,updated_at:new Date().toISOString()
        });
        if(keyError)throw keyError;
      }
      if(publish){
        const {error:publishError}=await supabase.from('quizzes').update({status:'published',approved_by:user.id,approved_at:new Date().toISOString()}).eq('id',quizId).eq('created_by',user.id);
        if(publishError)throw publishError;
      }
      setDraft(null);setEditingQuizId(null);setFile(null);setSourceText('');setTopic('');
      setNotice(publish?'تم حفظ الاختبار واعتماده ونشره للطلاب.':'تم حفظ الاختبار كمسودة. لن يظهر للطلاب حتى تعتمد نشره.');
      await loadData();
    }catch(err:any){setNotice(err.message||'تعذر حفظ الاختبار.');}
    finally{setBusy(false);}
  };

  const toggleAttemptDetails=async(a:ReviewRow)=>{
    if(attemptDetails[a.id]){setAttemptDetails(v=>{const n={...v};delete n[a.id];return n;});return;}
    setBusy(true);
    try{
      const {data:qs,error:qe}=await supabase.from('quiz_questions').select('id,question_text,options,sort_order').eq('quiz_id',a.quiz_id).order('sort_order');
      if(qe)throw qe;
      const ids=(qs||[]).map((q:any)=>q.id);
      const [answers,keys]=await Promise.all([
        supabase.from('quiz_responses').select('question_id,selected_option_index,is_correct,points_awarded').eq('attempt_id',a.id),
        supabase.from('quiz_answer_keys').select('question_id,correct_option_index,rationale').in('question_id',ids)
      ]);
      if(answers.error)throw answers.error;if(keys.error)throw keys.error;
      const responseMap=Object.fromEntries((answers.data||[]).map((x:any)=>[x.question_id,x]));
      const keyMap=Object.fromEntries((keys.data||[]).map((x:any)=>[x.question_id,x]));
      setAttemptDetails(v=>({...v,[a.id]:(qs||[]).map((q:any)=>({...q,response:responseMap[q.id],key:keyMap[q.id]}))}));
    }catch(err:any){setNotice(err.message||'تعذر تحميل إجابات الطالب.');}
    finally{setBusy(false);}
  };

  const editDraft=async(q:QuizRow)=>{
    setBusy(true);setNotice('');
    try{
      const [quizResult,questionResult]=await Promise.all([
        supabase.from('quizzes').select('id,title,description,subject_id,class_id,difficulty,duration_minutes,available_from,available_until').eq('id',q.id).single(),
        supabase.from('quiz_questions').select('id,question_text,options,points,time_limit_seconds,sort_order').eq('quiz_id',q.id).order('sort_order')
      ]);
      if(quizResult.error)throw quizResult.error;if(questionResult.error)throw questionResult.error;
      const ids=(questionResult.data||[]).map((x:any)=>x.id);
      const {data:keys,error:keyError}=await supabase.from('quiz_answer_keys').select('question_id,correct_option_index,rationale').in('question_id',ids);
      if(keyError)throw keyError;
      const keyMap=Object.fromEntries((keys||[]).map((x:any)=>[x.question_id,x]));
      setDraftGeneratedByAI(Boolean(q.ai_generated));
      setDraft({title:quizResult.data.title,questions:(questionResult.data||[]).map((x:any)=>({questionText:x.question_text,options:x.options,points:x.points,timeLimitSeconds:x.time_limit_seconds??null,correctIndex:keyMap[x.id]?.correct_option_index??0,explanation:keyMap[x.id]?.rationale||''}))});
      setEditingQuizId(q.id);setTopic(quizResult.data.description||'');setSubjectId(quizResult.data.subject_id||'');setClassId(quizResult.data.class_id||'');
      setDifficulty(quizResult.data.difficulty||'متوسط');setDuration(quizResult.data.duration_minutes||30);setAvailableFrom(quizResult.data.available_from?new Date(quizResult.data.available_from).toISOString().slice(0,16):'');setAvailableUntil(quizResult.data.available_until?new Date(quizResult.data.available_until).toISOString().slice(0,16):'');setFile(null);setTab('create');
    }catch(err:any){setNotice(err.message||'تعذر فتح مسودة الاختبار.');}
    finally{setBusy(false);}
  };

  const approveAttempt=async(a:ReviewRow)=>{
    setBusy(true);setNotice('');
    try{
      const finalScore=Number(reviewScores[a.id]??a.auto_score??a.score??0);
      if(!Number.isFinite(finalScore)||finalScore<0||finalScore>100)throw new Error('أدخل درجة نهائية بين صفر و100.');
      const {error}=await supabase.rpc('review_quiz_attempt',{p_attempt_id:a.id,p_final_score:finalScore,p_feedback:reviewNotes[a.id]||null});
      if(error)throw error;
      setNotice('تم اعتماد النتيجة وتسجيلها في سجل الطالب وإرسال إشعار له.');
      await loadData();
    }catch(err:any){setNotice(err.message||'تعذر اعتماد النتيجة.');}
    finally{setBusy(false);}
  };

  const totalDraftPoints=draft?.questions.reduce((sum,q)=>sum+(Number(q.points)||0),0)||0;

  return <div className="space-y-5" dir="rtl">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-xl font-black">مركز الاختبارات الذكية</h2><p className="mt-1 text-sm text-slate-500">إنشاء من ملفات PDF، مراجعة الأسئلة، نشر الاختبار، واعتماد درجات الطلاب.</p></div>
      <div className="flex gap-2">
        {user.role!=='academic_supervisor'&&<button onClick={()=>setTab('create')} className={`rounded-xl px-4 py-2 text-sm font-bold ${tab==='create'?'bg-indigo-600 text-white':'bg-white text-slate-600 border'}`}>إنشاء اختبار</button>}
        <button onClick={()=>setTab('review')} className={`rounded-xl px-4 py-2 text-sm font-bold ${tab==='review'?'bg-indigo-600 text-white':'bg-white text-slate-600 border'}`}>مراجعة النتائج ({reviews.filter(r=>r.review_status!=='approved').length})</button>
        <button onClick={()=>setTab('library')} className={`rounded-xl px-4 py-2 text-sm font-bold ${tab==='library'?'bg-indigo-600 text-white':'bg-white text-slate-600 border'}`}>اختباراتي ({quizzes.length})</button>
      </div>
    </div>
    {notice&&<div className="rounded-xl border border-indigo-100 bg-indigo-50 p-3 text-sm text-indigo-900">{notice}</div>}
    {tab==='create'&&user.role!=='academic_supervisor'&&<div className={panel}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2"><Sparkles className="h-5 w-5 text-indigo-600"/><h3 className="font-black">إنشاء اختبار بمساعدة الذكاء الاصطناعي</h3></div><button type="button" onClick={startManualDraft} className="rounded-xl border border-indigo-200 px-3 py-2 text-xs font-bold text-indigo-700">إنشاء اختبار يدوي</button></div>
      <form onSubmit={generate} className="grid gap-4 md:grid-cols-2">
        <label className="text-sm font-bold">عنوان الدرس أو الموضوع<input className={field+' mt-1'} value={topic} onChange={e=>setTopic(e.target.value)} placeholder="مثال: قوانين نيوتن للحركة"/></label>
        <label className="text-sm font-bold">المقرر<select className={field+' mt-1'} value={subjectId} onChange={e=>setSubjectId(e.target.value)}><option value="">اختر المقرر</option>{subjects.filter(s=>user.role!=='teacher'||!classId||teacherAssignments.some(a=>a.class_id===classId&&a.subject_id===s.id)).map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <label className="text-sm font-bold">الفصل<select className={field+' mt-1'} value={classId} onChange={e=>{setClassId(e.target.value);if(user.role==='teacher')setSubjectId('');}}><option value="">اختر الفصل</option>{classes.map(c=><option key={c.id} value={c.id}>{c.name} - {c.grade_level}</option>)}</select></label>
        <label className="text-sm font-bold">مستوى الصعوبة<select className={field+' mt-1'} value={difficulty} onChange={e=>setDifficulty(e.target.value)}><option>سهل</option><option>متوسط</option><option>متقدم</option></select></label>
        <label className="text-sm font-bold">عدد الأسئلة<input type="number" min={1} max={50} className={field+' mt-1'} value={count} onChange={e=>setCount(Number(e.target.value))}/></label>
        <label className="text-sm font-bold">مدة الاختبار بالدقائق<input type="number" min={1} max={300} className={field+' mt-1'} value={duration} onChange={e=>setDuration(Number(e.target.value))}/></label>
        <label className="text-sm font-bold">بداية إتاحة الاختبار<input type="datetime-local" className={field+' mt-1'} value={availableFrom} onChange={e=>setAvailableFrom(e.target.value)}/><span className="mt-1 block text-[11px] font-normal text-slate-500">اتركه فارغاً ليكون متاحاً فور النشر.</span></label>
        <label className="text-sm font-bold">نهاية إتاحة الاختبار<input type="datetime-local" className={field+' mt-1'} value={availableUntil} onChange={e=>setAvailableUntil(e.target.value)}/><span className="mt-1 block text-[11px] font-normal text-slate-500">بعد هذا الوقت لن يستطيع الطالب بدء الاختبار.</span></label>

        <label className="md:col-span-2 rounded-xl border-2 border-dashed border-indigo-200 bg-indigo-50/50 p-4 text-sm font-bold">
          <span className="mb-2 flex items-center gap-2"><FileUp className="h-5 w-5 text-indigo-600"/>ملف PDF للمصدر (حتى 16 ميغابايت)</span>
          <input type="file" accept="application/pdf,.pdf" onChange={e=>setFile(e.target.files?.[0]||null)} className="block w-full text-sm"/>
          {file&&<span className="mt-2 block text-xs text-slate-600">{file.name} • {(file.size/1024/1024).toFixed(2)} MB</span>}
        </label>
        <label className="md:col-span-2 text-sm font-bold">محتوى إضافي أو أهداف تعليمية<textarea rows={4} className={field+' mt-1'} value={sourceText} onChange={e=>setSourceText(e.target.value)} placeholder="يمكن إضافة نص الدرس أو توجيهات خاصة للأسئلة..."/></label>
        <button disabled={busy} className="md:col-span-2 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-indigo-700 to-blue-600 px-5 py-3 font-bold text-white disabled:opacity-60"><Sparkles className="h-5 w-5"/>{busy?'جارٍ تحليل المصدر وإنشاء الأسئلة...':'إنشاء مسودة الاختبار بالذكاء الاصطناعي'}</button>
      </form>
    </div>}
    {tab==='create'&&user.role!=='academic_supervisor'&&draft&&<div className={panel}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-black">{editingQuizId?'تحرير مسودة الاختبار':'مراجعة المسودة قبل النشر'}</h3><p className="text-xs text-slate-500">تحقق من صحة كل سؤال والإجابة والتفسير. مفاتيح الإجابة مخفية عن الطلاب. مجموع درجات الاختبار: <b>{totalDraftPoints}</b></p></div><span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">مسودة غير منشورة</span></div>
      <label className="mb-4 block text-sm font-bold">عنوان الاختبار<input className={field+' mt-1'} value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
      <button type="button" onClick={addQuestion} className="mb-4 rounded-xl border border-indigo-200 px-3 py-2 text-xs font-bold text-indigo-700">+ إضافة سؤال</button>
      <div className="space-y-4">{draft.questions.map((q,i)=><div key={i} className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><b>السؤال {i+1}</b><div className="flex items-center gap-2"><label className="text-xs text-slate-500">الدرجة <input type="number" min="0.25" max="100" step="0.25" className="w-20 rounded-lg border px-2 py-1 text-xs" value={q.points||1} onChange={e=>updateQuestion(i,{points:Number(e.target.value)})}/></label><label className="text-xs text-slate-500">وقت السؤال (ثانية، اختياري) <input type="number" min="5" max="3600" step="5" placeholder="بدون حد" className="w-24 rounded-lg border px-2 py-1 text-xs" value={q.timeLimitSeconds??''} onChange={e=>updateQuestion(i,{timeLimitSeconds:e.target.value?Number(e.target.value):null})}/></label><button type="button" onClick={()=>removeQuestion(i)} className="rounded-lg px-2 py-1 text-xs font-bold text-rose-600">حذف السؤال</button></div></div>
        <textarea rows={2} className={field+' mb-3'} value={q.questionText} onChange={e=>updateQuestion(i,{questionText:e.target.value})}/>
        <div className="grid gap-2 sm:grid-cols-2">{q.options.map((o,j)=><label key={j} className={`flex items-center gap-2 rounded-lg border p-2 text-sm ${q.correctIndex===j?'border-emerald-400 bg-emerald-50 dark:bg-emerald-900/20':'border-slate-200'}`}><input type="radio" name={`correct-${i}`} checked={q.correctIndex===j} onChange={()=>updateQuestion(i,{correctIndex:j})}/><span className="text-xs font-bold">{String.fromCharCode(65+j)}</span><input className="min-w-0 flex-1 bg-transparent outline-none" value={o} onChange={e=>updateOption(i,j,e.target.value)}/></label>)}</div>
        <label className="mt-3 block text-xs font-bold text-slate-600">تفسير الإجابة الصحيحة<textarea rows={2} className={field+' mt-1'} value={q.explanation||''} onChange={e=>updateQuestion(i,{explanation:e.target.value})}/></label>
      </div>)}</div>
      <div className="mt-4 flex flex-wrap gap-2"><button disabled={busy} onClick={()=>saveDraft(false)} className="flex items-center gap-2 rounded-xl border border-indigo-200 px-4 py-3 text-sm font-bold text-indigo-700"><Save className="h-4 w-4"/>حفظ كمسودة</button><button disabled={busy} onClick={()=>saveDraft(true)} className="flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white"><ShieldCheck className="h-4 w-4"/>اعتماد ونشر للطلاب</button></div>
    </div>}
    {tab==='review'&&<div className={panel}>
      <h3 className="mb-4 flex items-center gap-2 font-black"><ClipboardCheck className="h-5 w-5 text-indigo-600"/>محاولات الطلاب بانتظار المراجعة</h3>
      {reviews.length===0?<p className="py-8 text-center text-sm text-slate-500">لا توجد محاولات مسلّمة حتى الآن.</p>:<div className="space-y-3">{reviews.map(a=><div key={a.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
        <div className="flex flex-wrap justify-between gap-2"><div><b>{a.student_name||studentNames[a.student_id]||'طالب'}</b><p className="text-xs text-slate-500">{a.quiz_title||quizzes.find(q=>q.id===a.quiz_id)?.title||'اختبار'}</p></div><span className={`h-fit rounded-full px-3 py-1 text-xs font-bold ${a.review_status==='approved'?'bg-emerald-100 text-emerald-700':'bg-amber-100 text-amber-800'}`}>{a.review_status==='approved'?'معتمد':'بانتظار المراجعة'}</span></div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="text-xs font-bold">درجة التصحيح الآلي<input readOnly className={field+' mt-1'} value={a.auto_score??a.score??0}/></label><label className="text-xs font-bold">الدرجة النهائية بعد المراجعة<input type="number" min="0" max="100" className={field+' mt-1'} value={reviewScores[a.id]??String(a.reviewed_score??a.auto_score??a.score??0)} onChange={e=>setReviewScores(v=>({...v,[a.id]:e.target.value}))}/></label></div>
        <button disabled={busy} onClick={()=>toggleAttemptDetails(a)} className="mt-3 rounded-lg border border-indigo-200 px-3 py-2 text-xs font-bold text-indigo-700">{attemptDetails[a.id]?'إخفاء تفاصيل الإجابات':'عرض إجابات الطالب والإجابات النموذجية'}</button>
        {attemptDetails[a.id]&&<div className="mt-3 space-y-2">{attemptDetails[a.id].map((q:any,i)=><div key={q.id} className="rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-900"><b>{i+1}. {q.question_text}</b><p className="mt-2">إجابة الطالب: {q.response&&q.response.selected_option_index>=0?(q.options as string[])[q.response.selected_option_index]:'لم يجب'}</p><p className="mt-1 text-emerald-700">الإجابة النموذجية: {q.key?(q.options as string[])[q.key.correct_option_index]:'غير متاحة'}</p>{q.key?.rationale&&<p className="mt-1 text-slate-500">التفسير: {q.key.rationale}</p>}<p className={q.response?.is_correct?'mt-1 font-bold text-emerald-700':'mt-1 font-bold text-rose-700'}>{q.response?.is_correct?'إجابة صحيحة':'إجابة غير صحيحة'}</p></div>)}</div>}
        <label className="mt-3 block text-xs font-bold">ملاحظات المعلم<textarea rows={2} className={field+' mt-1'} value={reviewNotes[a.id]||''} onChange={e=>setReviewNotes(v=>({...v,[a.id]:e.target.value}))} placeholder="ملاحظات أو سبب تعديل الدرجة..."/></label>
        {a.review_status!=='approved'&&<button disabled={busy} onClick={()=>approveAttempt(a)} className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white"><ShieldCheck className="h-4 w-4"/>مراجعة واعتماد الدرجة</button>}
      </div>)}</div>}
    </div>}
    {tab==='library'&&<div className={panel}>
      <h3 className="mb-4 font-black">الاختبارات التي أنشأتها</h3>
      {quizzes.length===0?<p className="py-8 text-center text-sm text-slate-500">لم تنشئ اختبارات بعد.</p>:<div className="space-y-2">{quizzes.map(q=><div key={q.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3"><div><b className="text-sm">{q.title}</b><p className="text-xs text-slate-500">{q.question_count} سؤال • {q.duration_minutes} دقيقة • {subjects.find(s=>s.id===q.subject_id)?.name||'المقرر'}</p></div><div className="flex items-center gap-2"><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold">{q.status==='published'?'منشور':'مسودة'}</span>{q.status==='draft'&&<button disabled={busy} onClick={()=>editDraft(q)} className="rounded-lg border border-indigo-200 px-3 py-1.5 text-xs font-bold text-indigo-700">تحرير المسودة</button>}</div></div>)}</div>}
      <button onClick={loadData} className="mt-4 flex items-center gap-2 text-sm font-bold text-indigo-600"><RefreshCw className="h-4 w-4"/>تحديث القائمة</button>
    </div>}
  </div>;
}

export function StudentExamPortal({ user }: { user: AppUser }) {
  const [schoolId,setSchoolId]=useState('');
  const [quizzes,setQuizzes]=useState<any[]>([]);
  const [attempts,setAttempts]=useState<any[]>([]);
  const [active,setActive]=useState<any|null>(null);
  const [questions,setQuestions]=useState<any[]>([]);
  const [answers,setAnswers]=useState<Record<string,number>>({});
  const [remaining,setRemaining]=useState(0);
  const [currentQuestionIndex,setCurrentQuestionIndex]=useState(0);
  const [questionRemaining,setQuestionRemaining]=useState(0);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const submitInFlight=useRef(false);

  const load=useCallback(async()=>{
    const {data:profile}=await supabase.from('profiles').select('school_id').eq('id',user.id).single();
    if(!profile?.school_id)return;setSchoolId(profile.school_id);
    const {data:enrollments}=await supabase.from('class_enrollments').select('class_id').eq('school_id',profile.school_id).eq('student_id',user.id);
    const classIds=(enrollments||[]).map((e:any)=>e.class_id);
    const [q,a]=await Promise.all([
      classIds.length ? supabase.from('quizzes').select('id,title,difficulty,duration_minutes,question_count,available_from,available_until,class_id,subject_id,subject:subjects(name)').eq('school_id',profile.school_id).eq('status','published').in('class_id',classIds).order('created_at',{ascending:false}) : Promise.resolve({data:[],error:null}),
      supabase.rpc('get_student_quiz_attempts')
    ]);
    const now=Date.now();
    setQuizzes((q.data||[]).filter((x:any)=>(!x.available_from||new Date(x.available_from).getTime()<=now)&&(!x.available_until||new Date(x.available_until).getTime()>=now)));setAttempts((a.data||[]).map((x:any)=>({id:x.attempt_id,quiz_id:x.quiz_id,status:x.status,review_status:x.review_status,reviewed_score:x.reviewed_score,teacher_feedback:x.teacher_feedback,submitted_at:x.submitted_at,created_at:x.created_at})));
  },[user.id]);
  useEffect(()=>{load();},[load]);
  useEffect(()=>{if(!active||remaining<=0)return;const timer=window.setInterval(()=>setRemaining(v=>Math.max(0,v-1)),1000);return()=>window.clearInterval(timer);},[active,remaining]);
  useEffect(()=>{if(active&&remaining===0&&active.id&&Object.keys(answers).length>=0){submit();}},[remaining]);
  const activeQuestion=questions[currentQuestionIndex];
  useEffect(()=>{if(!active||!activeQuestion?.time_limit_seconds||questionRemaining<=0)return;const timer=window.setInterval(()=>setQuestionRemaining(v=>Math.max(0,v-1)),1000);return()=>window.clearInterval(timer);},[active?.attemptId,currentQuestionIndex,activeQuestion?.time_limit_seconds,questionRemaining]);
  useEffect(()=>{if(!active||!activeQuestion?.time_limit_seconds||questionRemaining!==0)return;if(currentQuestionIndex<questions.length-1){setCurrentQuestionIndex(i=>i+1);setQuestionRemaining(questions[currentQuestionIndex+1]?.time_limit_seconds||0);}else{submit();}},[questionRemaining,active?.attemptId,currentQuestionIndex,questions]);

  const start=async(q:any)=>{
    setBusy(true);setNotice('');
    try{
      const {data:attempt,error}=await supabase.from('quiz_attempts').insert({school_id:schoolId,quiz_id:q.id,student_id:user.id,status:'in_progress'}).select('id').single();
      if(error||!attempt)throw error||new Error('تعذر بدء الاختبار.');
      const {data:qs,error:qe}=await supabase.from('quiz_questions').select('id,question_text,options,points,time_limit_seconds,sort_order').eq('quiz_id',q.id).order('sort_order');
      if(qe||!qs?.length)throw qe||new Error('لا توجد أسئلة في الاختبار.');
      setActive({...q,attemptId:attempt.id});setQuestions(qs);setAnswers({});setRemaining(q.duration_minutes*60);setCurrentQuestionIndex(0);setQuestionRemaining(qs[0]?.time_limit_seconds||0);
    }catch(err:any){setNotice(err.message||'تعذر بدء الاختبار.');}
    finally{setBusy(false);}
  };
  const submit=async()=>{
    if(!active||busy||submitInFlight.current)return;
    submitInFlight.current=true;
    setBusy(true);
    try{
      const payload=questions.map(q=>({question_id:q.id,selected_option:answers[q.id]??-1}));
      const {error}=await supabase.rpc('submit_quiz_attempt',{p_attempt_id:active.attemptId,p_answers:payload,p_time_spent_seconds:active.duration_minutes*60-remaining});
      if(error)throw error;
      setNotice('تم تسليم الاختبار بنجاح. الدرجة بانتظار مراجعة واعتماد المعلم، ولن تظهر النتيجة النهائية قبل الاعتماد.');
      setActive(null);setQuestions([]);setRemaining(0);await load();
    }catch(err:any){setNotice(err.message||'تعذر تسليم الاختبار.');}
    finally{setBusy(false);}
  };

  return <div className="space-y-5" dir="rtl">
    <div><h2 className="text-xl font-black">اختباراتي</h2><p className="mt-1 text-sm text-slate-500">أدِّ الاختبارات المنشورة وتابع النتائج بعد اعتماد المعلم.</p></div>
    {notice&&<div className="rounded-xl border border-indigo-100 bg-indigo-50 p-3 text-sm text-indigo-900">{notice}</div>}
    {active?<div className={panel}>
      <div className="mb-4 flex items-center justify-between gap-2"><h3 className="font-black">{active.title}</h3><span className="rounded-xl bg-rose-50 px-3 py-2 font-mono font-bold text-rose-700">{Math.floor(remaining/60)}:{String(remaining%60).padStart(2,'0')}</span></div>
      {activeQuestion&&<div className="rounded-xl border p-4"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><span className="text-xs font-bold text-slate-500">السؤال {currentQuestionIndex+1} من {questions.length} · الدرجة {activeQuestion.points}</span>{activeQuestion.time_limit_seconds&&<span className="rounded-lg bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700">وقت السؤال: {Math.floor(questionRemaining/60)}:{String(questionRemaining%60).padStart(2,'0')}</span>}</div><p className="mb-4 font-bold">{activeQuestion.question_text}</p><div className="grid gap-2 sm:grid-cols-2">{(activeQuestion.options as string[]).map((o,j)=><label key={j} className={`flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm ${answers[activeQuestion.id]===j?'border-indigo-500 bg-indigo-50':'border-slate-200'}`}><input type="radio" name={activeQuestion.id} checked={answers[activeQuestion.id]===j} onChange={()=>setAnswers(v=>({...v,[activeQuestion.id]:j}))}/>{o}</label>)}</div></div>}
      <div className="mt-4 flex items-center justify-between gap-3"><span className="text-xs text-slate-500">عند الانتقال للسؤال التالي لن تتمكن من العودة للسابق.</span><button disabled={busy||!activeQuestion} onClick={()=>{if(currentQuestionIndex<questions.length-1){setCurrentQuestionIndex(i=>i+1);setQuestionRemaining(questions[currentQuestionIndex+1]?.time_limit_seconds||0)}else submit()}} className="rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white disabled:opacity-60">{busy?'جارٍ الحفظ...':currentQuestionIndex===questions.length-1?'تسليم الاختبار':'السؤال التالي'}</button></div>
    </div>:<div className="grid gap-3 md:grid-cols-2">{quizzes.map(q=><div key={q.id} className={panel}><div className="mb-2 flex items-center justify-between"><span className="text-xs font-bold text-indigo-600">{q.difficulty}</span><span className="text-xs text-slate-500">{q.duration_minutes} دقيقة</span></div><h3 className="font-black">{q.title}</h3><p className="my-2 text-xs text-slate-500">{q.question_count} سؤال · {q.subject?.name||'مقرر'}</p><button disabled={busy||attempts.some(a=>a.quiz_id===q.id&&a.status!=='voided')} onClick={()=>start(q)} className="mt-2 w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">{attempts.some(a=>a.quiz_id===q.id&&a.status!=='voided')?'تم أداء هذا الاختبار':'بدء الاختبار'}</button></div>)}</div>}
    <div className={panel}><h3 className="mb-3 font-black">سجل النتائج</h3>{attempts.length===0?<p className="text-sm text-slate-500">لا توجد محاولات بعد.</p>:<div className="space-y-2">{attempts.map(a=><div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3"><div><b className="text-sm">{quizzes.find(q=>q.id===a.quiz_id)?.title||'اختبار'}</b><p className="text-xs text-slate-500">{a.review_status==='approved'?'اعتمد المعلم النتيجة':a.status==='in_progress'?'قيد الأداء':'بانتظار مراجعة المعلم'}</p>{a.teacher_feedback&&<p className="mt-1 text-xs text-slate-600">ملاحظة المعلم: {a.teacher_feedback}</p>}</div><b className="text-sm">{a.review_status==='approved'?a.reviewed_score+' / 100':'—'}</b></div>)}</div>}</div>
  </div>;
}
