import React, { useState, useEffect } from 'react';
import { supabase } from './lib/supabase';
import SchoolOperations from './SchoolOperations';
import { InvitationCenter, InvitationFlow } from './InvitationFlows';
import { StudentAcademicPanel, TeacherAcademicPanel } from './RolePanels';
import { SchoolMessenger, NotificationCenter, SchoolDirectory, SchoolBrandingSettings, StaffAccessManager, LessonCenter, AccountProfileSettings } from './SchoolPortalExtras';
import { TeacherExamStudio, StudentExamPortal } from './ExamWorkflows';
import { SchoolTimetable, PlatformLibrary } from './SchoolTimetableLibrary';
import PlatformAdminDashboard from './PlatformAdminDashboard';
import { 
  BookOpen, Users, Calendar, Award, Bell, Shield, 
  Video, FileText, CheckCircle, Clock, AlertTriangle, 
  Plus, Search, LogOut, Sun, Moon, Database, ChevronLeft, 
  Download, Upload, Check, X, Eye, Send, Settings, User, 
  BarChart2, HelpCircle, Laptop, GraduationCap, Building2,
  FileCheck, Sparkles, MessageSquare, Radio, HardDrive, ShieldCheck, Edit3, Play, Timer, UserCheck, Megaphone, Lock, Mail, UserPlus, TrendingUp, CheckCircle2, BookMarked
} from 'lucide-react';

type UserRole = 'platform_admin' | 'admin' | 'vice_principal' | 'secretary' | 'academic_supervisor' | 'registrar' | 'teacher' | 'student' | 'parent';

interface UserProfile {
  id: string;
  name: string;
  role: UserRole;
  email: string;
  schoolName: string;
  grade: string;
  track: string;
  avatar: string;
  schoolLogo: string;
}

interface School {
  id: string;
  name: string;
  city: string;
  principal: string;
  activeStudents: number;
}

interface Course {
  id: string;
  courseName: string;
  grade: string;
  assignedTeacher: string;
  status: 'active' | 'pending';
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

interface ExamResult {
  id: string;
  quizTitle: string;
  subject: string;
  score: number;
  date: string;
  status: 'passed' | 'excellent';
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
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [platformName, setPlatformName] = useState('نظام التعليم عن بعد للمدارس الثانوية');
  const [platformBanner, setPlatformBanner] = useState('');
  const [supportEmail, setSupportEmail] = useState('');
  const [supportPhone, setSupportPhone] = useState('');

  // Auth screen mode: 'login' or 'register'
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginOtp, setLoginOtp] = useState('');
  const [loginOtpSent, setLoginOtpSent] = useState(false);
  const PASSWORDLESS_ADMIN_EMAIL = 'khalidalbuhiri@gmail.com';
  const [loginRole, setLoginRole] = useState<UserRole>('student');
  const [registerName, setRegisterName] = useState('');
  const [registerEmail, setRegisterEmail] = useState('');
  const [registerPassword, setRegisterPassword] = useState('');
  const [registerSchoolName, setRegisterSchoolName] = useState('');
  const [registerSchoolAddress, setRegisterSchoolAddress] = useState('');
  const [registerSchoolPhone, setRegisterSchoolPhone] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const [staffMembers, setStaffMembers] = useState<any[]>([]);
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [staffRole, setStaffRole] = useState('teacher');
  const [staffPermissions, setStaffPermissions] = useState({ manage_classes: false, manage_staff: false, manage_students: false, view_grades: true, approve_grades: false, manage_attendance: false, manage_announcements: false });
  const [staffBusy, setStaffBusy] = useState(false);

  const [activeTab, setActiveTab] = useState<string>('home');
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [darkMode, setDarkMode] = useState<boolean>(false);
  const [showAiQuizModal, setShowAiQuizModal] = useState<boolean>(false);
  const [showPrincipalWordModal, setShowPrincipalWordModal] = useState<boolean>(false);
  const [showCreateCourseModal, setShowCreateCourseModal] = useState<boolean>(false);

  const [courses, setCourses] = useState<Course[]>([]);

  const [newCourseName, setNewCourseName] = useState('');
  const [newCourseGrade, setNewCourseGrade] = useState('الصف الثالث الثانوي');
  const [newCourseTeacher, setNewCourseTeacher] = useState('أ. فاطمة العمري');

  const [principalWord, setPrincipalWord] = useState<string>('مرحباً بكم في منصتنا التعليمية.');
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
  const [examAnswers, setExamAnswers] = useState<Record<number, number>>({});
  const [timeLeft, setTimeLeft] = useState<number>(300);
  const [examSubmitted, setExamSubmitted] = useState<boolean>(false);
  const [examScore, setExamScore] = useState<number>(0);

  const [examResults, setExamResults] = useState<ExamResult[]>([]);

  const [lessons, setLessons] = useState<Lesson[]>([]);

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [newMessageText, setNewMessageText] = useState('');

  useEffect(() => {
    let alive = true;
    const loadPlatformSettings = async () => {
      try {
        const { data, error } = await supabase.from('platform_settings').select('key,value')
          .in('key', ['platform_name','support_email','support_phone','announcement_banner']);
        if (error || !alive) return;
        const values = Object.fromEntries((data || []).map((row: any) => [row.key, String(row.value ?? '')]));
        if (values.platform_name) setPlatformName(values.platform_name);
        setSupportEmail(values.support_email || '');
        setSupportPhone(values.support_phone || '');
        setPlatformBanner(values.announcement_banner || '');
      } catch (err) {
        console.warn('Platform settings offline mode active', err);
      }
    };
    void loadPlatformSettings();
    try {
      const cached = localStorage.getItem('elearn_auth_user');
      if (cached && !currentUser) {
        setCurrentUser(JSON.parse(cached));
      }
    } catch (e) {
      console.warn('Cached user restore failed', e);
    }
    return () => { alive = false; };
  }, []);

  // Authenticate users through Supabase; role is always loaded from the protected profile row.
  const loadAuthenticatedProfile = async (userId: string, metadata: any = {}) => {
    const { data: initialProfile, error } = await supabase.from('profiles')
      .select('id,full_name,role,school_id,is_active,is_suspended,grade_level,academic_track,phone,avatar_path')
      .eq('id', userId).maybeSingle();
    if (error) throw error;
    if (!initialProfile) throw new Error('ملف المستخدم غير موجود في قاعدة البيانات.');
    let profile: any = initialProfile;
    const { data: platformAdmin, error: platformAdminError } = await supabase.from('platform_admins')
      .select('user_id,is_active').eq('user_id', userId).maybeSingle();
    if (platformAdminError) throw platformAdminError;
    if (platformAdmin && !platformAdmin.is_active) throw new Error('تم إيقاف صلاحيات مسؤول المنصة لهذا الحساب. راجع المسؤول الأعلى.');
    const isPlatformAdmin = Boolean(platformAdmin?.is_active);
    if (!isPlatformAdmin && !profile.school_id && metadata.school_name) {
      const { error: createError } = await supabase.rpc('create_school_for_current_user', {
        p_school_name: metadata.school_name,
        p_director_name: metadata.full_name || profile.full_name,
        p_address: metadata.school_address || null,
        p_phone: metadata.school_phone || null
      });
      if (createError) throw createError;
      const refreshed = await supabase.from('profiles').select('id,full_name,role,school_id,is_active,is_suspended,grade_level,academic_track,phone,avatar_path').eq('id', userId).single();
      if (refreshed.error) throw refreshed.error;
      profile = refreshed.data;
    }
    if (!profile.is_active || profile.is_suspended) throw new Error('هذا الحساب موقوف. يرجى مراجعة إدارة النظام أو المدرسة.');
    if (!isPlatformAdmin && !profile.school_id) throw new Error('هذا الحساب غير مرتبط بمدرسة. اطلب من مدير المدرسة إنشاء الحساب أو أكمل تسجيل المدرسة.');
    let schoolName = '';
    let schoolLogo = '';
    if (profile.school_id) {
      const { data: school, error: schoolError } = await supabase.from('schools').select('name,logo_path,is_active').eq('id', profile.school_id).single();
      if (schoolError) throw schoolError;
      if (!school.is_active) throw new Error('هذه المدرسة موقوفة حالياً من إدارة المنصة. يرجى التواصل مع الدعم.');
      schoolName = school.name;
      schoolLogo = school.logo_path || '';
    }
    const user: UserProfile = {
      id: profile.id, name: profile.full_name, role: (isPlatformAdmin ? 'platform_admin' : profile.role) as UserRole,
      email: metadata.email || loginEmail, schoolName: isPlatformAdmin ? 'إدارة منصة التعليم' : schoolName, schoolLogo, grade: profile.grade_level || '', track: profile.academic_track || '', avatar: profile.avatar_path || ''
    };
    setCurrentUser(user);
    setActiveTab(user.role === 'platform_admin' ? 'platform-admin' : user.role === 'student' ? 'student-record' : user.role === 'teacher' ? 'teacher-record' : 'home');
    localStorage.setItem('elearn_auth_user', JSON.stringify(user));
    if (user.role === 'admin') {
      const { data: members } = await supabase.from('profiles').select('id,full_name,role,phone,is_active,is_suspended,created_at').eq('school_id', profile.school_id).order('created_at', { ascending: false });
      setStaffMembers(members || []);
    }
  };

  useEffect(() => {
    if (!currentUser) return;
    let alive = true;
    (async () => {
      const { data: profile } = await supabase.from('profiles').select('school_id').eq('id', currentUser.id).single();
      if (!profile?.school_id) return;
      const { data } = await supabase.from('announcements').select('body').eq('school_id', profile.school_id).eq('title', 'كلمة مدير المدرسة').eq('is_published', true).order('created_at', { ascending: false }).limit(1).maybeSingle();
      if (alive && data?.body) { setPrincipalWord(data.body); setTempPrincipalWord(data.body); }
    })();
    return () => { alive = false; };
  }, [currentUser?.id]);

  useEffect(() => {
    if (!currentUser) { setUnreadNotifications(0); return; }
    let alive = true;
    const refresh = async () => {
      const { count } = await supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', currentUser.id).is('read_at', null);
      if (alive) setUnreadNotifications(count || 0);
    };
    refresh();
    const channel = supabase.channel('nav-notifications-' + currentUser.id)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: 'user_id=eq.' + currentUser.id }, () => refresh())
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'notifications', filter: 'user_id=eq.' + currentUser.id }, () => refresh())
      .subscribe();
    return () => { alive = false; supabase.removeChannel(channel); };
  }, [currentUser?.id]);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted || !data.session?.user) return;
      try { await loadAuthenticatedProfile(data.session.user.id, data.session.user.user_metadata); }
      catch (error) { setAuthNotice(error instanceof Error ? error.message : 'تعذر استعادة الحساب'); }
    }).finally(() => { if (mounted) setAuthMode('login'); });
    const { data: listener } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') { setCurrentUser(null); localStorage.removeItem('elearn_auth_user'); }
    });
    return () => { mounted = false; listener.subscription.unsubscribe(); };
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthNotice('');
    const normalizedEmail = loginEmail.trim().toLowerCase();
    if (normalizedEmail === PASSWORDLESS_ADMIN_EMAIL) {
      try {
        const { error } = await supabase.auth.signInWithOtp({
          email: normalizedEmail,
          options: { shouldCreateUser: false }
        });
        if (error) throw error;
        setLoginOtpSent(true);
        setAuthNotice('أرسلنا رمز تحقق إلى بريدك الإلكتروني. أدخل الرمز لإكمال الدخول.');
      } catch (error) {
        setAuthNotice(error instanceof Error ? error.message : 'تعذر إرسال رمز التحقق.');
      }
      return;
    }
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email: normalizedEmail, password: loginPassword });
      if (error || !data.user) { setAuthNotice(error?.message || 'تعذر تسجيل الدخول.'); return; }
      try { await loadAuthenticatedProfile(data.user.id, data.user.user_metadata); }
      catch (profileError) { await supabase.auth.signOut(); setAuthNotice(profileError instanceof Error ? profileError.message : 'تعذر تحميل ملف الحساب.'); }
    } catch (error) { setAuthNotice(error instanceof Error ? error.message : 'تعذر الاتصال بخدمة تسجيل الدخول.'); }
  };

  const verifyPasswordlessAdminOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthNotice('');
    try {
      const { data, error } = await supabase.auth.verifyOtp({
        email: PASSWORDLESS_ADMIN_EMAIL,
        token: loginOtp.trim(),
        type: 'email'
      });
      if (error || !data.user) throw error || new Error('رمز التحقق غير صحيح.');
      await loadAuthenticatedProfile(data.user.id, data.user.user_metadata);
      setLoginOtp('');
      setLoginOtpSent(false);
    } catch (error) {
      setAuthNotice(error instanceof Error ? error.message : 'تعذر التحقق من الرمز.');
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthNotice('');
    if (registerSchoolName.trim().length < 3) {
      setAuthNotice('يرجى إدخال اسم المدرسة بشكل صحيح.');
      return;
    }
    try {
      const { data, error } = await supabase.auth.signUp({
        email: registerEmail.trim(), password: registerPassword,
        options: { data: {
          full_name: registerName.trim(), school_name: registerSchoolName.trim(),
          school_address: registerSchoolAddress.trim(), school_phone: registerSchoolPhone.trim()
        } }
      });
      if (error || !data.user) { setAuthNotice(error?.message || 'تعذر إنشاء حساب المدير.'); return; }
      if (!data.session) {
        setAuthNotice('تم إنشاء حساب المدير. تحقق من بريدك الإلكتروني لتفعيل الحساب، ثم سجّل الدخول لإكمال تأسيس المدرسة.');
        setAuthMode('login');
        return;
      }
      await loadAuthenticatedProfile(data.user.id, data.user.user_metadata);
    } catch (error) {
      setAuthNotice(error instanceof Error ? error.message : 'تعذر تأسيس المدرسة. حاول مرة أخرى.');
    }
  };

  const toggleSchoolStaff = async (member: any) => {
    if (member.id === currentUser?.id || member.role === 'admin') return;
    const suspend = member.is_active && !member.is_suspended;
    const reason = suspend ? (window.prompt('سبب تعليق الحساب (اختياري):') || 'قرار إداري') : '';
    try {
      const { data, error } = await supabase.functions.invoke('school-user-admin', {
        body: { action: 'set_status', userId: member.id, suspended: suspend, reason }
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setAuthNotice(suspend ? 'تم تعليق الحساب بنجاح.' : 'تمت إعادة تفعيل الحساب.');
      const { data: members } = await supabase.from('profiles').select('id,full_name,role,phone,is_active,is_suspended,created_at').eq('school_id', (await supabase.from('profiles').select('school_id').eq('id', currentUser?.id).single()).data?.school_id);
      setStaffMembers(members || []);
    } catch (error) {
      setAuthNotice(error instanceof Error ? error.message : 'تعذر تحديث حالة الحساب');
    }
  };

  const createSchoolStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setStaffBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke('school-user-admin', {
        body: { fullName: staffName, email: staffEmail, password: staffPassword, role: staffRole, permissions: staffPermissions }
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setAuthNotice('تم إنشاء الحساب وربطه بالمدرسة بنجاح.');
      setStaffName(''); setStaffEmail(''); setStaffPassword('');
      const { data: members } = await supabase.from('profiles').select('id,full_name,role,phone,is_active,is_suspended,created_at').eq('school_id', (await supabase.from('profiles').select('school_id').eq('id', currentUser?.id).single()).data?.school_id);
      setStaffMembers(members || []);
    } catch (error) { setAuthNotice(error instanceof Error ? error.message : 'تعذر إنشاء الحساب'); }
    finally { setStaffBusy(false); }
  };

  const publishPrincipalWord = async () => {
    if (!currentUser || currentUser.role !== 'admin') return;
    const { data: profile, error: profileError } = await supabase.from('profiles').select('school_id').eq('id', currentUser.id).single();
    if (profileError || !profile?.school_id) { setAuthNotice(profileError?.message || 'تعذر تحديد المدرسة.'); return; }
    const { error } = await supabase.from('announcements').insert({
      school_id: profile.school_id, created_by: currentUser.id,
      title: 'كلمة مدير المدرسة', body: tempPrincipalWord.trim(), audience: 'all',
      is_published: true, published_at: new Date().toISOString()
    });
    if (error) { setAuthNotice(error.message); return; }
    setPrincipalWord(tempPrincipalWord.trim());
    setShowPrincipalWordModal(false);
    setAuthNotice('تم حفظ إعلان المدير في قاعدة البيانات ونشره للمدرسة.');
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setCurrentUser(null);
    localStorage.removeItem('elearn_auth_user');
  };

  // Timer effect for exams
  useEffect(() => {
    if (activeExam && !examSubmitted && timeLeft > 0) {
      const timer = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            clearInterval(timer);
            submitExam();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [activeExam, examSubmitted, timeLeft]);

  const startQuizExam = (quiz: Quiz) => {
    setActiveExam(quiz);
    setExamAnswers({});
    setTimeLeft(quiz.durationMinutes * 60);
    setExamSubmitted(false);
    setExamScore(0);
  };

  const submitExam = () => {
    if (!activeExam) return;
    let correctCount = 0;
    activeExam.questions.forEach((q, idx) => {
      if (examAnswers[idx] === q.correctIndex) {
        correctCount++;
      }
    });
    const percentage = Math.round((correctCount / activeExam.questions.length) * 100);
    setExamScore(percentage);
    setExamSubmitted(true);

    const newResult: ExamResult = {
      id: 'res-' + Date.now(),
      quizTitle: activeExam.quizTitle,
      subject: activeExam.subject,
      score: percentage,
      date: 'الآن',
      status: percentage >= 85 ? 'excellent' : 'passed'
    };
    setExamResults([newResult, ...examResults]);
  };

  const downloadLessonOffline = (id: string) => {
    setLessons(lessons.map(l => l.id === id ? { ...l, downloaded: true } : l));
    const dummyContent = "محتوى الدرس التعليمي للمدارس الثانوية - نسخة غير متصلة بالإنترنت";
    const blob = new Blob([dummyContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lesson_${id}_elearn.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const sendChatMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessageText.trim() || !currentUser) return;
    const msg: ChatMessage = {
      id: 'msg-' + Date.now(),
      sender: currentUser.name,
      role: currentUser.role === 'admin' ? 'مدير المدرسة' : currentUser.role === 'teacher' ? 'معلم' : 'طالب',
      text: newMessageText,
      time: new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })
    };
    setChatMessages([...chatMessages, msg]);
    setNewMessageText('');
  };

  const handleGenerateAiQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsGenerating(true);
    try {
      const res = await fetch('/api/ai/generate-quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: aiTopic,
          sourceText: aiSourceText,
          grade: currentUser?.grade || 'الصف الثالث الثانوي',
          difficulty: aiDifficulty,
          count: aiQuestionCount,
          durationMinutes: aiDurationMinutes
        })
      });
      const data = await res.json();
      if (data.success && data.quiz) {
        const newQuiz: Quiz = {
          id: 'q-' + Date.now(),
          quizTitle: data.quiz.quizTitle || aiTopic || 'اختبار تقويمي بالذكاء الاصطناعي',
          subject: aiSubject,
          teacherName: currentUser?.name || 'أ. فاطمة العمري',
          grade: currentUser?.grade || 'الصف الثالث الثانوي',
          difficulty: aiDifficulty,
          durationMinutes: data.durationMinutes,
          questions: data.quiz.questions,
          createdAt: 'الآن'
        };
        setQuizzes([newQuiz, ...quizzes]);
        setShowAiQuizModal(false);
        setAiTopic('');
        setAiSourceText('');
      } else {
        alert(data.error || 'فشل توليد الاختبار بالذكاء الاصطناعي');
      }
    } catch (err) {
      console.error(err);
      alert('حدث خطأ أثناء الاتصال بخادم الذكاء الاصطناعي');
    } finally {
      setIsGenerating(false);
    }
  };

  const invitationToken = new URLSearchParams(window.location.search).get('invite');
  if (!currentUser) {
    if (invitationToken) return <InvitationFlow token={invitationToken} />;
    return (
      <div className={`app-auth-shell min-h-screen ${darkMode ? 'dark bg-slate-900 text-slate-100' : 'bg-gradient-to-br from-indigo-50 via-slate-50 to-blue-50 text-slate-800'} flex items-center justify-center p-4 font-sans`} dir="rtl">
        <div className="fixed top-0 inset-x-0 z-20 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur dark:border-slate-700 dark:bg-slate-800/90">
          <span className="font-black text-indigo-700 dark:text-indigo-300">{platformName}</span>
          <button type="button" onClick={() => { setAuthMode('login'); document.getElementById('login-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }} className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white shadow-sm">تسجيل الدخول</button>
        </div>
        <div className="w-full max-w-md bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-100 dark:border-slate-700 p-8">
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-gradient-to-tr from-blue-600 to-indigo-600 rounded-2xl mx-auto flex items-center justify-center text-white shadow-lg mb-4">
              <GraduationCap className="w-9 h-9" />
            </div>
            <h1 className="text-2xl font-black bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">{platformName}</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">منصة تعليمية متكاملة لإدارة المقررات، الاختبارات الذكية، وحسابات الطلاب</p>
            {platformBanner && <div className="mt-4 rounded-xl border border-indigo-100 bg-indigo-50 px-4 py-3 text-xs leading-6 text-indigo-800">{platformBanner}</div>}
          </div>

          <div className="mb-6 rounded-xl border border-indigo-100 bg-indigo-50 px-4 py-3 text-xs leading-6 text-indigo-800 dark:border-indigo-900 dark:bg-indigo-950 dark:text-indigo-200">
            تسجيل الدخول مخصص للحسابات المعتمدة. الطلاب والمعلمون والموظفون ينضمون عبر رابط دعوة من المدير. تأسيس المدارس وتعيين المديرين يتم حصرياً من الإدارة المركزية للمنصة.
          </div>

          {authNotice && <div className="mb-4 rounded-xl bg-blue-50 px-4 py-3 text-sm text-blue-800">{authNotice}</div>}
          {authMode === 'login' ? (
            {loginOtpSent ? (
              <form id="login-form" onSubmit={verifyPasswordlessAdminOtp} className="space-y-4">
                <div className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">تم إرسال رمز تحقق إلى {PASSWORDLESS_ADMIN_EMAIL}. لا تشارك الرمز مع أي شخص.</div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">رمز التحقق المرسل إلى البريد</label>
                <input type="text" inputMode="numeric" autoComplete="one-time-code" required maxLength={8} value={loginOtp} onChange={(e) => setLoginOtp(e.target.value)} placeholder="أدخل رمز البريد" className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 text-center tracking-[0.3em] text-lg" />
                <button type="submit" className="w-full py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold rounded-xl">تحقق وادخل إلى المنصة</button>
                <button type="button" onClick={() => { setLoginOtpSent(false); setLoginOtp(''); setAuthNotice(''); }} className="w-full py-2 text-sm text-slate-500">العودة</button>
              </form>
            ) : (
            <form id="login-form" onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">البريد الإلكتروني أو اسم المستخدم</label>
                <div className="relative">
                  <Mail className="absolute right-3 top-3 w-5 h-5 text-slate-400" />
                  <input
                    type="email"
                    required
                    placeholder="name@school.edu.sa"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    className="w-full pr-10 pl-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              {loginEmail.trim().toLowerCase() !== PASSWORDLESS_ADMIN_EMAIL && <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">كلمة المرور</label>
                <div className="relative">
                  <Lock className="absolute right-3 top-3 w-5 h-5 text-slate-400" />
                  <input
                    type="password"
                    required
                    placeholder="••••••••"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="w-full pr-10 pl-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>}
              <button
                type="submit"
                className="w-full py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold rounded-xl shadow-lg hover:opacity-95 transition-all text-sm"
              >
                {loginEmail.trim().toLowerCase() === PASSWORDLESS_ADMIN_EMAIL ? 'إرسال رمز الدخول إلى البريد' : 'الدخول إلى المنصة التعليمية'}
              </button>
            </form>
            )}
          ) : (
            <form onSubmit={handleRegister} className="space-y-4">
              <button type="button" onClick={() => setAuthMode('login')} className="mb-2 text-xs font-bold text-indigo-600 underline">العودة إلى تسجيل الدخول</button>
              <div className="rounded-xl bg-emerald-50 p-3 text-xs leading-6 text-emerald-800">هذه الصفحة مخصصة لتأسيس مدرسة جديدة وإنشاء حساب مديرها الأول. بعد التأسيس، يصدر المدير روابط الدعوة لبقية المستخدمين.</div>
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">الاسم الكامل</label>
                <div className="relative">
                  <User className="absolute right-3 top-3 w-5 h-5 text-slate-400" />
                  <input
                    type="text"
                    required
                    placeholder="أدخل اسمك الكامل"
                    value={registerName}
                    onChange={(e) => setRegisterName(e.target.value)}
                    className="w-full pr-10 pl-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">اسم المدرسة</label>
                <input type="text" required value={registerSchoolName} onChange={(e) => setRegisterSchoolName(e.target.value)} placeholder="اسم المدرسة الرسمي" className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">عنوان المدرسة</label>
                <input type="text" value={registerSchoolAddress} onChange={(e) => setRegisterSchoolAddress(e.target.value)} placeholder="المدينة / المنطقة" className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">هاتف المدرسة</label>
                <input type="tel" value={registerSchoolPhone} onChange={(e) => setRegisterSchoolPhone(e.target.value)} placeholder="اختياري" className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">البريد الإلكتروني المدرسي</label>
                <div className="relative">
                  <Mail className="absolute right-3 top-3 w-5 h-5 text-slate-400" />
                  <input
                    type="email"
                    required
                    placeholder="student@school.edu.sa"
                    value={registerEmail}
                    onChange={(e) => setRegisterEmail(e.target.value)}
                    className="w-full pr-10 pl-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">كلمة المرور الجديدة</label>
                <div className="relative">
                  <Lock className="absolute right-3 top-3 w-5 h-5 text-slate-400" />
                  <input
                    type="password"
                    required
                    placeholder="••••••••"
                    value={registerPassword}
                    onChange={(e) => setRegisterPassword(e.target.value)}
                    className="w-full pr-10 pl-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold rounded-xl shadow-lg hover:opacity-95 transition-all text-sm flex items-center justify-center gap-2"
              >
                <UserPlus className="w-5 h-5" />
                إنشاء حساب وتسجيل الدخول
              </button>
            </form>
          )}

          <div className="mt-6 space-y-1 text-center text-xs text-slate-400">
            <p>{platformName} © 2026</p>
            {(supportEmail || supportPhone) && <p>الدعم الفني: {supportEmail}{supportEmail && supportPhone ? ' · ' : ''}{supportPhone}</p>}
          </div>
        </div>
      </div>
    );
  }

  if (currentUser.role === 'platform_admin') {
    return <PlatformAdminDashboard user={currentUser} onLogout={handleLogout} />;
  }

  return (
    <div className={`app-shell min-h-screen ${darkMode ? 'dark bg-slate-900 text-slate-100' : 'bg-slate-50 text-slate-800'} font-sans flex flex-col`} dir="rtl">
      {/* Top Header */}
      <header className="app-topbar bg-white/95 dark:bg-slate-800/95 backdrop-blur border-b border-slate-200 dark:border-slate-700 sticky top-0 z-30 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {currentUser.schoolLogo ? <img src={currentUser.schoolLogo} alt="شعار المدرسة" className="h-10 w-10 rounded-xl border bg-white object-contain p-1 shadow"/> : <div className="w-10 h-10 bg-gradient-to-tr from-blue-600 to-indigo-600 rounded-xl flex items-center justify-center text-white shadow"><GraduationCap className="w-6 h-6" /></div>}
            <div>
              <span className="font-black text-lg bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">نظام التعليم الثانوي</span>
              <span className="text-xs bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-full mr-2 font-bold">
                {({admin:'مدير المدرسة',vice_principal:'وكيل المدرسة',secretary:'السكرتارية',academic_supervisor:'مشرف أكاديمي',registrar:'مسؤول التسجيل',teacher:'معلم',student:'طالب',parent:'ولي أمر'} as Record<string,string>)[currentUser.role] || 'مستخدم'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button
              onClick={() => setDarkMode(!darkMode)}
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 transition"
              title="تغيير المظهر"
            >
              {darkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>

            <button onClick={() => setActiveTab('notifications')} className="relative p-2.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-200" title="الإشعارات" aria-label="فتح الإشعارات">
              <Bell className="w-5 h-5" />
              {unreadNotifications > 0 && <span className="absolute -top-1 -left-1 min-w-5 h-5 px-1 rounded-full bg-rose-600 text-white text-[10px] font-black flex items-center justify-center">{unreadNotifications > 99 ? '99+' : unreadNotifications}</span>}
            </button>

            <button
              onClick={handleLogout}
              className="p-2 rounded-xl bg-rose-50 dark:bg-rose-900/30 text-rose-600 hover:bg-rose-100 transition"
              title="تسجيل الخروج"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Role-aware navigation sidebar */}
      <div className="app-sidebar bg-white/95 dark:bg-slate-800/95 backdrop-blur border-b border-slate-200 dark:border-slate-700 px-4 md:fixed md:right-0 md:top-16 md:bottom-0 md:z-20 md:w-64 md:overflow-y-auto md:border-l md:shadow-lg">
        <div className="max-w-7xl mx-auto flex gap-2 overflow-x-auto py-2 md:flex-col md:py-5 md:px-1">
          <button onClick={() => setActiveTab('settings')} className="mb-3 hidden md:flex w-full items-center gap-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-3 text-right">
            <span className="h-12 w-12 shrink-0 overflow-hidden rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center">
              {currentUser.avatar ? <img src={currentUser.avatar} alt={currentUser.name} className="h-full w-full object-cover"/> : <User className="h-6 w-6"/>}
            </span>
            <span className="min-w-0 flex-1"><span className="block truncate text-sm font-black">{currentUser.name}</span><span className="block truncate text-[11px] text-slate-500">{currentUser.schoolName}</span><span className="block text-[10px] font-bold text-indigo-600">الملف الشخصي</span></span>
          </button>
          <button
            onClick={() => setActiveTab('home')}
            className={`side-nav-item px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition ${activeTab === 'home' ? 'bg-indigo-600 text-white shadow' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'}`}
          >
            <BookOpen className="w-4 h-4" />
            الرئيسية والإعلانات
          </button>
          <button
            onClick={() => setActiveTab('courses')}
            className={`side-nav-item px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition ${activeTab === 'courses' ? 'bg-indigo-600 text-white shadow' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'}`}
          >
            <BookMarked className="w-4 h-4" />
            المقررات والدروس
          </button>
          <button
            onClick={() => setActiveTab('quizzes')}
            className={`side-nav-item px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition ${activeTab === 'quizzes' ? 'bg-indigo-600 text-white shadow' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'}`}
          >
            <Sparkles className="w-4 h-4" />
            الاختبارات الذكية والتقييم
          </button>
          <button
            onClick={() => setActiveTab('messages')}
            className={`side-nav-item px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition ${activeTab === 'messages' ? 'bg-indigo-600 text-white shadow' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'}`}
          >
            <MessageSquare className="w-4 h-4" />
            المراسلات الفورية
          </button>
          <button onClick={() => setActiveTab('notifications')} className="side-nav-item" data-active={activeTab === "notifications"}><Bell className="h-4 w-4"/><span className="flex-1 text-right">الإشعارات</span>{unreadNotifications>0&&<span className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] text-white">{unreadNotifications>99?'99+':unreadNotifications}</span>}</button>
          {currentUser.role === 'admin' && <button onClick={() => setActiveTab('school-directory')} className="side-nav-item" data-active={activeTab === "school-directory"}><Building2 className="h-4 w-4"/>دليل المدارس والتواصل</button>}
          <button onClick={() => setActiveTab('lesson-center')} className="side-nav-item" data-active={activeTab === "lesson-center"}><Video className="h-4 w-4"/>المحاضرات والروابط</button>
          <button onClick={() => setActiveTab('timetable')} className="side-nav-item" data-active={activeTab === "timetable"}><Calendar className="h-4 w-4"/>الجدول المدرسي</button>
          <button onClick={() => setActiveTab('library')} className="side-nav-item" data-active={activeTab === "library"}><BookOpen className="h-4 w-4"/>المكتبة التعليمية</button>
          {['admin','vice_principal','secretary','academic_supervisor','registrar','teacher'].includes(currentUser.role) && (
            <button
              onClick={() => setActiveTab('operations')}
              className={`side-nav-item px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition ${activeTab === 'operations' ? 'bg-indigo-600 text-white shadow' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'}`}
            >
              <Building2 className="w-4 h-4" />
              إدارة المدرسة الشاملة
            </button>
          )}
          {currentUser.role === 'admin' && (
            <button
              onClick={() => setActiveTab('admin')}
              className={`side-nav-item px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition ${activeTab === 'admin' ? 'bg-indigo-600 text-white shadow' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'}`}
            >
              <ShieldCheck className="w-4 h-4" />
              لوحة تحكم المدير المعْتمدة
            </button>
          )}
          {currentUser.role === 'student' && <button onClick={() => setActiveTab('student-record')} className={`side-nav-item ${activeTab === 'student-record' ? 'side-nav-active' : ''}`}><Award className="w-4 h-4"/>السجل الأكاديمي والدرجات</button>}
          {currentUser.role === 'teacher' && <button onClick={() => setActiveTab('teacher-record')} className={`side-nav-item ${activeTab === 'teacher-record' ? 'side-nav-active' : ''}`}><BookMarked className="w-4 h-4"/>لوحة المعلم وتكليفاتي</button>}
          <button onClick={() => setActiveTab('settings')} className={`side-nav-item ${activeTab === 'settings' ? 'side-nav-active' : ''}`}><Settings className="w-4 h-4"/>الإعدادات والملف الشخصي</button>
          <div className="my-2 border-t border-slate-200 dark:border-slate-700"/>
          <button onClick={handleLogout} className="side-nav-item text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950"><LogOut className="w-4 h-4"/>تسجيل الخروج</button>
        </div>
      </div>

      {/* Main Content Area */}
      <main className="app-content flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 md:mr-64">
        {authNotice && <div className="mb-4 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-800">{authNotice}</div>}
        {/* TAB 1: HOME & PRINCIPAL WORD */}
        {activeTab === 'home' && (
          <div className="space-y-6">
            {/* Principal Announcement Banner */}
            <div className="bg-gradient-to-r from-blue-600 via-indigo-700 to-emerald-600 rounded-2xl p-6 text-white shadow-xl relative overflow-hidden">
              <div className="absolute left-0 bottom-0 opacity-10 translate-x-10 translate-y-10">
                <Megaphone className="w-64 h-64" />
              </div>
              <div className="relative z-10">
                <div className="flex items-center justify-between mb-3">
                  <span className="bg-white/20 backdrop-blur px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1">
                    <Megaphone className="w-3.5 h-3.5" />
                    كلمة مدير المدرسة (الإعلان اليومي)
                  </span>
                  {currentUser.role === 'admin' && (
                    <button
                      onClick={() => setShowPrincipalWordModal(true)}
                      className="bg-white text-indigo-700 px-3 py-1 rounded-xl text-xs font-bold shadow hover:bg-slate-100 transition"
                    >
                      تعديل الإعلان
                    </button>
                  )}
                </div>
                <h2 className="text-xl md:text-2xl font-black mb-2">مرحباً بك، {currentUser.name} في منصة التعليم عن بعد للمدارس الثانوية</h2>
                <p className="text-indigo-100 text-sm md:text-base leading-relaxed max-w-3xl">
                  {principalWord}
                </p>
              </div>
            </div>

            {/* Quick Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-500 font-bold mb-1">المقررات النشطة</div>
                  <div className="text-2xl font-black text-indigo-600">{courses.length}</div>
                </div>
                <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 rounded-xl flex items-center justify-center">
                  <BookOpen className="w-6 h-6" />
                </div>
              </div>
              <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-500 font-bold mb-1">الاختبارات المتاحة</div>
                  <div className="text-2xl font-black text-emerald-600">{quizzes.length}</div>
                </div>
                <div className="w-12 h-12 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 rounded-xl flex items-center justify-center">
                  <Sparkles className="w-6 h-6" />
                </div>
              </div>
              <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-500 font-bold mb-1">دروس الأوفلاين المحفوظة</div>
                  <div className="text-2xl font-black text-amber-600">{lessons.filter(l => l.downloaded).length}</div>
                </div>
                <div className="w-12 h-12 bg-amber-50 dark:bg-amber-900/30 text-amber-600 rounded-xl flex items-center justify-center">
                  <HardDrive className="w-6 h-6" />
                </div>
              </div>
            </div>

            {/* Recent Exam Results & Performance */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-200 dark:border-slate-700 shadow-xs">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-bold text-base flex items-center gap-2">
                    <Award className="w-5 h-5 text-indigo-600" />
                    سجل درجات الاختبارات السابقة
                  </h3>
                  <span className="text-xs text-slate-400 font-medium">محدث فورياً</span>
                </div>
                <div className="space-y-3">
                  {examResults.map((res) => (
                    <div key={res.id} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-700/50 rounded-xl border border-slate-100 dark:border-slate-700">
                      <div>
                        <div className="font-bold text-sm">{res.quizTitle}</div>
                        <div className="text-xs text-slate-500">{res.subject} • {res.date}</div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className={`px-3 py-1 rounded-full text-xs font-bold ${res.score >= 85 ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300' : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-300'}`}>
                          {res.score}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-200 dark:border-slate-700 shadow-xs">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-bold text-base flex items-center gap-2">
                    <BookOpen className="w-5 h-5 text-emerald-600" />
                    الدروس والمقررات الجاهزة للأوفلاين
                  </h3>
                  <span className="text-xs text-slate-400 font-medium">تنزيل آمن</span>
                </div>
                <div className="space-y-3">
                  {lessons.map((les) => (
                    <div key={les.id} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-700/50 rounded-xl border border-slate-100 dark:border-slate-700">
                      <div>
                        <div className="font-bold text-sm">{les.title}</div>
                        <div className="text-xs text-slate-500">{les.subject} • بواسطة {les.teacher}</div>
                      </div>
                      <button
                        onClick={() => downloadLessonOffline(les.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${les.downloaded ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30' : 'bg-indigo-600 text-white shadow'}`}
                      >
                        <Download className="w-3.5 h-3.5" />
                        {les.downloaded ? 'محفوظ أوفلاين' : 'تنزيل للتحميل'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: COURSES & LESSONS */}
        {activeTab === 'courses' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-black">المقررات الدراسية للمرحلة الثانوية</h2>
                <p className="text-xs text-slate-500">المناهج المعتمدة وتعيينات المعلمين والدروس</p>
              </div>
              {currentUser.role === 'admin' && (
                <button
                  onClick={() => setShowCreateCourseModal(true)}
                  className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold shadow flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  إنشاء مقرر جديد وتعيين معلم
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {courses.map((crs) => (
                <div key={crs.id} className="bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-200 dark:border-slate-700 shadow-xs flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300 px-3 py-1 rounded-full text-xs font-bold">
                        {crs.grade}
                      </span>
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" title="نشط"></span>
                    </div>
                    <h3 className="font-bold text-base mb-2">{crs.courseName}</h3>
                    <p className="text-xs text-slate-500 mb-4">المعلم المسؤول: <span className="font-bold text-slate-700 dark:text-slate-300">{crs.assignedTeacher}</span></p>
                  </div>
                  <div className="pt-4 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between">
                    <span className="text-xs text-slate-400">حالة المقرر: معتمد رسمياً</span>
                    <button
                      onClick={() => setActiveTab('quizzes')}
                      className="px-3 py-1.5 bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300 rounded-xl text-xs font-bold hover:bg-indigo-100 transition"
                    >
                      عرض الاختبارات
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: PERSISTENT EXAM WORKFLOWS */}
        {activeTab === 'quizzes' && (
          <div className="space-y-6">
            {(['teacher','admin','vice_principal','academic_supervisor'].includes(currentUser.role)) ? (
              <TeacherExamStudio user={currentUser} />
            ) : currentUser.role === 'student' ? (
              <StudentExamPortal user={currentUser} />
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-800">
                بوابة الاختبارات متاحة للطلاب، ومركز إعداد الاختبارات ومراجعتها متاح للمعلمين والإدارة المخولة.
              </div>
            )}
          </div>
        )}

        {/* TAB 4: CHAT & COMMUNITY */}
        {activeTab === 'chat' && (
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex flex-col h-[600px]">
            <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
              <h3 className="font-bold text-base flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-indigo-600" />
                مجتمع النقاش التفاعلي للفصل الدراسي
              </h3>
              <span className="text-xs text-emerald-600 bg-emerald-50 dark:bg-emerald-900/30 px-3 py-1 rounded-full font-bold">متصل</span>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {chatMessages.map((msg) => (
                <div key={msg.id} className="flex flex-col space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs">{msg.sender}</span>
                    <span className="text-[10px] bg-slate-100 dark:bg-slate-700 text-slate-500 px-2 py-0.5 rounded-full">{msg.role}</span>
                    <span className="text-[10px] text-slate-400">{msg.time}</span>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-900 p-3 rounded-xl text-sm max-w-xl border border-slate-100 dark:border-slate-700">
                    {msg.text}
                  </div>
                </div>
              ))}
            </div>
            <form onSubmit={sendChatMessage} className="p-4 border-t border-slate-200 dark:border-slate-700 flex gap-2">
              <input
                type="text"
                placeholder="اكتب رسالتك هنا..."
                value={newMessageText}
                onChange={(e) => setNewMessageText(e.target.value)}
                className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="submit"
                className="px-5 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-bold shadow hover:bg-indigo-700 transition flex items-center gap-1.5"
              >
                <Send className="w-4 h-4" />
                إرسال
              </button>
            </form>
          </div>
        )}

        {/* TAB 5: ADMIN DASHBOARD */}
        {activeTab === 'admin' && currentUser.role === 'admin' && (
          <div className="space-y-6">
            <InvitationCenter user={currentUser} />
            <StaffAccessManager user={currentUser} />
            <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-200 dark:border-slate-700 shadow-xs">
              <h2 className="text-xl font-black mb-4 flex items-center gap-2">
                <ShieldCheck className="w-6 h-6 text-indigo-600" />
                لوحة تحكم مدير المدرسة المعتمدة
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="p-4 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700">
                  <h4 className="font-bold text-sm mb-2 text-indigo-600">إدارة المقررات والمعلمين</h4>
                  <p className="text-xs text-slate-500 mb-4">إنشاء مقرر جديد وتعيين معلم المادة بصلاحيات الإدارة الكاملة.</p>
                  <button
                    onClick={() => setShowCreateCourseModal(true)}
                    className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold shadow"
                  >
                    إنشاء مقرر جديد
                  </button>
                </div>
                <div className="p-4 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700">
                  <h4 className="font-bold text-sm mb-2 text-emerald-600">إعلان كلمة المدير اليومية</h4>
                  <p className="text-xs text-slate-500 mb-4">تحديث إعلان وبانر الصفحة الرئيسية لجميع طلاب المدرسة والمعلمين.</p>
                  <button
                    onClick={() => setShowPrincipalWordModal(true)}
                    className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold shadow"
                  >
                    تحديث كلمة المدير
                  </button>
                </div>
              </div>
              <div className="mt-6 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-4">
                  <div><h3 className="font-black text-base">إدارة فريق المدرسة</h3><p className="text-xs text-slate-500 mt-1">إنشاء حسابات الوكلاء والسكرتارية والمسؤولين والمعلمين والطلاب.</p></div>
                  <span className="text-xs font-bold bg-blue-50 text-blue-700 rounded-full px-3 py-1.5">{staffMembers.length} حساب</span>
                </div>
                <div className="mb-5 rounded-xl border border-indigo-100 bg-indigo-50 p-4 text-xs leading-6 text-indigo-800 dark:border-indigo-900 dark:bg-indigo-950 dark:text-indigo-200">أصبح إنشاء الحسابات عبر روابط الدعوة المخصصة أعلاه. اختر فئة المستخدم والصلاحيات ثم أرسل الرابط إلى الشخص المعني.</div>
                <div className="space-y-2">
                  {staffMembers.map(member => <div key={member.id} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 dark:bg-slate-900 p-3">
                    <div><div className="font-bold text-sm">{member.full_name}</div><div className="text-xs text-slate-500">{({admin:'مدير المدرسة',vice_principal:'وكيل المدرسة',secretary:'سكرتارية',academic_supervisor:'مشرف أكاديمي',registrar:'مسؤول شؤون الطلاب',teacher:'معلم',student:'طالب',parent:'ولي أمر'} as Record<string,string>)[member.role] || member.role}</div></div>
                    <div className="flex items-center gap-2">
                      <span className={member.is_active && !member.is_suspended ? 'text-xs rounded-full px-2 py-1 bg-emerald-50 text-emerald-700' : 'text-xs rounded-full px-2 py-1 bg-rose-50 text-rose-700'}>{member.is_active && !member.is_suspended ? 'نشط' : 'موقوف'}</span>
                      {member.role !== 'admin' && member.id !== currentUser?.id && <button type="button" onClick={() => toggleSchoolStaff(member)} className="text-xs font-bold text-blue-700 hover:underline">{member.is_active && !member.is_suspended ? 'تعليق' : 'تفعيل'}</button>}
                    </div>
                  </div>)}
                  {staffMembers.length===0 && <p className="text-xs text-slate-400 text-center py-4">لا توجد حسابات أخرى في المدرسة حتى الآن.</p>}
                </div>
              </div>
            </div>
          </div>
        )}
        {activeTab === 'timetable' && <SchoolTimetable user={currentUser} />}
        {activeTab === 'library' && <PlatformLibrary user={currentUser} />}
        {activeTab === 'operations' && <SchoolOperations user={currentUser} />}
        {activeTab === 'messages' && <SchoolMessenger user={currentUser} />}
        {activeTab === 'notifications' && <NotificationCenter user={currentUser} />}
        {activeTab === 'school-directory' && currentUser.role === 'admin' && <SchoolDirectory user={currentUser} />}
        {activeTab === 'lesson-center' && <LessonCenter user={currentUser} />}
        {activeTab === 'student-record' && currentUser.role === 'student' && <StudentAcademicPanel userId={currentUser.id} name={currentUser.name} schoolName={currentUser.schoolName} grade={currentUser.grade} track={currentUser.track} />}
        {activeTab === 'teacher-record' && currentUser.role === 'teacher' && <TeacherAcademicPanel userId={currentUser.id} name={currentUser.name} schoolName={currentUser.schoolName} />}
        {activeTab === 'settings' && <section className="mx-auto max-w-3xl space-y-5">
          <AccountProfileSettings user={currentUser} />
          <SchoolBrandingSettings user={currentUser} />
          <div className="rounded-3xl border bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-800"><h2 className="mb-4 text-xl font-black">الملف الشخصي وإعدادات الحساب</h2>
            <div className="flex items-center gap-4 border-b border-slate-100 pb-5 dark:border-slate-700"><div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-700"><User className="h-7 w-7"/></div><div><div className="font-black">{currentUser.name}</div><div className="text-xs text-slate-500">{currentUser.schoolName}</div><div className="mt-1 text-xs font-bold text-indigo-600">{({admin:'مدير المدرسة',vice_principal:'وكيل المدرسة',secretary:'السكرتارية',academic_supervisor:'مشرف أكاديمي',registrar:'مسؤول التسجيل',teacher:'معلم',student:'طالب',parent:'ولي أمر'} as Record<string,string>)[currentUser.role] || currentUser.role}</div></div></div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2"><div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-900"><div className="text-xs text-slate-500">البريد الإلكتروني</div><div className="mt-1 break-all text-sm font-bold">{currentUser.email || 'غير متوفر'}</div></div><div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-900"><div className="text-xs text-slate-500">الصف / المستوى</div><div className="mt-1 text-sm font-bold">{currentUser.grade || 'غير محدد'}</div></div><div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-900"><div className="text-xs text-slate-500">المسار الدراسي</div><div className="mt-1 text-sm font-bold">{currentUser.track || 'غير محدد'}</div></div><div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-900"><div className="text-xs text-slate-500">حالة الحساب</div><div className="mt-1 text-sm font-bold text-emerald-600">نشط</div></div></div>
            <div className="mt-5 flex flex-wrap gap-2"><button onClick={()=>setDarkMode(v=>!v)} className="rounded-xl border px-4 py-2 text-sm font-bold dark:border-slate-600">{darkMode?'تفعيل المظهر الفاتح':'تفعيل المظهر الداكن'}</button><button onClick={handleLogout} className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white">تسجيل الخروج</button></div>
          </div>
        </section>}
      </main>

      {/* AI QUIZ GENERATOR MODAL */}
      {showAiQuizModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 max-w-lg w-full shadow-2xl border border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-black text-lg flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-indigo-600" />
                توليد اختبار تقويمي بالذكاء الاصطناعي (Gemini)
              </h3>
              <button onClick={() => setShowAiQuizModal(false)} className="p-1 rounded-lg text-slate-400 hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleGenerateAiQuiz} className="space-y-4">
              <div>
                <label className="block text-xs font-bold mb-1">موضوع الاختبار أو عنوان الدرس</label>
                <input
                  type="text"
                  required
                  placeholder="مثال: تفاضل الدوال المثلثية"
                  value={aiTopic}
                  onChange={(e) => setAiTopic(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">المادة الدراسية</label>
                <select
                  value={aiSubject}
                  onChange={(e) => setAiSubject(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                >
                  <option value="الرياضيات">الرياضيات المتقدمة</option>
                  <option value="الفيزياء">الفيزياء النووية</option>
                  <option value="الكيمياء">الكيمياء العضوية</option>
                  <option value="اللغة العربية">اللغة العربية</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">محتوى إضافي أو مقتطف من ملف PDF</label>
                <textarea
                  rows={3}
                  placeholder="صق نص المحتوى هنا إن وجد لتوليد الأسئلة منه..."
                  value={aiSourceText}
                  onChange={(e) => setAiSourceText(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold mb-1">مستوى الصعوبة</label>
                  <select
                    value={aiDifficulty}
                    onChange={(e) => setAiDifficulty(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                  >
                    <option value="سهل">سهل</option>
                    <option value="متوسط">متوسط</option>
                    <option value="متقدم">متقدم</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">مدة الاختبار (بالدقائق)</label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={aiDurationMinutes}
                    onChange={(e) => setAiDurationMinutes(Number(e.target.value))}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={isGenerating}
                className="w-full py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl text-sm font-bold shadow hover:opacity-95 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isGenerating ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    جاري التوليد عبر نموذج Gemini...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5" />
                    توليد الاختبار بالذكاء الاصطناعي
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* PRINCIPAL WORD EDIT MODAL */}
      {showPrincipalWordModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 max-w-lg w-full shadow-2xl border border-slate-200 dark:border-slate-700">
            <h3 className="font-black text-lg mb-4 flex items-center gap-2">
              <Megaphone className="w-5 h-5 text-indigo-600" />
              تحديث إعلان كلمة مدير المدرسة
            </h3>
            <textarea
              rows={4}
              value={tempPrincipalWord}
              onChange={(e) => setTempPrincipalWord(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm mb-4"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowPrincipalWordModal(false)}
                className="px-4 py-2 bg-slate-200 dark:bg-slate-700 rounded-xl text-xs font-bold"
              >
                إلغاء
              </button>
              <button
                onClick={() => {
                  void publishPrincipalWord();
                }}
                className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold shadow"
              >
                حفظ ونشر للجميع
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CREATE COURSE MODAL */}
      {showCreateCourseModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 max-w-lg w-full shadow-2xl border border-slate-200 dark:border-slate-700">
            <h3 className="font-black text-lg mb-4 flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-indigo-600" />
              إنشاء مقرر دراسي جديد وتعيين المعلم
            </h3>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold mb-1">اسم المقرر الدراسي</label>
                <input
                  type="text"
                  placeholder="مثال: الكيمياء العضوية المتقدمة"
                  value={newCourseName}
                  onChange={(e) => setNewCourseName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">الصف الدراسي</label>
                <select
                  value={newCourseGrade}
                  onChange={(e) => setNewCourseGrade(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                >
                  <option value="الصف الأول الثانوي">الصف الأول الثانوي</option>
                  <option value="الصف الثاني الثانوي">الصف الثاني الثانوي</option>
                  <option value="الصف الثالث الثانوي">الصف الثالث الثانوي</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">تعيين المعلم المسؤول</label>
                <select
                  value={newCourseTeacher}
                  onChange={(e) => setNewCourseTeacher(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                >
                  <option value="أ. فاطمة العمري">أ. فاطمة العمري (رياضيات)</option>
                  <option value="د. أحمد القحطاني">د. أحمد القحطاني (فيزياء)</option>
                  <option value="أ. سارة الشمري">أ. سارة الشمري (كيمياء)</option>
                  <option value="أ. محمد الغامدي">أ. محمد الغامدي (لغة عربية)</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  onClick={() => setShowCreateCourseModal(false)}
                  className="px-4 py-2 bg-slate-200 dark:bg-slate-700 rounded-xl text-xs font-bold"
                >
                  إلغاء
                </button>
                <button
                  onClick={() => {
                    if (!newCourseName) return;
                    const crs: Course = {
                      id: 'crs-' + Date.now(),
                      courseName: newCourseName,
                      grade: newCourseGrade,
                      assignedTeacher: newCourseTeacher,
                      status: 'active'
                    };
                    setCourses([crs, ...courses]);
                    setNewCourseName('');
                    setShowCreateCourseModal(false);
                  }}
                  className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold shadow"
                >
                  اعتماد المقرر وتعيين المعلم
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
