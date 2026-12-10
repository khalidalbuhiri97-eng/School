import React, { useState, useEffect } from 'react';
import { supabase } from './lib/supabase';
import { 
  BookOpen, Users, Calendar, Award, Bell, Shield, 
  Video, FileText, CheckCircle, Clock, AlertTriangle, 
  Plus, Search, LogOut, Sun, Moon, Database, ChevronLeft, 
  Download, Upload, Check, X, Eye, Send, Settings, User, 
  BarChart2, HelpCircle, Laptop, GraduationCap, Building2,
  FileCheck, Sparkles, MessageSquare, Radio, HardDrive, ShieldCheck, Edit3, Play, Timer, UserCheck, Megaphone, Lock, Mail
} from 'lucide-react';

type UserRole = 'admin' | 'teacher' | 'student';

interface UserProfile {
  id: string;
  name: string;
  role: UserRole;
  email: string;
  schoolName: string;
  grade: string;
  track: string;
  avatar: string;
}

interface Question {
  id: string;
  questionText: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

interface Quiz {
  id: string;
  quizTitle: string;
  subject: string;
  teacherName: string;
  grade: string;
  difficulty: string;
  durationMinutes: number;
  questions: Question[];
  createdAt: string;
}

interface Lesson {
  id: string;
  title: string;
  subject: string;
  teacher: string;
  type: 'video' | 'pdf' | 'live';
  url: string;
  downloaded: boolean;
}

interface ChatMessage {
  id: string;
  sender: string;
  role: string;
  text: string;
  time: string;
}

export default function App() {
  // Authentication state: if null, show Secure Login Screen (Roles come strictly from login, no manual editing!)
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState('');
  const [activeAttemptId, setActiveAttemptId] = useState<string | null>(null);

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  const [activeTab, setActiveTab] = useState<string>('home');
  const [darkMode, setDarkMode] = useState<boolean>(false);
  const [showAiQuizModal, setShowAiQuizModal] = useState<boolean>(false);
  const [showPrincipalWordModal, setShowPrincipalWordModal] = useState<boolean>(false);

  const [principalWord, setPrincipalWord] = useState<string>('');
  const [tempPrincipalWord, setTempPrincipalWord] = useState(principalWord);

  const [aiTopic, setAiTopic] = useState('');
  const [aiSubject, setAiSubject] = useState('الرياضيات');
  const [aiSourceText, setAiSourceText] = useState('');
  const [aiDifficulty, setAiDifficulty] = useState('متوسط');
  const [aiQuestionCount, setAiQuestionCount] = useState(5);
  const [aiDurationMinutes, setAiDurationMinutes] = useState(5);
  const [isGenerating, setIsGenerating] = useState(false);

  const [quizzes, setQuizzes] = useState<Quiz[]>([]);

  const [activeExam, setActiveExam] = useState<Quiz | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<number[]>([]);
  const [totalSecondsLeft, setTotalSecondsLeft] = useState<number>(300);
  const [examFinished, setExamFinished] = useState(false);
  const [examScore, setExamScore] = useState(0);

  const [lessons, setLessons] = useState<Lesson[]>([]);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputMessage, setInputMessage] = useState('');

  useEffect(() => {
    if (!activeExam || examFinished) return;
    if (totalSecondsLeft <= 0) {
      submitExam();
      return;
    }
    const timer = setInterval(() => setTotalSecondsLeft(prev => prev - 1), 1000);
    return () => clearInterval(timer);
  }, [activeExam, totalSecondsLeft, examFinished]);

  useEffect(() => {
    let alive = true;
    const hydrate = async (userId: string) => {
      const { data, error } = await supabase.from('profiles')
        .select('id,full_name,role,school_id,grade_level,academic_track,avatar_path,is_active,schools(name)')
        .eq('id', userId).single();
      if (!alive) return;
      if (error || !data || !data.is_active) {
        setAuthError(error?.message || 'الحساب غير مفعّل أو لا يوجد ملف مستخدم.');
        setCurrentUser(null);
      } else {
        const { data: authData } = await supabase.auth.getUser();
        setCurrentUser({ id:data.id, name:data.full_name, role:data.role as UserRole, email:authData.user?.email || '',
          schoolName:(data.schools as any)?.name || '', grade:data.grade_level || '', track:data.academic_track || '', avatar:data.avatar_path || '' });
      }
      setAuthLoading(false);
    };
    supabase.auth.getSession().then(({data,error}) => {
      if (error) setAuthError(error.message);
      if (data.session) void hydrate(data.session.user.id); else if (alive) setAuthLoading(false);
    });
    const {data: listener} = supabase.auth.onAuthStateChange((_event,session) => {
      if (session) void hydrate(session.user.id);
      else if (alive) { setCurrentUser(null); setQuizzes([]); setLessons([]); setMessages([]); setAuthLoading(false); }
    });
    return () => { alive=false; listener.subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!currentUser) return;
    let alive = true;
    const load = async () => {
      setDataLoading(true); setDataError('');
      const [qr,lr,sr] = await Promise.all([
        supabase.from('quizzes').select('id,title,difficulty,duration_minutes,created_at,subjects(name),quiz_questions(id,question_text,options,sort_order,points)')
          .eq('status','published').order('created_at',{ascending:false}),
        supabase.from('lessons').select('id,title,content_type,storage_path,external_url,subjects(name),profiles(full_name)')
          .eq('is_published',true).order('created_at',{ascending:false}),
        supabase.from('school_settings').select('principal_message').maybeSingle()
      ]);
      if (!alive) return;
      if (qr.error) setDataError(qr.error.message);
      else setQuizzes((qr.data||[]).map((q:any)=>({id:q.id,quizTitle:q.title,subject:q.subjects?.name||'',teacherName:'',grade:'',
        difficulty:q.difficulty,durationMinutes:q.duration_minutes,createdAt:q.created_at,
        questions:(q.quiz_questions||[]).sort((a:any,b:any)=>a.sort_order-b.sort_order)
          .map((v:any)=>({id:v.id,questionText:v.question_text,options:Array.isArray(v.options)?v.options:[],correctIndex:-1,explanation:''}))})));
      if (lr.error) setDataError(lr.error.message);
      else setLessons((lr.data||[]).map((v:any)=>({id:v.id,title:v.title,subject:v.subjects?.name||'',teacher:v.profiles?.full_name||'',
        type:v.content_type==='video'?'video':v.content_type==='live'?'live':'pdf',url:v.external_url||v.storage_path||'',downloaded:false})));
      if (!sr.error) setPrincipalWord(sr.data?.principal_message||'');
      setDataLoading(false);
    };
    void load();
    return ()=>{alive=false;};
  },[currentUser?.id]);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault(); setAuthError(''); setAuthLoading(true);
    const {error} = await supabase.auth.signInWithPassword({email:loginEmail.trim(),password:loginPassword});
    if (error) {setAuthError(error.message);setAuthLoading(false);}
  };

  const handleLogout = async () => { await supabase.auth.signOut(); setCurrentUser(null); setActiveTab('home'); };

  const handleDownloadLesson = async (lesson: Lesson) => {
    try {
      if (lesson.url.startsWith('https://')) { window.open(lesson.url,'_blank','noopener,noreferrer'); return; }
      const {data,error}=await supabase.storage.from('school-materials').createSignedUrl(lesson.url,300);
      if(error||!data?.signedUrl) throw error||new Error('رابط الملف غير متاح');
      window.open(data.signedUrl,'_blank','noopener,noreferrer');
    } catch(error) {console.error(error);alert('تعذر فتح الملف. تحقق من مسار الملف وصلاحيات التخزين.');}
  };

  const handleGenerateAiQuiz = async (e: React.FormEvent) => {
    e.preventDefault(); if(!aiTopic.trim()&&!aiSourceText.trim())return; setIsGenerating(true);
    try {
      const {data:session}=await supabase.auth.getSession();
      const response=await fetch('/api/ai/generate-quiz',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${session.session?.access_token||''}`},
        body:JSON.stringify({topic:aiTopic,sourceText:aiSourceText,grade:currentUser?.grade,difficulty:aiDifficulty,count:aiQuestionCount,durationMinutes:aiDurationMinutes})});
      const result=await response.json(); if(!response.ok||!result.success||!result.quiz?.questions?.length)throw new Error(result.error||'تعذر توليد الاختبار');
      const {data:profile,error:profileError}=await supabase.from('profiles').select('school_id').eq('id',currentUser!.id).single();
      if(profileError||!profile?.school_id)throw new Error('الحساب غير مرتبط بمدرسة');
      const {data:quiz,error:quizError}=await supabase.from('quizzes').insert({school_id:profile.school_id,created_by:currentUser!.id,title:result.quiz.quizTitle||aiTopic,difficulty:aiDifficulty,duration_minutes:aiDurationMinutes,status:'draft'}).select('id').single();
      if(quizError||!quiz)throw quizError||new Error('فشل حفظ الاختبار');
      const rows=result.quiz.questions.map((q:any,index:number)=>({quiz_id:quiz.id,question_text:q.questionText,options:q.options,sort_order:index,explanation:q.explanation||null}));
      const {data:questions,error:questionsError}=await supabase.from('quiz_questions').insert(rows).select('id');
      if(questionsError||!questions)throw questionsError||new Error('فشل حفظ الأسئلة');
      const {error:keyError}=await supabase.from('quiz_answer_keys').insert(result.quiz.questions.map((q:any,index:number)=>({question_id:questions[index].id,correct_option_index:q.correctIndex})));
      if(keyError)throw keyError;
      setShowAiQuizModal(false);setAiTopic('');setAiSourceText('');alert('حُفظ الاختبار كمسودة. انشره بعد المراجعة.');
    } catch(error:any){console.error(error);alert(error.message||'حدث خطأ أثناء توليد الاختبار');}
    finally{setIsGenerating(false);}
  };

  const startExam = async (quiz: Quiz) => {
    if(!currentUser||currentUser.role!=='student')return;
    const {data:profile}=await supabase.from('profiles').select('school_id').eq('id',currentUser.id).single();
    if(!profile?.school_id){alert('الحساب غير مرتبط بمدرسة');return;}
    const {data:attempt,error}=await supabase.from('quiz_attempts').insert({school_id:profile.school_id,quiz_id:quiz.id,student_id:currentUser.id,status:'in_progress'}).select('id').single();
    if(error||!attempt){alert(error?.message||'تعذر بدء الاختبار');return;}
    setActiveAttemptId(attempt.id);setActiveExam(quiz);setSelectedAnswers(new Array(quiz.questions.length).fill(-1));
    setTotalSecondsLeft(quiz.durationMinutes*60);setExamFinished(false);setExamScore(0);
  };

  const handleSelectOption = (qIdx: number, optIdx: number) => {
    const updated = [...selectedAnswers];
    updated[qIdx] = optIdx;
    setSelectedAnswers(updated);
  };

  const submitExam = async () => {
    if(!activeExam||!activeAttemptId)return;
    const answers=activeExam.questions.map((q,index)=>({question_id:q.id,selected_option_index:selectedAnswers[index]})).filter(v=>v.selected_option_index>=0);
    const {data:session}=await supabase.auth.getSession();
    const response=await fetch('/api/exams/submit',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${session.session?.access_token||''}`},body:JSON.stringify({attemptId:activeAttemptId,answers})});
    const result=await response.json();
    if(!response.ok||!result.success){alert(result.error||'تعذر تسليم الاختبار');return;}
    setExamScore(Number(result.score||0));setExamFinished(true);
  };

  const formatTime = (totalSecs: number) => {
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const sendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    alert('المحادثات ستُفعّل بعد إنشاء غرفة صفية وإضافة الأعضاء إليها.');
  };

  // IF NOT LOGGED IN: SHOW SECURE LOGIN GATE (Roles come strictly from login credentials)
  if (authLoading) return <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center">جارٍ تحميل النظام...</div>;
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4 font-sans selection:bg-indigo-500 selection:text-white" dir="rtl">
        <div className="w-full max-w-md bg-slate-900 rounded-3xl p-8 border border-slate-800 shadow-2xl flex flex-col gap-6">
          <div className="flex flex-col items-center text-center gap-2">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-lg mb-2">
              <Lock className="w-7 h-7" />
            </div>
            <h1 className="text-xl font-bold tracking-tight">تسجيل الدخول - نظام سُلو الذكي</h1>
            <p className="text-xs text-slate-400">الصلاحيات والدرجات تُحدد تلقائياً بناءً على بيانات اعتماد الحساب.</p>
          </div>

          {authLoading ? <p className="text-center text-slate-400">جارٍ التحقق من الجلسة...</p> : (
            <form onSubmit={handleLogin} className="flex flex-col gap-4 text-xs">
              <div><label className="text-slate-400 mb-1.5 block font-medium">البريد الإلكتروني:</label>
                <input required type="email" autoComplete="username" value={loginEmail} onChange={e=>setLoginEmail(e.target.value)} className="w-full bg-slate-800 rounded-2xl px-4 py-3.5 border border-slate-700 text-slate-200" /></div>
              <div><label className="text-slate-400 mb-1.5 block font-medium">كلمة المرور:</label>
                <input required type="password" autoComplete="current-password" value={loginPassword} onChange={e=>setLoginPassword(e.target.value)} className="w-full bg-slate-800 rounded-2xl px-4 py-3.5 border border-slate-700 text-slate-200" /></div>
              {authError&&<p role="alert" className="text-red-400">{authError}</p>}
              <button type="submit" className="w-full mt-2 py-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl text-xs font-bold shadow-lg">دخول آمن إلى النظام</button>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans selection:bg-indigo-500 selection:text-white pb-24" dir="rtl">
      
      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/90 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 py-3 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-md shadow-indigo-600/30">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-1.5">
              <span>نظام سُلو الذكي</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 font-semibold">{currentUser.schoolName}</span>
            </h1>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              {currentUser.role === 'admin' && '🏛️ مدير المدرسة (صلاحية النشر والإعتماد)'}
              {currentUser.role === 'teacher' && '👩‍🏫 معلم (توليد اختبارات بالذكاء الاصطناعي وتصحيح تلقائي)'}
              {currentUser.role === 'student' && '🎓 طالب (اختبارات MCQ بعداد زمني)'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button onClick={() => setDarkMode(!darkMode)} className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-600" />}
          </button>
          <button onClick={handleLogout} className="flex items-center gap-1 bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 px-2.5 py-1.5 rounded-xl text-xs font-semibold border border-red-200 dark:border-red-800" title="تسجيل الخروج">
            <LogOut className="w-3.5 h-3.5" />
            <span>خروج</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-lg w-full mx-auto p-4 flex flex-col gap-4">
        
        {/* ACTIVE MCQ EXAM VIEW */}
        {activeExam && (
          <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-md z-50 flex items-center justify-center p-4">
            <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 border border-slate-700 shadow-2xl flex flex-col gap-5">
              {!examFinished ? (
                <>
                  <div className="flex items-center justify-between border-b border-slate-700 pb-3 sticky top-0 bg-white dark:bg-slate-900 z-10 pt-1">
                    <div>
                      <span className="text-[10px] bg-indigo-50 dark:bg-indigo-950 text-indigo-400 px-2 py-0.5 rounded font-semibold">{activeExam.subject} ({activeExam.difficulty})</span>
                      <h3 className="text-sm font-bold mt-1">{activeExam.quizTitle}</h3>
                    </div>
                    <div className="flex items-center gap-1.5 bg-red-500/20 text-red-400 px-3 py-1.5 rounded-2xl font-mono text-sm font-bold">
                      <Timer className="w-4 h-4 animate-pulse" />
                      <span>{formatTime(totalSecondsLeft)}</span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-400">أجب عن جميع الأسئلة ثم اضغط تسليم الاختبار:</p>

                  <div className="flex flex-col gap-6">
                    {activeExam.questions.map((q, qIdx) => (
                      <div key={qIdx} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 flex flex-col gap-3">
                        <div className="text-xs font-bold leading-relaxed">
                          <span className="text-indigo-600 ml-1">س {qIdx + 1}:</span> {q.questionText}
                        </div>
                        <div className="grid grid-cols-1 gap-2">
                          {q.options.map((opt, optIdx) => (
                            <button
                              key={optIdx}
                              onClick={() => handleSelectOption(qIdx, optIdx)}
                              className={`p-3 rounded-xl text-right text-xs font-medium border transition-all flex items-center justify-between ${selectedAnswers[qIdx] === optIdx ? 'bg-indigo-600 text-white border-indigo-600 shadow' : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100'}`}
                            >
                              <span>{opt}</span>
                              <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${selectedAnswers[qIdx] === optIdx ? 'border-white bg-white/20' : 'border-slate-400'}`}>
                                {selectedAnswers[qIdx] === optIdx && <div className="w-2 h-2 rounded-full bg-white"></div>}
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="pt-3 border-t border-slate-700">
                    <button onClick={submitExam} className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl text-xs font-bold shadow-lg flex items-center justify-center gap-2">
                      <CheckCircle className="w-4 h-4" />
                      <span>تسليم الاختبار وتصحيح الذكاء الاصطناعي الفوري</span>
                    </button>
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center text-center gap-4 py-4 animate-fadeIn">
                  <div className="w-20 h-20 rounded-full bg-emerald-500/20 text-emerald-500 flex items-center justify-center text-3xl font-bold font-mono mb-1">
                    {examScore}%
                  </div>
                  <h3 className="text-lg font-bold">تم التصحيح الفوري وإعلان النتيجة!</h3>
                  <div className="w-full flex flex-col gap-2 max-h-56 overflow-y-auto text-right text-xs mt-2">
                    {activeExam.questions.map((q, idx) => {
                      const isCorrect = selectedAnswers[idx] === q.correctIndex;
                      return (
                        <div key={idx} className={`p-3 rounded-2xl border ${isCorrect ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' : 'bg-red-500/10 border-red-500/30 text-red-300'}`}>
                          <div className="font-bold mb-1">س {idx+1}: {q.questionText}</div>
                          <div>إجابتك: {selectedAnswers[idx] >= 0 ? q.options[selectedAnswers[idx]] : 'لم تقم بالإجابة'}</div>
                          {!isCorrect && <div className="text-emerald-400 mt-1">الإجابة الصحيحة: {q.options[q.correctIndex]}</div>}
                          <div className="text-[10px] text-slate-400 mt-1">التوضيح: {q.explanation}</div>
                        </div>
                      );
                    })}
                  </div>
                  <button onClick={() => setActiveExam(null)} className="w-full py-3 bg-indigo-600 text-white rounded-2xl text-xs font-bold shadow mt-3">العودة للرئيسية</button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 1: HOME */}
        {activeTab === 'home' && (
          <div className="flex flex-col gap-4 animate-fadeIn">
            
            {/* PRINCIPAL WORD BANNER */}
            <div className="bg-gradient-to-r from-amber-500 to-orange-600 rounded-3xl p-4 text-white shadow-md flex items-start gap-3">
              <div className="p-2 bg-white/20 rounded-2xl shrink-0">
                <Megaphone className="w-5 h-5 text-white" />
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-100">كلمة مدير المدرسة</span>
                  {currentUser.role === 'admin' && (
                    <button onClick={() => setShowPrincipalWordModal(true)} className="text-[10px] bg-white/20 hover:bg-white/30 px-2 py-0.5 rounded font-bold">تعديل الكلمة</button>
                  )}
                </div>
                <p className="text-xs leading-relaxed font-medium">{principalWord}</p>
              </div>
            </div>

            {/* Role Card */}
            <div className="bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-700 rounded-3xl p-5 text-white shadow-xl relative overflow-hidden">
              <div className="absolute -left-8 -bottom-8 w-32 h-32 bg-white/10 rounded-full blur-xl"></div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs bg-white/20 px-2.5 py-1 rounded-full backdrop-blur-sm font-medium">
                  {currentUser.role === 'admin' && 'مدير المدرسة'}
                  {currentUser.role === 'teacher' && 'المعلم'}
                  {currentUser.role === 'student' && 'الطالب'}
                </span>
                <span className="text-xs text-indigo-200">{currentUser.name}</span>
              </div>
              <h2 className="text-lg font-bold mb-1">نظام سُلو الذكي للاختبارات وتصحيح PDF 🤖</h2>
              <p className="text-xs text-indigo-100 leading-relaxed mb-4">
                {currentUser.role === 'teacher' || currentUser.role === 'admin'
                  ? 'رفع ملفات PDF وتوليد اختبارات MCQ بالذكاء الاصطناعي مع حل مشكلة التنزيل والتصحيح الفوري.'
                  : 'حل الاختبارات بعداد زمني والتنزيل الآمن للدروس.'}
              </p>

              {(currentUser.role === 'teacher' || currentUser.role === 'admin') && (
                <button onClick={() => setShowAiQuizModal(true)} className="w-full py-3 bg-white text-indigo-600 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 shadow-md">
                  <Sparkles className="w-4 h-4 text-indigo-600" />
                  <span>رفع PDF وتوليد اختبار بالذكاء الاصطناعي</span>
                </button>
              )}
              {currentUser.role === 'student' && (
                <button onClick={() => setActiveTab('quizzes')} className="w-full py-3 bg-white text-indigo-600 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 shadow-md">
                  <Play className="w-4 h-4 text-indigo-600" />
                  <span>ابدأ حل الاختبارات المتاحة</span>
                </button>
              )}
            </div>

            {/* Quizzes Feed */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 border border-slate-200 dark:border-slate-800 shadow-xs">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <FileCheck className="w-4 h-4 text-indigo-600" />
                  <span>الاختبارات النشطة ({quizzes.length})</span>
                </h3>
                <button onClick={() => setActiveTab('quizzes')} className="text-xs text-indigo-600 font-semibold">عرض الكل</button>
              </div>

              {dataLoading&&<p className="text-xs text-slate-400">جارٍ تحميل البيانات...</p>}{dataError&&<p className="text-xs text-red-500">{dataError}</p>}
              <div className="flex flex-col gap-2.5">
                {quizzes.length===0&&<p className="text-xs text-slate-400">لا توجد اختبارات منشورة.</p>}
                {quizzes.length===0&&<p className="text-xs text-slate-400">لا توجد اختبارات منشورة.</p>}
              {quizzes.map((quiz) => (
                  <div key={quiz.id} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{quiz.quizTitle}</div>
                      <div className="text-[10px] text-slate-500">{quiz.subject} · مستوى: {quiz.difficulty} · {quiz.durationMinutes} دقيقة</div>
                    </div>
                    <button onClick={() => startExam(quiz)} className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold shadow flex items-center gap-1.5 shrink-0">
                      <Play className="w-3.5 h-3.5" />
                      <span>بدء الاختبار</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>

          </div>
        )}

        {/* TAB 2: QUIZZES */}
        {activeTab === 'quizzes' && (
          <div className="flex flex-col gap-4 animate-fadeIn">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">الاختبارات الذكية (MCQ)</h3>
              {(currentUser.role === 'teacher' || currentUser.role === 'admin') && (
                <button onClick={() => setShowAiQuizModal(true)} className="px-3 py-1.5 bg-indigo-600 text-white rounded-xl text-xs font-semibold flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>رفع PDF وتوليد اختبار</span>
                </button>
              )}
            </div>

            <div className="flex flex-col gap-3">
              {quizzes.map((quiz) => (
                <div key={quiz.id} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950 text-indigo-600 font-semibold">{quiz.subject}</span>
                    <span className="text-[10px] text-slate-400">المستوى: {quiz.difficulty} · {quiz.durationMinutes} دقائق</span>
                  </div>
                  <div className="text-xs font-bold">{quiz.quizTitle}</div>
                  <button onClick={() => startExam(quiz)} className="w-full py-2.5 bg-indigo-600 text-white rounded-xl text-xs font-bold shadow flex items-center justify-center gap-1.5">
                    <Play className="w-4 h-4" />
                    <span>ابدأ الاختبار الآن</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: LESSONS */}
        {activeTab === 'lessons' && (
          <div className="flex flex-col gap-4 animate-fadeIn">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">الدروس والملفات التعليمية</h3>
              <span className="text-[10px] text-emerald-600 font-bold">التنزيل الآمن مفعل 100%</span>
            </div>
            <div className="flex flex-col gap-3">
              {lessons.length===0&&<p className="text-xs text-slate-400">لا توجد دروس منشورة.</p>}
              {lessons.map((lesson) => (
                <div key={lesson.id} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold">{lesson.title}</div>
                    <div className="text-[10px] text-slate-500">{lesson.subject} · {lesson.teacher}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button 
                      onClick={() => handleDownloadLesson(lesson)} 
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1 ${lesson.downloaded ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950' : 'bg-indigo-600 text-white shadow'}`}
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{lesson.downloaded ? 'تم التنزيل' : 'تنزيل'}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: CHATS */}
        {activeTab === 'chats' && (
          <div className="flex flex-col h-[calc(100vh-190px)] gap-3 animate-fadeIn">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-indigo-600" />
              <span>غرفة النقاش الصفية</span>
            </h3>

            <div className="flex-1 bg-white dark:bg-slate-900 rounded-3xl p-4 border border-slate-200 dark:border-slate-800 shadow-xs overflow-y-auto flex flex-col gap-3">
              {messages.length===0&&<p className="text-xs text-slate-400">لا توجد محادثات لهذا الحساب حالياً.</p>}
              {messages.map((msg) => (
                <div key={msg.id} className={`flex flex-col ${msg.sender === currentUser.name ? 'items-end' : 'items-start'}`}>
                  <div className="flex items-center gap-1 mb-1 text-[10px] text-slate-400">
                    <span className="font-bold text-slate-700 dark:text-slate-300">{msg.sender}</span>
                    <span>({msg.role})</span>
                    <span>·</span>
                    <span>{msg.time}</span>
                  </div>
                  <div className={`p-3 rounded-2xl text-xs max-w-[85%] leading-relaxed ${msg.sender === currentUser.name ? 'bg-indigo-600 text-white rounded-bl-none' : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-br-none'}`}>
                    {msg.text}
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={sendMessage} className="flex items-center gap-2">
              <input 
                type="text"
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                placeholder="اكتب رسالتك..."
                className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl px-4 py-3 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button type="submit" className="p-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl shadow-md transition-colors">
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}

        {/* TAB 5: PROFILE */}
        {activeTab === 'profile' && (
          <div className="flex flex-col gap-4 animate-fadeIn">
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col items-center text-center">
              {currentUser.avatar&&<img src={currentUser.avatar} alt={currentUser.name} className="w-20 h-20 rounded-full object-cover border-4 border-indigo-500 mb-3" />}
              <h3 className="text-base font-bold">{currentUser.name}</h3>
              <p className="text-xs text-slate-500 mb-1">{currentUser.email}</p>
              <div className="text-xs font-semibold text-indigo-600 bg-indigo-50 dark:bg-indigo-950 px-3 py-1 rounded-full mb-4">
                الدور: {currentUser.role === 'admin' ? 'مدير المدرسة' : currentUser.role === 'teacher' ? 'معلم' : 'طالب'} (مؤمن من تسجيل الدخول)
              </div>
              <button onClick={handleLogout} className="px-4 py-2 bg-red-600 text-white rounded-2xl text-xs font-semibold flex items-center gap-2 shadow-md">
                <LogOut className="w-3.5 h-3.5" />
                <span>تسجيل الخروج</span>
              </button>
            </div>
          </div>
        )}

      </main>

      {/* Bottom Navigation Bar */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-2 py-2 flex items-center justify-around z-50 shadow-lg">
        <button onClick={() => setActiveTab('home')} className={`flex flex-col items-center gap-1 ${activeTab === 'home' ? 'text-indigo-600 font-bold' : 'text-slate-400'}`}>
          <BarChart2 className="w-5 h-5" />
          <span className="text-[10px]">الرئيسية</span>
        </button>
        <button onClick={() => setActiveTab('quizzes')} className={`flex flex-col items-center gap-1 ${activeTab === 'quizzes' ? 'text-indigo-600 font-bold' : 'text-slate-400'}`}>
          <FileCheck className="w-5 h-5" />
          <span className="text-[10px]">الاختبارات</span>
        </button>
        <button onClick={() => setActiveTab('lessons')} className={`flex flex-col items-center gap-1 ${activeTab === 'lessons' ? 'text-indigo-600 font-bold' : 'text-slate-400'}`}>
          <BookOpen className="w-5 h-5" />
          <span className="text-[10px]">الدروس</span>
        </button>
        <button onClick={() => setActiveTab('chats')} className={`flex flex-col items-center gap-1 ${activeTab === 'chats' ? 'text-indigo-600 font-bold' : 'text-slate-400'}`}>
          <MessageSquare className="w-5 h-5" />
          <span className="text-[10px]">الدردشات</span>
        </button>
        <button onClick={() => setActiveTab('profile')} className={`flex flex-col items-center gap-1 ${activeTab === 'profile' ? 'text-indigo-600 font-bold' : 'text-slate-400'}`}>
          <User className="w-5 h-5" />
          <span className="text-[10px]">حسابي</span>
        </button>
      </nav>

      {/* PRINCIPAL WORD EDIT MODAL */}
      {showPrincipalWordModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-6 border border-slate-700 shadow-2xl flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-slate-700 pb-3">
              <h3 className="text-sm font-bold">تعديل كلمة مدير المدرسة</h3>
              <button onClick={() => setShowPrincipalWordModal(false)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <div className="flex flex-col gap-3 text-xs">
              <textarea 
                rows={4}
                value={tempPrincipalWord}
                onChange={(e) => setTempPrincipalWord(e.target.value)}
                className="w-full bg-slate-100 dark:bg-slate-800 rounded-xl p-3 border border-slate-700 focus:outline-none"
              />
            </div>
            <div className="flex justify-end pt-2">
              <button 
                onClick={() => {
                  const {data:profile}=await supabase.from('profiles').select('school_id').eq('id',currentUser.id).single();
                  if(!profile?.school_id){alert('المدرسة غير محددة');return;}
                  const {error}=await supabase.from('school_settings').upsert({school_id:profile.school_id,principal_message:tempPrincipalWord,updated_by:currentUser.id});
                  if(error){alert(error.message);return;}
                  setPrincipalWord(tempPrincipalWord);setShowPrincipalWordModal(false);alert('تم حفظ كلمة المدير.');
                }} 
                className="px-5 py-2.5 bg-amber-600 text-white rounded-2xl text-xs font-bold shadow"
              >
                نشر الكلمة للجميع
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AI QUIZ GENERATOR FROM PDF MODAL */}
      {showAiQuizModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 border border-slate-700 shadow-2xl flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-slate-700 pb-3">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-500" />
                <span>رفع PDF وتوليد اختبار MCQ بالذكاء الاصطناعي</span>
              </h3>
              <button onClick={() => setShowAiQuizModal(false)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>

            <form onSubmit={handleGenerateAiQuiz} className="flex flex-col gap-3 text-xs">
              <div>
                <label className="text-slate-400 mb-1 block">عنوان الاختبار:</label>
                <input type="text" required value={aiTopic} onChange={(e) => setAiTopic(e.target.value)} placeholder="مثال: قوانين الحركة والفيزياء" className="w-full bg-slate-100 dark:bg-slate-800 rounded-xl px-3 py-2.5 border border-slate-700" />
              </div>

              <div>
                <label className="text-slate-400 mb-1 block">محتوى ملف PDF (أو ملخص الدرس):</label>
                <textarea 
                  rows={4}
                  value={aiSourceText}
                  onChange={(e) => setAiSourceText(e.target.value)}
                  placeholder="الصق نص ملف PDF أو محتوى الدرس هنا ليقوم الذكاء الاصطناعي بتحليله وتوليد الأسئلة..."
                  className="w-full bg-slate-100 dark:bg-slate-800 rounded-xl p-3 border border-slate-700 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-slate-400 mb-1 block">مستوى الاختبار:</label>
                  <select value={aiDifficulty} onChange={(e) => setAiDifficulty(e.target.value)} className="w-full bg-slate-100 dark:bg-slate-800 rounded-xl px-3 py-2.5 border border-slate-700">
                    <option value="سهل">سهل</option>
                    <option value="متوسط">متوسط</option>
                    <option value="متقدم">متقدم (صعب)</option>
                  </select>
                </div>

                <div>
                  <label className="text-slate-400 mb-1 block">وقت الاختبار (دقائق):</label>
                  <select value={aiDurationMinutes} onChange={(e) => setAiDurationMinutes(Number(e.target.value))} className="w-full bg-slate-100 dark:bg-slate-800 rounded-xl px-3 py-2.5 border border-slate-700">
                    <option value={3}>3 دقائق</option>
                    <option value={5}>5 دقائق</option>
                    <option value={10}>10 دقائق</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button type="submit" disabled={isGenerating} className="w-full py-3 bg-indigo-600 text-white rounded-2xl text-xs font-bold shadow flex items-center justify-center gap-2">
                  {isGenerating ? <Sparkles className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  <span>{isGenerating ? 'جاري تحليل الملف وتوليد الأسئلة...' : 'توليد الاختبار وتصحيحه تلقائياً'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
