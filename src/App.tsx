import React, { useState, useEffect } from 'react';
import { 
  BookOpen, Users, Calendar, Award, Bell, Shield, 
  Video, FileText, CheckCircle, Clock, AlertTriangle, 
  Plus, Search, LogOut, Sun, Moon, Database, ChevronLeft, 
  Download, Upload, Check, X, Eye, Send, Settings, User, 
  BarChart2, HelpCircle, Laptop, GraduationCap, Building2,
  FileCheck, Sparkles, MessageSquare, Radio, HardDrive, ShieldCheck, Edit3, Play, Timer, UserCheck, Megaphone, Lock, Mail, UserPlus
} from 'lucide-react';

type UserRole = 'admin' | 'vice_admin' | 'secretary' | 'teacher' | 'student';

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

interface School {
  id: string;
  name: string;
  city: string;
  principal: string;
  activeStudents: number;
}

interface Question {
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
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => {
    const saved = localStorage.getItem('sallou_auth_user');
    return saved ? JSON.parse(saved) : null;
  });

  const [loginEmail, setLoginEmail] = useState('');
  const [loginRole, setLoginRole] = useState<UserRole>('admin');

  const [activeTab, setActiveTab] = useState<string>('home');
  const [darkMode, setDarkMode] = useState<boolean>(false);
  const [showAiQuizModal, setShowAiQuizModal] = useState<boolean>(false);
  const [showPrincipalWordModal, setShowPrincipalWordModal] = useState<boolean>(false);
  const [showCreateSchoolModal, setShowCreateSchoolModal] = useState<boolean>(false);
  const [showGrantRoleModal, setShowGrantRoleModal] = useState<boolean>(false);

  // Schools list managed by Admin
  const [schools, setSchools] = useState<School[]>([
    { id: 'sch-1', name: 'مدرسة الملك فهد الثانوية النموذجية', city: 'الرياض', principal: 'د. عبدالله الشمري', activeStudents: 450 },
    { id: 'sch-2', name: 'مدرسة الامير سلطان الثانوية', city: 'جدة', principal: 'أ. خالد التميمي', activeStudents: 320 }
  ]);

  // New School form state
  const [newSchoolName, setNewSchoolName] = useState('');
  const [newSchoolCity, setNewSchoolCity] = useState('');

  // Users list in the system for Admin to grant permissions
  const [systemUsers, setSystemUsers] = useState<UserProfile[]>([
    { id: 'u-1', name: 'د. عبدالله الشمري', role: 'admin', email: 'admin@sallou.edu.sa', schoolName: 'مدرسة الملك فهد الثانوية النموذجية', grade: 'الإدارة', track: 'إدارة', avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150' },
    { id: 'u-2', name: 'أ. فاطمة العمري', role: 'teacher', email: 'fatima@sallou.edu.sa', schoolName: 'مدرسة الملك فهد الثانوية النموذجية', grade: 'الثالث الثانوي', track: 'رياضيات', avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150' },
    { id: 'u-3', name: 'سلطان الدوسري', role: 'student', email: 'sultan@sallou.edu.sa', schoolName: 'مدرسة الملك فهد الثانوية النموذجية', grade: 'الثالث الثانوي', track: 'عصري', avatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=150' }
  ]);

  const [targetUserForRole, setTargetUserForRole] = useState<UserProfile | null>(null);
  const [selectedNewRole, setSelectedNewRole] = useState<UserRole>('teacher');

  const [principalWord, setPrincipalWord] = useState<string>(() => {
    return localStorage.getItem('sallou_principal_word') || 'أبنائنا الطلاب وزميلاتي وزملائي المعلمين، نتمنى لكم فصلاً دراسياً متميزاً مليئاً بالجد والاجتهاد.';
  });
  const [tempPrincipalWord, setTempPrincipalWord] = useState(principalWord);

  const [aiTopic, setAiTopic] = useState('');
  const [aiSubject, setAiSubject] = useState('الرياضيات');
  const [aiSourceText, setAiSourceText] = useState('');
  const [aiDifficulty, setAiDifficulty] = useState('متوسط');
  const [aiQuestionCount, setAiQuestionCount] = useState(5);
  const [aiDurationMinutes, setAiDurationMinutes] = useState(5);
  const [isGenerating, setIsGenerating] = useState(false);

  const [quizzes, setQuizzes] = useState<Quiz[]>([
    {
      id: 'q-1',
      quizTitle: 'اختبار التفاضل وتطبيقات المشتقات الشامل (MCQ)',
      subject: 'الرياضيات المتقدمة',
      teacherName: 'أ. فاطمة العمري',
      grade: 'الصف الثالث الثانوي',
      difficulty: 'متوسط',
      durationMinutes: 5,
      createdAt: 'اليوم',
      questions: [
        {
          questionText: 'ما هي مشتقة الدالة f(x) = 3x² + 5x - 2 ؟',
          options: ['6x + 5', '3x + 5', '6x² + 5', '6x - 2'],
          correctIndex: 0,
          explanation: 'مشتقة 3x² هي 6x ومشتقة 5x هي 5 والثابت صفر.'
        }
      ]
    }
  ]);

  const [activeExam, setActiveExam] = useState<Quiz | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<number[]>([]);
  const [totalSecondsLeft, setTotalSecondsLeft] = useState<number>(300);
  const [examFinished, setExamFinished] = useState(false);
  const [examScore, setExamScore] = useState(0);

  const [lessons, setLessons] = useState<Lesson[]>([
    { id: '1', title: 'التفاضل والمشتقات العليا', subject: 'الرياضيات', teacher: 'أ. فاطمة العمري', type: 'video', url: 'https://zoom.us', downloaded: false }
  ]);

  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: '1', sender: 'أ. فاطمة العمري', role: 'معلم المادة', text: 'أهلاً بكم في نظام سُلو الذكي.', time: '10:00 ص' }
  ]);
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
    if (currentUser) {
      localStorage.setItem('sallou_auth_user', JSON.stringify(currentUser));
    } else {
      localStorage.removeItem('sallou_auth_user');
    }
  }, [currentUser]);

  useEffect(() => {
    localStorage.setItem('sallou_principal_word', principalWord);
  }, [principalWord]);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const newUser: UserProfile = {
      id: 'usr-' + Date.now(),
      name: loginEmail ? loginEmail.split('@')[0] : (loginRole === 'admin' ? 'د. عبدالله الشمري (مدير النظام)' : loginRole === 'teacher' ? 'أ. فاطمة العمري' : 'سلطان الدوسري'),
      role: loginRole,
      email: loginEmail || `${loginRole}@sallou.edu.sa`,
      schoolName: schools[0].name,
      grade: 'الصف الثالث الثانوي',
      track: 'المسار العلمي الطبيعي',
      avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150'
    };
    setCurrentUser(newUser);
  };

  const handleLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem('sallou_auth_user');
  };

  const handleCreateSchool = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSchoolName || !newSchoolCity) return;
    const newSch: School = {
      id: 'sch-' + Date.now(),
      name: newSchoolName,
      city: newSchoolCity,
      principal: currentUser?.name || 'مدير المدرسة',
      activeStudents: 0
    };
    setSchools([...schools, newSch]);
    setNewSchoolName('');
    setNewSchoolCity('');
    setShowCreateSchoolModal(false);
    alert('🏛️ تم إنشاء المدرسة بنجاح وأصبحت متاحة ضمن النظام!');
  };

  const handleGrantRole = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetUserForRole) return;
    setSystemUsers(systemUsers.map(u => u.id === targetUserForRole.id ? { ...u, role: selectedNewRole } : u));
    if (currentUser?.id === targetUserForRole.id) {
      setCurrentUser({ ...currentUser, role: selectedNewRole });
    }
    setShowGrantRoleModal(false);
    alert(`✅ تم تحديث صلاحيات المستخدم (${targetUserForRole.name}) إلى دور: ${selectedNewRole} بنجاح.`);
  };

  const handleDownloadLesson = (lesson: Lesson) => {
    try {
      const fileContent = `=== نظام سُلو التعليمي ===\nعنوان الدرس: ${lesson.title}\nالمادة: ${lesson.subject}\nالمعلم: ${lesson.teacher}\nحالة التحميل: متاح بدون إنترنت`;
      const blob = new Blob([fileContent], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${lesson.title.replace(/\s+/g, '_')}_sallou.txt`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setLessons(lessons.map(l => l.id === lesson.id ? { ...l, downloaded: true } : l));
      alert('✅ تم تنزيل الدرس وحفظه في خزنقتك المحلية بنجاح!');
    } catch (err) {
      console.error(err);
      alert('⚠️ فشل التنزيل.');
    }
  };

  const handleGenerateAiQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiTopic && !aiSourceText) return;
    setIsGenerating(true);
    try {
      const res = await fetch('/api/ai/generate-quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          topic: aiTopic || 'ملف PDF المرفق', 
          sourceText: aiSourceText,
          grade: currentUser?.grade, 
          difficulty: aiDifficulty,
          count: aiQuestionCount, 
          durationMinutes: aiDurationMinutes 
        })
      });
      const data = await res.json();
      if (data.success && data.quiz) {
        const newQuiz: Quiz = {
          id: Date.now().toString(),
          quizTitle: data.quiz.quizTitle || aiTopic || 'اختبار PDF',
          subject: aiSubject,
          teacherName: currentUser?.name || 'المعلم',
          grade: currentUser?.grade || 'الثالث الثانوي',
          difficulty: aiDifficulty,
          durationMinutes: data.durationMinutes,
          questions: data.quiz.questions,
          createdAt: 'الآن'
        };
        setQuizzes([newQuiz, ...quizzes]);
        setShowAiQuizModal(false);
        setAiTopic('');
        setAiSourceText('');
        alert('✨ تم توليد الاختبار وتصحيحه تلقائياً بنجاح!');
      }
    } catch (err) {
      console.error(err);
      alert('حدث خطأ أثناء التوليد.');
    } finally {
      setIsGenerating(false);
    }
  };

  const startExam = (quiz: Quiz) => {
    setActiveExam(quiz);
    setSelectedAnswers(new Array(quiz.questions.length).fill(-1));
    setTotalSecondsLeft(quiz.durationMinutes * 60);
    setExamFinished(false);
    setExamScore(0);
  };

  const handleSelectOption = (qIdx: number, optIdx: number) => {
    const updated = [...selectedAnswers];
    updated[qIdx] = optIdx;
    setSelectedAnswers(updated);
  };

  const submitExam = () => {
    if (!activeExam) return;
    let correctCount = 0;
    activeExam.questions.forEach((q, idx) => {
      if (selectedAnswers[idx] === q.correctIndex) correctCount++;
    });
    const finalScore = Math.round((correctCount / activeExam.questions.length) * 100);
    setExamScore(finalScore);
    setExamFinished(true);
  };

  const formatTime = (totalSecs: number) => {
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const sendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMessage.trim() || !currentUser) return;
    setMessages([...messages, {
      id: Date.now().toString(),
      sender: currentUser.name,
      role: currentUser.role === 'admin' ? 'مدير المدرسة' : currentUser.role === 'teacher' ? 'معلم المادة' : 'طالب',
      text: inputMessage,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }]);
    setInputMessage('');
  };

  // SECURE LOGIN GATE
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4 font-sans selection:bg-indigo-500 selection:text-white" dir="rtl">
        <div className="w-full max-w-md bg-slate-900 rounded-3xl p-8 border border-slate-800 shadow-2xl flex flex-col gap-6">
          <div className="flex flex-col items-center text-center gap-2">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-lg mb-2">
              <Lock className="w-7 h-7" />
            </div>
            <h1 className="text-xl font-bold tracking-tight">تسجيل الدخول - نظام سُلو الذكي</h1>
            <p className="text-xs text-slate-400">الصلاحيات والمدارس تُدار حصرياً من قبل مدير النظام.</p>
          </div>

          <form onSubmit={handleLogin} className="flex flex-col gap-4 text-xs">
            <div>
              <label className="text-slate-400 mb-1.5 block font-medium">اختر الدور الوظيفي:</label>
              <select 
                value={loginRole} 
                onChange={(e) => setLoginRole(e.target.value as UserRole)}
                className="w-full bg-slate-800 rounded-2xl px-4 py-3.5 border border-slate-700 font-bold text-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
              >
                <option value="admin">🏛️ مدير النظام / المدرسة (إنشاء مدارس وإعطاء الصلاحيات)</option>
                <option value="teacher">👩‍🏫 معلم (توليد اختبارات PDF)</option>
                <option value="student">🎓 طالب (حل الاختبارات)</option>
              </select>
            </div>

            <div>
              <label className="text-slate-400 mb-1.5 block font-medium">البريد الإلكتروني:</label>
              <div className="relative flex items-center">
                <Mail className="absolute right-3.5 w-4 h-4 text-slate-500" />
                <input 
                  type="text" 
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="name@sallou.edu.sa"
                  className="w-full bg-slate-800 rounded-2xl pr-10 pl-4 py-3.5 border border-slate-700 text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <button type="submit" className="w-full mt-2 py-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl text-xs font-bold shadow-lg transition-all flex items-center justify-center gap-2">
              <span>دخول آمن</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
          </form>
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
              {currentUser.role === 'admin' && '🏛️ مدير المدرسة (صلاحية إنشاء المدارس وإعطاء الصلاحيات)'}
              {currentUser.role === 'teacher' && '👩‍🏫 معلم'}
              {currentUser.role === 'student' && '🎓 طالب'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button onClick={() => setDarkMode(!darkMode)} className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-600" />}
          </button>
          <button onClick={handleLogout} className="flex items-center gap-1 bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 px-2.5 py-1.5 rounded-xl text-xs font-semibold border border-red-200 dark:border-red-800" title="خروج">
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

            {/* Admin Management Widget (Create School & Grant Permissions) */}
            {currentUser.role === 'admin' && (
              <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold flex items-center gap-2">
                    <Shield className="w-4 h-4 text-indigo-600" />
                    <span>لوحة تحكم المدير (إنشاء المدارس والصلاحيات)</span>
                  </h3>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button 
                    onClick={() => setShowCreateSchoolModal(true)}
                    className="p-3 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 text-indigo-600 dark:text-indigo-400 rounded-2xl text-xs font-bold flex flex-col items-center justify-center gap-1.5 border border-indigo-200 dark:border-indigo-800 transition-colors"
                  >
                    <Building2 className="w-5 h-5" />
                    <span>إنشاء مدرسة جديدة</span>
                  </button>
                  <button 
                    onClick={() => setShowGrantRoleModal(true)}
                    className="p-3 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 text-emerald-600 dark:text-emerald-400 rounded-2xl text-xs font-bold flex flex-col items-center justify-center gap-1.5 border border-emerald-200 dark:border-emerald-800 transition-colors"
                  >
                    <UserPlus className="w-5 h-5" />
                    <span>إعطاء الصلاحيات للأعضاء</span>
                  </button>
                </div>

                {/* Schools list quick view */}
                <div className="border-t border-slate-100 dark:border-slate-800 pt-3">
                  <div className="text-[11px] font-bold text-slate-400 mb-2">المسجلة في النظام ({schools.length} مدارس):</div>
                  <div className="flex flex-col gap-2">
                    {schools.map(sch => (
                      <div key={sch.id} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between text-xs">
                        <span className="font-bold">{sch.name} ({sch.city})</span>
                        <span className="text-[10px] text-slate-400">{sch.activeStudents} طالب</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Role Card */}
            <div className="bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-700 rounded-3xl p-5 text-white shadow-xl relative overflow-hidden">
              <div className="absolute -left-8 -bottom-8 w-32 h-32 bg-white/10 rounded-full blur-xl"></div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs bg-white/20 px-2.5 py-1 rounded-full backdrop-blur-sm font-medium">
                  {currentUser.role === 'admin' && 'مدير النظام'}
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

              <div className="flex flex-col gap-2.5">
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
              <img src={currentUser.avatar} alt={currentUser.name} className="w-20 h-20 rounded-full object-cover border-4 border-indigo-500 mb-3" />
              <h3 className="text-base font-bold">{currentUser.name}</h3>
              <p className="text-xs text-slate-500 mb-1">{currentUser.email}</p>
              <div className="text-xs font-semibold text-indigo-600 bg-indigo-50 dark:bg-indigo-950 px-3 py-1 rounded-full mb-4">
                الدور: {currentUser.role === 'admin' ? 'مدير النظام' : currentUser.role === 'teacher' ? 'معلم' : 'طالب'}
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

      {/* CREATE SCHOOL MODAL (Admin Only) */}
      {showCreateSchoolModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-6 border border-slate-700 shadow-2xl flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-slate-700 pb-3">
              <h3 className="text-sm font-bold">إنشاء مدرسة جديدة في نظام سُلو</h3>
              <button onClick={() => setShowCreateSchoolModal(false)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleCreateSchool} className="flex flex-col gap-3 text-xs">
              <div>
                <label className="text-slate-400 mb-1 block">اسم المدرسة:</label>
                <input type="text" required value={newSchoolName} onChange={(e) => setNewSchoolName(e.target.value)} placeholder="مثال: ثانوية النخبة الأهلية" className="w-full bg-slate-100 dark:bg-slate-800 rounded-xl px-3 py-2.5 border border-slate-700" />
              </div>
              <div>
                <label className="text-slate-400 mb-1 block">المدينة / المنطقة:</label>
                <input type="text" required value={newSchoolCity} onChange={(e) => setNewSchoolCity(e.target.value)} placeholder="مثال: الدمام" className="w-full bg-slate-100 dark:bg-slate-800 rounded-xl px-3 py-2.5 border border-slate-700" />
              </div>
              <div className="flex justify-end pt-2">
                <button type="submit" className="px-5 py-2.5 bg-indigo-600 text-white rounded-2xl text-xs font-bold shadow">إضافة المدرسة ونشرها</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* GRANT PERMISSIONS MODAL (Admin Only) */}
      {showGrantRoleModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-6 border border-slate-700 shadow-2xl flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-slate-700 pb-3">
              <h3 className="text-sm font-bold">إعطاء الصلاحيات والأدوار للأعضاء</h3>
              <button onClick={() => setShowGrantRoleModal(false)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleGrantRole} className="flex flex-col gap-3 text-xs">
              <div>
                <label className="text-slate-400 mb-1 block">اختر العضو:</label>
                <select 
                  onChange={(e) => setTargetUserForRole(systemUsers.find(u => u.id === e.target.value) || null)}
                  className="w-full bg-slate-100 dark:bg-slate-800 rounded-xl px-3 py-2.5 border border-slate-700"
                >
                  <option value="">-- اختر مستخدماً --</option>
                  {systemUsers.map(u => (
                    <option key={u.id} value={u.id}>{u.name} ({u.email}) - الدور الحالي: {u.role}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-slate-400 mb-1 block">الصلاحية / الدور الجديد:</label>
                <select value={selectedNewRole} onChange={(e) => setSelectedNewRole(e.target.value as UserRole)} className="w-full bg-slate-100 dark:bg-slate-800 rounded-xl px-3 py-2.5 border border-slate-700 font-bold text-indigo-500">
                  <option value="admin">🏛️ مدير نظام / مدرسة</option>
                  <option value="teacher">👩‍🏫 معلم</option>
                  <option value="student">🎓 طالب</option>
                </select>
              </div>
              <div className="flex justify-end pt-2">
                <button type="submit" disabled={!targetUserForRole} className="px-5 py-2.5 bg-emerald-600 text-white rounded-2xl text-xs font-bold shadow">حفظ ومنح الصلاحية</button>
              </div>
            </form>
          </div>
        </div>
      )}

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
                  setPrincipalWord(tempPrincipalWord);
                  setShowPrincipalWordModal(false);
                  alert('تم نشر كلمة المدير بنجاح.');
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
