import React, { useState, useEffect } from 'react';
import { supabase, isSupabaseConfigured } from './lib/supabase';
import { 
  BookOpen, Users, Calendar, Award, Bell, Shield, 
  Video, FileText, CheckCircle, Clock, AlertTriangle, 
  Plus, Search, LogOut, Sun, Moon, Database, ChevronLeft, 
  Download, Upload, Check, X, Eye, Send, Settings, User, 
  BarChart2, HelpCircle, Laptop, GraduationCap, Building2,
  FileCheck, Sparkles, MessageSquare, Radio, HardDrive, ShieldCheck, Edit3, Play, Timer, UserCheck, Megaphone, Lock, Mail, UserPlus, TrendingUp, CheckCircle2, BookMarked, Wallet, LayoutDashboard
} from 'lucide-react';

type UserRole = 'admin' | 'teacher' | 'student';

interface UserProfile {
  id: string;
  name: string;
  role: UserRole;
  email: string;
  schoolName: string;
  schoolId: string;
  grade: string;
  track: string;
  avatar: string;
}

interface Course {
  id: string;
  courseName: string;
  grade: string;
  assignedTeacher: string;
  status: 'active' | 'pending';
}

interface Question {
  id?: string;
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
  status?: string;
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
  type: 'video' | 'pdf' | 'live' | 'document' | 'link';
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

interface BudgetEntry {
  id: string;
  entry_type: 'income' | 'expense';
  category: string;
  description: string | null;
  amount: number;
  entry_date: string;
}

export default function App() {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [isSigningIn, setIsSigningIn] = useState(false);

  const [activeTab, setActiveTab] = useState<string>('home');
  const [budgetEntries, setBudgetEntries] = useState<BudgetEntry[]>([]);
  const [budgetLoading, setBudgetLoading] = useState(false);
  const [budgetError, setBudgetError] = useState('');
  const [budgetSaving, setBudgetSaving] = useState(false);
  const [budgetForm, setBudgetForm] = useState({ entry_type: 'expense' as 'income' | 'expense', category: '', description: '', amount: '', entry_date: new Date().toISOString().slice(0, 10) });
  const [darkMode, setDarkMode] = useState<boolean>(false);
  const [showAiQuizModal, setShowAiQuizModal] = useState<boolean>(false);
  const [showPrincipalWordModal, setShowPrincipalWordModal] = useState<boolean>(false);
  const [showCreateCourseModal, setShowCreateCourseModal] = useState<boolean>(false);

  // Courses managed by Principal (انشاء مقرر واعتماد مدرس)
  const [courses, setCourses] = useState<Course[]>([]);
  const [teachers, setTeachers] = useState<{id:string;name:string}[]>([]);

  // New Course Form State
  const [newCourseName, setNewCourseName] = useState('');
  const [newCourseGrade, setNewCourseGrade] = useState('الصف الثالث الثانوي');
  const [newCourseTeacher, setNewCourseTeacher] = useState('');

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

  const [quizzes, setQuizzes] = useState<Quiz[]>([]);

  const [examResults, setExamResults] = useState<ExamResult[]>([]);

  const [activeExam, setActiveExam] = useState<Quiz | null>(null);
  const [activeAttemptId, setActiveAttemptId] = useState<string | null>(null);
  const [learningError, setLearningError] = useState('');
  const [selectedAnswers, setSelectedAnswers] = useState<number[]>([]);
  const [totalSecondsLeft, setTotalSecondsLeft] = useState<number>(300);
  const [examFinished, setExamFinished] = useState(false);
  const [examScore, setExamScore] = useState(0);

  const [lessons, setLessons] = useState<Lesson[]>([]);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [chatConversationId, setChatConversationId] = useState<string | null>(null);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState('');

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
    let mounted = true;

    const loadAuthenticatedProfile = async (userId: string, email: string) => {
      const { data: profile, error } = await supabase
        .from('profiles')
        .select('id, full_name, role, school_id, grade_level, academic_track, avatar_path, is_active')
        .eq('id', userId)
        .single();

      if (!mounted) return;
      if (error || !profile) {
        await supabase.auth.signOut();
        if (mounted) {
          setCurrentUser(null);
          setLoginError('لم يتم إعداد ملفك في النظام بعد. تواصل مع مدير المدرسة.');
        }
        return;
      }
      if (!profile.is_active) {
        await supabase.auth.signOut();
        if (mounted) {
          setCurrentUser(null);
          setLoginError('هذا الحساب غير مفعل. يرجى مراجعة إدارة المدرسة.');
        }
        return;
      }

      let schoolName = 'مدرستي';
      if (profile.school_id) {
        const { data: school } = await supabase
          .from('schools')
          .select('name')
          .eq('id', profile.school_id)
          .maybeSingle();
        if (school?.name) schoolName = school.name;
      }

      if (!mounted) return;
      const role = (['admin', 'teacher', 'student'].includes(profile.role) ? profile.role : 'student') as UserRole;
      setCurrentUser({
        id: profile.id,
        name: profile.full_name,
        role,
        email,
        schoolName,
        schoolId: profile.school_id || '',
        grade: profile.grade_level || '',
        track: profile.academic_track || '',
        avatar: profile.avatar_path || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150'
      });
    };

    if (isSupabaseConfigured) {
      supabase.auth.getSession().then(({ data }) => {
        if (data.session) loadAuthenticatedProfile(data.session.user.id, data.session.user.email || '');
      });
    }

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        window.setTimeout(() => loadAuthenticatedProfile(session.user.id, session.user.email || ''), 0);
      } else if (mounted) {
        setCurrentUser(null);
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (activeTab !== 'chats' || !currentUser) return;
    if (!currentUser.schoolId) {
      setChatConversationId(null);
      setMessages([]);
      setChatError('حسابك غير مرتبط بمدرسة بعد. اطلب من مدير النظام إكمال ربط الحساب بالمدرسة.');
      return;
    }
    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    setChatLoading(true);
    setChatError('');
    const loadSchoolChat = async () => {
      const { data: conversation, error: conversationError } = await supabase
        .from('conversations').select('id')
        .eq('school_id', currentUser.schoolId)
        .eq('conversation_type', 'school').maybeSingle();
      if (cancelled) return;
      if (conversationError || !conversation) {
        setChatError('لم يتم إنشاء غرفة المدرسة بعد. تحقق من إعداد المدرسة وعضوية حسابك.');
        setChatLoading(false);
        return;
      }
      setChatConversationId(conversation.id);
      const { data: rows, error: messagesError } = await supabase
        .from('messages').select('id, sender_id, body, created_at')
        .eq('conversation_id', conversation.id)
        .is('deleted_at', null)
        .order('created_at', { ascending: true }).limit(100);
      if (cancelled) return;
      if (messagesError) {
        setChatError('تعذر تحميل الرسائل. تحقق من صلاحيات عضوية المحادثة.');
        setChatLoading(false);
        return;
      }
      setMessages((rows || []).map((row: any) => ({
        id: row.id,
        sender: row.sender_id === currentUser.id ? currentUser.name : 'عضو في المدرسة',
        role: row.sender_id === currentUser.id ? 'أنت' : 'عضو',
        text: row.body,
        time: new Date(row.created_at).toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' })
      })));
      channel = supabase.channel('school-chat-' + conversation.id)
        .on('postgres_changes', {
          event: 'INSERT', schema: 'public', table: 'messages',
          filter: 'conversation_id=eq.' + conversation.id
        }, (payload) => {
          const row = payload.new as { id: string; sender_id: string; body: string; created_at: string };
          if (cancelled) return;
          setMessages((current) => current.some((item) => item.id === row.id) ? current : [...current, {
            id: row.id,
            sender: row.sender_id === currentUser.id ? currentUser.name : 'عضو في المدرسة',
            role: row.sender_id === currentUser.id ? 'أنت' : 'عضو',
            text: row.body,
            time: new Date(row.created_at).toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' })
          }]);
        })
        .subscribe((status) => {
          if ((status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') && !cancelled) {
            setChatError('تعذر الاتصال الفوري. أعد فتح المحادثات أو تحقق من إعداد Realtime.');
          }
        });
      if (!cancelled) setChatLoading(false);
    };
    loadSchoolChat().catch(() => {
      if (!cancelled) {
        setChatError('حدث خطأ أثناء فتح المحادثة.');
        setChatLoading(false);
      }
    });
    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [activeTab, currentUser?.id, currentUser?.schoolId]);

  useEffect(() => {
    if (!currentUser?.schoolId || !['home', 'quizzes', 'lessons'].includes(activeTab)) return;
    let cancelled = false;
    const loadLearningData = async () => {
      setLearningError('');
      if (activeTab === 'home' || activeTab === 'quizzes') {
        let query = supabase.from('quizzes')
          .select('id, title, difficulty, duration_minutes, status, created_at, subjects(name), quiz_questions(id, question_text, options, sort_order)')
          .eq('school_id', currentUser.schoolId)
          .order('created_at', { ascending: false });
        if (currentUser.role === 'student') {
          query = query.eq('status', 'published');
          const { data: enrollments } = await supabase.from('class_enrollments').select('class_id').eq('student_id', currentUser.id);
          const classIds = (enrollments || []).map((row: any) => row.class_id).filter(Boolean);
          query = classIds.length
            ? query.or('class_id.is.null,class_id.in.(' + classIds.join(',') + ')')
            : query.is('class_id', null);
        }
        const { data, error } = await query;
        if (cancelled) return;
        if (error) setLearningError('تعذر تحميل الاختبارات: ' + error.message);
        else setQuizzes((data || []).map((row: any) => ({
          id: row.id,
          quizTitle: row.title,
          subject: Array.isArray(row.subjects) ? row.subjects[0]?.name || 'عام' : row.subjects?.name || 'عام',
          teacherName: 'معلم المدرسة',
          grade: currentUser.grade || 'جميع الصفوف',
          difficulty: row.difficulty,
          durationMinutes: row.duration_minutes,
          createdAt: new Date(row.created_at).toLocaleDateString('ar'),
          status: row.status,
          questions: (row.quiz_questions || []).sort((a: any,b: any) => a.sort_order-b.sort_order).map((question: any) => ({
            id: question.id, questionText: question.question_text,
            options: Array.isArray(question.options) ? question.options : [],
            correctIndex: -1, explanation: ''
          }))
        })));
      }
      if (activeTab === 'home' || activeTab === 'lessons') {
        const { data, error } = await supabase.from('lessons')
          .select('id, title, content_type, external_url, storage_path, subjects(name), created_at')
          .eq('school_id', currentUser.schoolId)
          .order('created_at', { ascending: false });
        if (cancelled) return;
        if (error) setLearningError((current) => current || ('تعذر تحميل الدروس: ' + error.message));
        else {
          const mapped = await Promise.all((data || []).map(async (row: any) => {
            let url = row.external_url || '';
            if (row.storage_path) {
              const { data: signed } = await supabase.storage.from('school-materials').createSignedUrl(row.storage_path, 3600);
              if (signed?.signedUrl) url = signed.signedUrl;
            }
            return {
              id: row.id, title: row.title,
              subject: Array.isArray(row.subjects) ? row.subjects[0]?.name || 'عام' : row.subjects?.name || 'عام',
              teacher: 'معلم المدرسة', type: row.content_type, url, downloaded: false
            } as Lesson;
          }));
          if (!cancelled) setLessons(mapped);
        }
      }
      if (activeTab === 'home' && currentUser.role === 'student') {
        const { data, error } = await supabase.from('quiz_attempts')
          .select('id, score, submitted_at, quizzes(title)')
          .eq('student_id', currentUser.id).not('submitted_at', 'is', null)
          .order('submitted_at', { ascending: false }).limit(20);
        if (!cancelled && !error) setExamResults((data || []).map((row: any) => ({
          id: row.id, quizTitle: Array.isArray(row.quizzes) ? row.quizzes[0]?.title || 'اختبار' : row.quizzes?.title || 'اختبار',
          subject: 'عام', score: Number(row.score || 0),
          date: row.submitted_at ? new Date(row.submitted_at).toLocaleDateString('ar') : '',
          status: Number(row.score || 0) >= 90 ? 'excellent' : 'passed'
        })));
      }
    };
    loadLearningData().catch(() => { if (!cancelled) setLearningError('حدث خطأ أثناء تحميل المحتوى التعليمي.'); });
    return () => { cancelled = true; };
  }, [activeTab, currentUser?.id, currentUser?.schoolId, currentUser?.role]);

  useEffect(() => {
    if (!currentUser?.schoolId) return;
    let cancelled = false;
    supabase.from('school_settings').select('principal_message').eq('school_id', currentUser.schoolId).maybeSingle()
      .then(({ data }) => {
        if (!cancelled && data?.principal_message) {
          setPrincipalWord(data.principal_message);
          setTempPrincipalWord(data.principal_message);
        }
      });
    return () => { cancelled = true; };
  }, [currentUser?.schoolId]);

  useEffect(() => {
    if (activeTab !== 'home' || currentUser?.role !== 'admin' || !currentUser.schoolId) return;
    let cancelled = false;
    const loadAcademicAdminData = async () => {
      const [subjectResult, classResult, assignmentResult, teacherResult] = await Promise.all([
        supabase.from('subjects').select('id, name').eq('school_id', currentUser.schoolId).order('name'),
        supabase.from('classes').select('id, name, grade_level').eq('school_id', currentUser.schoolId).eq('is_active', true),
        supabase.from('teacher_assignments').select('subject_id, class_id, teacher_id').eq('school_id', currentUser.schoolId),
        supabase.from('profiles').select('id, full_name').eq('school_id', currentUser.schoolId).eq('role', 'teacher').eq('is_active', true).order('full_name')
      ]);
      if (cancelled) return;
      if (teacherResult.data) setTeachers(teacherResult.data.map((teacher: any) => ({id:teacher.id,name:teacher.full_name})));
      if (subjectResult.data) {
        const classMap = new Map((classResult.data || []).map((item: any) => [item.id,item]));
        const teacherMap = new Map((teacherResult.data || []).map((item: any) => [item.id,item.full_name]));
        const coursesMapped = subjectResult.data.map((subject: any) => {
          const assignment = (assignmentResult.data || []).find((item: any) => item.subject_id === subject.id);
          const assignedClass: any = assignment ? classMap.get(assignment.class_id) : null;
          return {
            id: subject.id, courseName: subject.name, grade: assignedClass?.grade_level || 'غير محدد',
            assignedTeacher: assignment ? (teacherMap.get(assignment.teacher_id) || 'معلم') : 'لم يحدد بعد',
            status: 'active' as const
          };
        });
        setCourses(coursesMapped);
      }
    };
    loadAcademicAdminData().catch(() => { if (!cancelled) setLoginError('تعذر تحميل بيانات المقررات والمعلمين.'); });
    return () => { cancelled = true; };
  }, [activeTab, currentUser?.id, currentUser?.schoolId, currentUser?.role]);

  useEffect(() => {
    if (activeTab !== 'budget' || !currentUser || currentUser.role !== 'admin' || !currentUser.schoolId) return;
    let cancelled = false;
    setBudgetLoading(true);
    setBudgetError('');
    supabase.from('school_budget_entries').select('id, entry_type, category, description, amount, entry_date')
      .eq('school_id', currentUser.schoolId).order('entry_date', { ascending: false }).limit(250)
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) setBudgetError('تعذر تحميل سجل الميزانية: ' + error.message);
        else setBudgetEntries((data || []) as BudgetEntry[]);
        setBudgetLoading(false);
      });
    return () => { cancelled = true; };
  }, [activeTab, currentUser?.id, currentUser?.schoolId, currentUser?.role]);

  const budgetIncome = budgetEntries.filter((entry) => entry.entry_type === 'income').reduce((sum, entry) => sum + Number(entry.amount), 0);
  const budgetExpenses = budgetEntries.filter((entry) => entry.entry_type === 'expense').reduce((sum, entry) => sum + Number(entry.amount), 0);
  const budgetBalance = budgetIncome - budgetExpenses;

  const handleBudgetSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!currentUser?.schoolId || currentUser.role !== 'admin') return;
    const amount = Number(budgetForm.amount);
    if (!budgetForm.category.trim() || !Number.isFinite(amount) || amount <= 0) {
      setBudgetError('أدخل تصنيفاً صحيحاً ومبلغاً أكبر من صفر.');
      return;
    }
    setBudgetSaving(true);
    setBudgetError('');
    const { data, error } = await supabase.from('school_budget_entries').insert({
      school_id: currentUser.schoolId, created_by: currentUser.id, entry_type: budgetForm.entry_type,
      category: budgetForm.category.trim(), description: budgetForm.description.trim() || null,
      amount, entry_date: budgetForm.entry_date
    }).select('id, entry_type, category, description, amount, entry_date').single();
    if (error) setBudgetError('لم يتم حفظ الحركة: ' + error.message);
    else {
      setBudgetEntries((items) => [data as BudgetEntry, ...items]);
      setBudgetForm({ entry_type: 'expense', category: '', description: '', amount: '', entry_date: new Date().toISOString().slice(0, 10) });
    }
    setBudgetSaving(false);
  };

  const deleteBudgetEntry = async (entryId: string) => {
    const { error } = await supabase.from('school_budget_entries').delete().eq('id', entryId);
    if (error) setBudgetError('تعذر حذف الحركة: ' + error.message);
    else setBudgetEntries((items) => items.filter((item) => item.id !== entryId));
  };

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

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    if (!isSupabaseConfigured) {
      setLoginError('إعدادات Supabase غير مكتملة. أضف متغيرات البيئة قبل تسجيل الدخول.');
      return;
    }
    if (!loginEmail.trim() || !loginPassword) {
      setLoginError('أدخل البريد الإلكتروني وكلمة المرور.');
      return;
    }

    setIsSigningIn(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: loginEmail.trim(),
        password: loginPassword
      });
      if (error) {
        setLoginError(error.message === 'Invalid login credentials'
          ? 'البريد الإلكتروني أو كلمة المرور غير صحيحة.'
          : 'تعذر تسجيل الدخول: ' + error.message);
      }
    } catch {
      setLoginError('تعذر الاتصال بخدمة تسجيل الدخول. تحقق من الإنترنت وإعدادات المشروع.');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setCurrentUser(null);
  };

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser?.schoolId || currentUser.role !== 'admin' || !newCourseName.trim()) return;
    const { data: subject, error: subjectError } = await supabase.from('subjects').insert({
      school_id: currentUser.schoolId, name: newCourseName.trim()
    }).select('id').single();
    if (subjectError || !subject) {
      alert('تعذر إنشاء المقرر: ' + (subjectError?.message || 'خطأ غير معروف'));
      return;
    }
    let classId: string | null = null;
    const { data: existingClass } = await supabase.from('classes').select('id')
      .eq('school_id', currentUser.schoolId).eq('name', newCourseGrade).maybeSingle();
    if (existingClass?.id) classId = existingClass.id;
    else {
      const { data: settings } = await supabase.from('school_settings').select('academic_year')
        .eq('school_id', currentUser.schoolId).maybeSingle();
      const { data: createdClass, error: classError } = await supabase.from('classes').insert({
        school_id: currentUser.schoolId, name: newCourseGrade, grade_level: newCourseGrade,
        academic_year: settings?.academic_year || '2026-2027'
      }).select('id').single();
      if (classError || !createdClass) {
        alert('تم إنشاء المادة لكن تعذر إنشاء الصف: ' + (classError?.message || 'خطأ غير معروف'));
        return;
      }
      classId = createdClass.id;
    }
    if (newCourseTeacher) {
      const { error: assignmentError } = await supabase.from('teacher_assignments').insert({
        school_id: currentUser.schoolId, teacher_id: newCourseTeacher,
        class_id: classId, subject_id: subject.id
      });
      if (assignmentError) {
        alert('تم إنشاء المادة والصف لكن تعذر إسناد المعلم: ' + assignmentError.message);
      }
    }
    setCourses(items => [{ id: subject.id, courseName: newCourseName.trim(), grade: newCourseGrade, assignedTeacher: teachers.find(item => item.id === newCourseTeacher)?.name || 'لم يحدد بعد', status: 'active' }, ...items]);
    setNewCourseName('');
    setNewCourseTeacher('');
    setShowCreateCourseModal(false);
    setActiveTab('home');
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
      if (data.success && data.quiz && currentUser?.schoolId) {
        let subjectId: string | null = null;
        const { data: existingSubject } = await supabase.from('subjects').select('id').eq('school_id', currentUser.schoolId).eq('name', aiSubject).maybeSingle();
        if (existingSubject?.id) subjectId = existingSubject.id;
        else {
          const { data: createdSubject, error: subjectError } = await supabase.from('subjects')
            .insert({ school_id: currentUser.schoolId, name: aiSubject }).select('id').single();
          if (subjectError) throw subjectError;
          subjectId = createdSubject.id;
        }
        const quizTitle = data.quiz.quizTitle || aiTopic || 'اختبار مستخرج من ملف PDF';
        const { data: savedQuiz, error: quizError } = await supabase.from('quizzes').insert({
          school_id: currentUser.schoolId, created_by: currentUser.id, subject_id: subjectId,
          title: quizTitle, difficulty: aiDifficulty, duration_minutes: data.durationMinutes || aiDurationMinutes,
          status: 'draft', description: 'تم إنشاؤه بمساعدة الذكاء الاصطناعي'
        }).select('id').single();
        if (quizError || !savedQuiz) throw quizError || new Error('تعذر حفظ الاختبار.');
        const questionRows = (data.quiz.questions || []).map((question: Question, index: number) => ({
          quiz_id: savedQuiz.id, question_text: question.questionText, question_type: 'single_choice',
          options: question.options, points: 1, sort_order: index, explanation: question.explanation || null
        }));
        const { data: savedQuestions, error: questionsError } = await supabase.from('quiz_questions')
          .insert(questionRows).select('id, sort_order');
        if (questionsError || !savedQuestions) throw questionsError || new Error('تعذر حفظ الأسئلة.');
        const answerRows = savedQuestions.map((saved: any) => ({
          question_id: saved.id,
          correct_option_index: data.quiz.questions[saved.sort_order]?.correctIndex ?? 0
        }));
        const { error: keysError } = await supabase.from('quiz_answer_keys').insert(answerRows);
        if (keysError) throw keysError;
        setShowAiQuizModal(false);
        setAiTopic('');
        setAiSourceText('');
        setActiveTab('quizzes');
        alert('تم حفظ الاختبار والأسئلة ومفاتيح الإجابة في قاعدة البيانات كمسودة. انشره بعد مراجعته.');
      }
    } catch (err) {
      console.error(err);
      alert('حدث خطأ أثناء التوليد بالذكاء الاصطناعي.');
    } finally {
      setIsGenerating(false);
    }
  };

  const publishQuiz = async (quizId: string) => {
    const { error } = await supabase.from('quizzes').update({ status: 'published' }).eq('id', quizId).eq('school_id', currentUser?.schoolId || '');
    if (error) {
      alert('تعذر نشر الاختبار: ' + error.message);
      return;
    }
    setQuizzes(items => items.map(item => item.id === quizId ? { ...item, status: 'published' } : item));
  };

  const startExam = async (quiz: Quiz) => {
    if (!currentUser || currentUser.role !== 'student') return;
    const { data: attempt, error } = await supabase.from('quiz_attempts').insert({
      school_id: currentUser.schoolId, quiz_id: quiz.id, student_id: currentUser.id
    }).select('id').single();
    if (error || !attempt) {
      alert('تعذر بدء الاختبار: ' + (error?.message || 'لم يتم إنشاء المحاولة.'));
      return;
    }
    setActiveAttemptId(attempt.id);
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

  const submitExam = async () => {
    if (!activeExam || !activeAttemptId) return;
    const answers = activeExam.questions.map((question, index) => ({
      question_id: question.id,
      selected_option_index: selectedAnswers[index]
    })).filter((answer) => answer.question_id && answer.selected_option_index >= 0);
    const { data, error } = await supabase.rpc('submit_quiz_attempt', {
      p_attempt_id: activeAttemptId, p_answers: answers
    });
    if (error) {
      alert('تعذر تسليم الاختبار وتصحيحه: ' + error.message);
      return;
    }
    const finalScore = Number(data || 0);
    setExamScore(finalScore);
    setExamFinished(true);
    const newResult: ExamResult = {
      id: activeAttemptId, quizTitle: activeExam.quizTitle, subject: activeExam.subject,
      score: finalScore, date: new Date().toLocaleDateString('ar'),
      status: finalScore >= 90 ? 'excellent' : 'passed'
    };
    setExamResults((items) => [newResult, ...items]);
  };

  const formatTime = (totalSecs: number) => {
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = inputMessage.trim();
    if (!body || !currentUser || !chatConversationId) return;
    if (body.length > 5000) {
      setChatError('الرسالة طويلة جداً. الحد الأقصى 5000 حرف.');
      return;
    }
    setChatError('');
    const { error } = await supabase.from('messages').insert({
      conversation_id: chatConversationId,
      sender_id: currentUser.id,
      body
    });
    if (error) {
      setChatError('لم يتم إرسال الرسالة: ' + error.message);
      return;
    }
    setInputMessage('');
  };

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4 font-sans selection:bg-indigo-500 selection:text-white" dir="rtl">
        <div className="w-full max-w-md bg-slate-900 rounded-3xl p-8 border border-slate-800 shadow-2xl flex flex-col gap-6">
          <div className="flex flex-col items-center text-center gap-2">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-lg mb-2">
              <Lock className="w-7 h-7" />
            </div>
            <h1 className="text-xl font-bold tracking-tight">تسجيل الدخول - نظام سُلو الذكي</h1>
            <p className="text-xs text-slate-400">لوحة المدير الاحترافية وإنشاء المقررات واعتماد المعلمين.</p>
          </div>

          <form onSubmit={handleLogin} className="flex flex-col gap-4 text-xs">
            <div>
              <label className="text-slate-400 mb-1.5 block font-medium">البريد الإلكتروني:</label>
              <div className="relative flex items-center">
                <Mail className="absolute right-3.5 w-4 h-4 text-slate-500" />
                <input 
                  type="email" 
                  required
                  autoComplete="username"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="name@sallou.edu.sa"
                  className="w-full bg-slate-800 rounded-2xl pr-10 pl-4 py-3.5 border border-slate-700 text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div>
              <label className="text-slate-400 mb-1.5 block font-medium">كلمة المرور:</label>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="أدخل كلمة المرور"
                className="w-full bg-slate-800 rounded-2xl px-4 py-3.5 border border-slate-700 text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            {loginError && <p role="alert" className="text-rose-400 text-xs leading-6">{loginError}</p>}
            <button type="submit" disabled={isSigningIn} className="w-full mt-2 py-4 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white rounded-2xl text-xs font-bold shadow-lg transition-all flex items-center justify-center gap-2">
              <span>{isSigningIn ? 'جارٍ التحقق...' : 'دخول النظام'}</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f5f7fb] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans selection:bg-indigo-500 selection:text-white pb-20 lg:pb-0" dir="rtl">
      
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
              {currentUser.role === 'admin' && '🏛️ مدير المدرسة (لوحة الإدارة الاحترافية)'}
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

      <div className="flex flex-1 min-w-0">
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-6 sticky top-[65px] h-[calc(100vh-65px)]">
        <div className="mb-7 rounded-2xl bg-indigo-50 dark:bg-indigo-950/50 p-4"><div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-300 font-extrabold"><GraduationCap className="w-5 h-5"/> سُلو التعليمي</div><p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2 leading-5">مساحتك التعليمية والإدارية في مكان واحد</p></div>
        <p className="px-3 mb-2 text-[10px] font-bold tracking-widest text-slate-400">القائمة الرئيسية</p>
        <nav className="flex flex-col gap-1">
          <button onClick={() => setActiveTab('home')} className={`side-nav-item ${activeTab === 'home' ? 'side-nav-active' : ''}`}><LayoutDashboard className="w-4 h-4"/>الرئيسية</button>
          <button onClick={() => setActiveTab('quizzes')} className={`side-nav-item ${activeTab === 'quizzes' ? 'side-nav-active' : ''}`}><FileCheck className="w-4 h-4"/>الاختبارات</button>
          <button onClick={() => setActiveTab('lessons')} className={`side-nav-item ${activeTab === 'lessons' ? 'side-nav-active' : ''}`}><BookOpen className="w-4 h-4"/>الدروس والملفات</button>
          <button onClick={() => setActiveTab('chats')} className={`side-nav-item ${activeTab === 'chats' ? 'side-nav-active' : ''}`}><MessageSquare className="w-4 h-4"/>المراسلات</button>
          {currentUser.role === 'admin' && <button onClick={() => setActiveTab('budget')} className={`side-nav-item ${activeTab === 'budget' ? 'side-nav-active' : ''}`}><Wallet className="w-4 h-4"/>الميزانية</button>}
          <button onClick={() => setActiveTab('profile')} className={`side-nav-item ${activeTab === 'profile' ? 'side-nav-active' : ''}`}><User className="w-4 h-4"/>الملف الشخصي</button>
        </nav>
        <div className="mt-auto rounded-2xl border border-slate-200 dark:border-slate-700 p-3"><div className="flex items-center gap-2"><img src={currentUser.avatar} alt="" className="w-9 h-9 rounded-xl object-cover"/><div className="min-w-0"><p className="text-xs font-bold truncate">{currentUser.name}</p><p className="text-[10px] text-slate-500">{currentUser.role === 'admin' ? 'مدير المدرسة' : currentUser.role === 'teacher' ? 'معلم' : 'طالب'}</p></div></div></div>
      </aside>
      <main className="flex-1 min-w-0 w-full max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 flex flex-col gap-5">
        
        {/* ACTIVE EXAM VIEW */}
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
                  <button onClick={() => { setActiveExam(null); setActiveAttemptId(null); }} className="w-full py-3 bg-indigo-600 text-white rounded-2xl text-xs font-bold shadow mt-3">العودة للرئيسية</button>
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

            {/* PROFESSIONAL PRINCIPAL DASHBOARD (إنشاء المقرر واعتماد المعلم) */}
            {currentUser.role === 'admin' && (
              <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-indigo-600" />
                    <span>لوحة المدير: إدارة المقررات واعتماد المعلمين</span>
                  </h3>
                  <button onClick={() => setShowCreateCourseModal(true)} className="px-3 py-1.5 bg-indigo-600 text-white rounded-xl text-xs font-semibold flex items-center gap-1">
                    <Plus className="w-3.5 h-3.5" />
                    <span>إنشاء مقرر</span>
                  </button>
                </div>

                <div className="flex flex-col gap-2.5">
                  {courses.map((crs) => (
                    <div key={crs.id} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border flex items-center justify-between gap-3 text-xs">
                      <div>
                        <div className="font-bold">{crs.courseName}</div>
                        <div className="text-[10px] text-slate-500">{crs.grade} · المعلم المعتمد: <strong className="text-indigo-600">{crs.assignedTeacher}</strong></div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-600 dark:bg-emerald-950">
                        معتمد
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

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
              <h2 className="text-lg font-bold mb-1">
                {currentUser.role === 'admin' ? 'لوحة الإدارة المدرسية' : currentUser.role === 'teacher' ? 'مساحة المعلم التعليمية' : 'مساحتك التعليمية في سُلو'}
              </h2>
              <p className="text-xs text-indigo-100 leading-relaxed mb-4">
                {currentUser.role === 'admin'
                  ? 'أدر المقررات والميزانية والمعلمين، وتابع سير العمل التعليمي من لوحة واحدة.'
                  : currentUser.role === 'teacher'
                    ? 'أنشئ الاختبارات وراجع المحتوى التعليمي وتابع أداء طلابك.'
                    : 'تابع دروسك واختباراتك ونتائجك، وتواصل مع مجتمع مدرستك من مكان واحد.'}
              </p>

              {(currentUser.role === 'teacher' || currentUser.role === 'admin') && (
                <button onClick={() => setShowAiQuizModal(true)} className="w-full py-3 bg-white text-indigo-600 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 shadow-md">
                  <Sparkles className="w-4 h-4 text-indigo-600" />
                  <span>توليد اختبار بالذكاء الاصطناعي</span>
                </button>
              )}
              {currentUser.role === 'student' && (
                <button onClick={() => setActiveTab('quizzes')} className="w-full py-3 bg-white text-indigo-600 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 shadow-md">
                  <Play className="w-4 h-4 text-indigo-600" />
                  <span>ابدأ حل الاختبارات المتاحة</span>
                </button>
              )}
            </div>

            {currentUser.role === 'student' && (
              <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4"><div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950 text-indigo-600 flex items-center justify-center mb-3"><FileCheck className="w-4 h-4"/></div><p className="text-xs text-slate-500">الاختبارات المتاحة</p><p className="text-2xl font-extrabold mt-1">{quizzes.length}</p></div>
                <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4"><div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-600 flex items-center justify-center mb-3"><BookOpen className="w-4 h-4"/></div><p className="text-xs text-slate-500">الدروس المنشورة</p><p className="text-2xl font-extrabold mt-1">{lessons.length}</p></div>
                <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4"><div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950 text-amber-600 flex items-center justify-center mb-3"><Award className="w-4 h-4"/></div><p className="text-xs text-slate-500">الاختبارات المنجزة</p><p className="text-2xl font-extrabold mt-1">{examResults.length}</p></div>
              </section>
            )}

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
                {quizzes.length === 0 && <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center"><FileCheck className="w-7 h-7 text-slate-300 mx-auto mb-2"/><p className="text-xs font-semibold">لا توجد اختبارات منشورة حالياً</p><p className="text-[10px] text-slate-500 mt-1">ستظهر الاختبارات هنا بعد اعتمادها ونشرها من المعلم.</p></div>}
                {quizzes.map((quiz) => (
                  <div key={quiz.id} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{quiz.quizTitle}</div>
                      <div className="text-[10px] text-slate-500">{quiz.subject} · مستوى: {quiz.difficulty} · {quiz.durationMinutes} دقيقة</div>
                    </div>
                    {currentUser.role === 'student' && <button onClick={() => startExam(quiz)} className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold shadow flex items-center gap-1.5 shrink-0">
                      <Play className="w-3.5 h-3.5" />
                      <span>بدء الاختبار</span>
                    </button>}
                  </div>
                ))}
              </div>
            </div>
            {currentUser.role === 'student' && (
              <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between mb-3"><h3 className="text-sm font-bold flex items-center gap-2"><Award className="w-4 h-4 text-amber-500"/>آخر النتائج</h3><span className="text-[10px] text-slate-400">{examResults.length} نتيجة</span></div>
                {examResults.length === 0 ? <p className="text-xs text-slate-500 text-center py-5">لم تسجل أي نتيجة بعد. ابدأ بأحد الاختبارات المتاحة.</p> : <div className="divide-y divide-slate-100 dark:divide-slate-800">{examResults.slice(0,4).map(result=><div key={result.id} className="py-3 flex items-center justify-between gap-3"><div><p className="text-xs font-bold">{result.quizTitle}</p><p className="text-[10px] text-slate-500 mt-1">{result.date}</p></div><span className={`text-sm font-extrabold ${result.score >= 90 ? 'text-emerald-600' : 'text-indigo-600'}`}>{result.score}%</span></div>)}</div>}
              </div>
            )}
            {learningError && <p role="alert" className="text-xs text-rose-600 bg-rose-50 dark:bg-rose-950/30 rounded-xl p-3">{learningError}</p>}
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
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950 text-indigo-600 font-semibold">{quiz.subject}</span>
                    <span className="text-[10px] text-slate-400">المستوى: {quiz.difficulty} · {quiz.durationMinutes} دقائق</span>
                    <span className={`text-[10px] font-bold px-2 py-1 rounded-full ${quiz.status === 'published' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{quiz.status === 'published' ? 'منشور' : 'مسودة'}</span>
                  </div>
                  <div className="text-xs font-bold">{quiz.quizTitle}</div>
                  {currentUser.role === 'student' && <button onClick={() => startExam(quiz)} className="w-full py-2.5 bg-indigo-600 text-white rounded-2xl text-xs font-bold shadow flex items-center justify-center gap-1.5"><Play className="w-4 h-4" /><span>ابدأ الاختبار الآن</span></button>}
                  {currentUser.role === 'admin' && quiz.status !== 'published' && <button onClick={() => publishQuiz(quiz.id)} className="w-full py-2.5 bg-emerald-600 text-white rounded-2xl text-xs font-bold shadow flex items-center justify-center gap-1.5"><CheckCircle className="w-4 h-4"/><span>اعتماد ونشر للطلاب</span></button>}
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
              <span className="text-[10px] text-emerald-600 font-bold">المحتوى مرتبط بقاعدة البيانات</span>
            </div>
            <div className="flex flex-col gap-3">
              {lessons.length === 0 && <div className="rounded-2xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center"><BookOpen className="w-8 h-8 text-slate-300 mx-auto mb-2"/><p className="text-sm font-bold">لا توجد دروس منشورة</p><p className="text-xs text-slate-500 mt-1">ستظهر المواد التعليمية هنا عند نشرها من المعلم.</p></div>}
              {lessons.map((lesson) => (
                <div key={lesson.id} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold">{lesson.title}</div>
                    <div className="text-[10px] text-slate-500">{lesson.subject} · {lesson.teacher}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button 
                      onClick={() => {
                        if (!lesson.url) {
                          setLearningError('هذا الدرس لا يحتوي على رابط أو ملف متاح حالياً.');
                          return;
                        }
                        const a = document.createElement('a');
                        a.href = lesson.url;
                        a.target = '_blank';
                        a.rel = 'noopener noreferrer';
                        if (lesson.type === 'pdf' || lesson.type === 'document') a.download = '';
                        a.click();
                        setLessons(items => items.map(item => item.id === lesson.id ? { ...item, downloaded: true } : item));
                      }} 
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
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-indigo-600" />
                <span>المراسلة الفورية - غرفة المدرسة</span>
              </h3>
              <span className="text-[10px] text-emerald-600 font-semibold">مزامنة مباشرة</span>
            </div>
            <div className="flex-1 bg-white dark:bg-slate-900 rounded-3xl p-4 border border-slate-200 dark:border-slate-800 shadow-xs overflow-y-auto flex flex-col gap-3">
              {chatLoading && <p className="text-center text-xs text-slate-500 py-4">جارٍ تحميل المحادثة...</p>}
              {!chatLoading && messages.length === 0 && !chatError && (
                <p className="text-center text-xs text-slate-500 py-6">لا توجد رسائل بعد. ابدأ المحادثة برسالتك الأولى.</p>
              )}
              {messages.map((msg) => (
                <div key={msg.id} className={`flex flex-col ${msg.role === 'أنت' ? 'items-end' : 'items-start'}`}>
                  <div className="flex items-center gap-1 mb-1 text-[10px] text-slate-400">
                    <span className="font-bold text-slate-700 dark:text-slate-300">{msg.sender}</span>
                    <span>({msg.role})</span><span>·</span><span>{msg.time}</span>
                  </div>
                  <div className={`p-3 rounded-2xl text-xs max-w-[85%] leading-relaxed ${msg.role === 'أنت' ? 'bg-indigo-600 text-white rounded-bl-none' : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-br-none'}`}>
                    {msg.text}
                  </div>
                </div>
              ))}
              {chatError && <p role="alert" className="text-rose-500 text-xs text-center py-2">{chatError}</p>}
            </div>
            <form onSubmit={sendMessage} className="flex items-center gap-2">
              <input type="text" maxLength={5000} disabled={!chatConversationId || chatLoading}
                value={inputMessage} onChange={(e) => setInputMessage(e.target.value)}
                placeholder={chatConversationId ? "اكتب رسالتك..." : "المحادثة غير متاحة حالياً"}
                className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl px-4 py-3 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50" />
              <button type="submit" disabled={!chatConversationId || chatLoading || !inputMessage.trim()}
                className="p-3 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-2xl shadow-md transition-colors">
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}


        {activeTab === 'budget' && currentUser.role === 'admin' && (
          <section className="flex flex-col gap-6 animate-fadeIn">
            <div><p className="text-xs font-semibold text-indigo-600 mb-1">الإدارة المالية</p><h2 className="text-2xl font-extrabold">ميزانية المدرسة</h2><p className="text-sm text-slate-500 mt-1">إدارة الإيرادات والمصروفات بسجل مالي مرتبط بقاعدة البيانات.</p></div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5"><p className="text-xs text-slate-500">إجمالي الإيرادات</p><p className="text-2xl font-extrabold text-emerald-600 mt-2 tabular-nums">{budgetIncome.toLocaleString('ar-YE')} <span className="text-xs">ر.ي</span></p></div>
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5"><p className="text-xs text-slate-500">إجمالي المصروفات</p><p className="text-2xl font-extrabold text-rose-600 mt-2 tabular-nums">{budgetExpenses.toLocaleString('ar-YE')} <span className="text-xs">ر.ي</span></p></div>
              <div className="rounded-2xl bg-indigo-600 text-white p-5 shadow-lg"><p className="text-xs text-indigo-100">الرصيد الحالي</p><p className="text-2xl font-extrabold mt-2 tabular-nums">{budgetBalance.toLocaleString('ar-YE')} <span className="text-xs">ر.ي</span></p><p className="text-[10px] text-indigo-100 mt-2">الإيرادات ناقص المصروفات</p></div>
            </div>
            <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] gap-4 items-start">
              <form onSubmit={handleBudgetSubmit} className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col gap-4">
                <div><h3 className="font-bold">إضافة حركة مالية</h3><p className="text-xs text-slate-500 mt-1">اختر نوع الحركة ثم أدخل بياناتها.</p></div>
                <div className="grid grid-cols-2 gap-2"><button type="button" onClick={() => setBudgetForm(v => ({...v, entry_type:'income'}))} className={`rounded-xl py-2.5 text-sm font-bold border ${budgetForm.entry_type === 'income' ? 'bg-emerald-600 text-white border-emerald-600' : 'border-slate-200 dark:border-slate-700'}`}>إيراد</button><button type="button" onClick={() => setBudgetForm(v => ({...v, entry_type:'expense'}))} className={`rounded-xl py-2.5 text-sm font-bold border ${budgetForm.entry_type === 'expense' ? 'bg-rose-600 text-white border-rose-600' : 'border-slate-200 dark:border-slate-700'}`}>مصروف</button></div>
                <label className="text-xs font-semibold">التصنيف<input required value={budgetForm.category} onChange={e=>setBudgetForm(v=>({...v,category:e.target.value}))} placeholder="مثل: صيانة، رسوم، رواتب" className="form-field mt-1"/></label>
                <label className="text-xs font-semibold">المبلغ بالريال اليمني<input required type="number" min="0.01" step="0.01" value={budgetForm.amount} onChange={e=>setBudgetForm(v=>({...v,amount:e.target.value}))} placeholder="0.00" className="form-field mt-1"/></label>
                <label className="text-xs font-semibold">التاريخ<input required type="date" value={budgetForm.entry_date} onChange={e=>setBudgetForm(v=>({...v,entry_date:e.target.value}))} className="form-field mt-1"/></label>
                <label className="text-xs font-semibold">ملاحظات<textarea rows={3} value={budgetForm.description} onChange={e=>setBudgetForm(v=>({...v,description:e.target.value}))} placeholder="تفاصيل الحركة المالية..." className="form-field mt-1 resize-y"/></label>
                {budgetError && <p role="alert" className="text-xs text-rose-600 leading-5">{budgetError}</p>}
                <button disabled={budgetSaving} className="rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white py-3 text-sm font-bold">{budgetSaving ? 'جارٍ الحفظ...' : 'حفظ الحركة المالية'}</button>
              </form>
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between"><div><h3 className="font-bold">سجل الحركات المالية</h3><p className="text-xs text-slate-500 mt-1">{budgetEntries.length} حركة مسجلة</p></div><Wallet className="w-5 h-5 text-indigo-600"/></div>
                {budgetLoading ? <p className="p-8 text-center text-sm text-slate-500">جارٍ تحميل السجل...</p> : budgetEntries.length === 0 ? <div className="p-10 text-center"><div className="mx-auto w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mb-3"><Wallet className="w-5 h-5 text-slate-400"/></div><p className="font-semibold text-sm">لا توجد حركات مالية بعد</p><p className="text-xs text-slate-500 mt-1">ابدأ بإضافة أول إيراد أو مصروف.</p></div> : <div className="divide-y divide-slate-100 dark:divide-slate-800">{budgetEntries.map(entry=><div key={entry.id} className="p-4 flex items-center gap-3"><div className={`w-10 h-10 rounded-xl flex items-center justify-center ${entry.entry_type === 'income' ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950' : 'bg-rose-50 text-rose-600 dark:bg-rose-950'}`}>{entry.entry_type === 'income' ? <TrendingUp className="w-4 h-4"/> : <Download className="w-4 h-4"/>}</div><div className="flex-1 min-w-0"><p className="text-sm font-bold truncate">{entry.category}</p><p className="text-[11px] text-slate-500 truncate">{entry.description || (entry.entry_type === 'income' ? 'إيراد' : 'مصروف')} · {entry.entry_date}</p></div><div className="text-left"><p className={`text-sm font-extrabold tabular-nums ${entry.entry_type === 'income' ? 'text-emerald-600' : 'text-rose-600'}`}>{entry.entry_type === 'income' ? '+' : '−'}{Number(entry.amount).toLocaleString('ar-YE')}</p><button type="button" onClick={()=>deleteBudgetEntry(entry.id)} className="text-[10px] text-slate-400 hover:text-rose-600 mt-1">حذف</button></div></div>)}</div>}
              </div>
            </div>
          </section>
        )}

        {/* TAB 5: PROFILE */}
        {activeTab === 'profile' && (
          <div className="flex flex-col gap-4 animate-fadeIn">
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col items-center text-center">
              <img src={currentUser.avatar} alt={currentUser.name} className="w-20 h-20 rounded-full object-cover border-4 border-indigo-500 mb-3" />
              <h3 className="text-base font-bold">{currentUser.name}</h3>
              <p className="text-xs text-slate-500 mb-1">{currentUser.email}</p>
              <div className="text-xs font-semibold text-indigo-600 bg-indigo-50 dark:bg-indigo-950 px-3 py-1 rounded-full mb-4">
                {currentUser.role === 'admin' ? 'مدير المدرسة' : currentUser.role === 'teacher' ? 'معلم' : 'طالب'}
              </div>
              <button onClick={handleLogout} className="px-4 py-2 bg-red-600 text-white rounded-2xl text-xs font-semibold flex items-center gap-2 shadow-md">
                <LogOut className="w-3.5 h-3.5" />
                <span>تسجيل الخروج</span>
              </button>
            </div>
          </div>
        )}

      </main>
      </div>

      {/* Bottom Navigation Bar */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-1 py-2 flex items-center justify-around z-50 shadow-lg lg:hidden">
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
        {currentUser.role === 'admin' && <button onClick={() => setActiveTab('budget')} className={`flex flex-col items-center gap-1 ${activeTab === 'budget' ? 'text-indigo-600 font-bold' : 'text-slate-400'}`}><Wallet className="w-5 h-5"/><span className="text-[10px]">الميزانية</span></button>}
        <button onClick={() => setActiveTab('profile')} className={`flex flex-col items-center gap-1 ${activeTab === 'profile' ? 'text-indigo-600 font-bold' : 'text-slate-400'}`}>
          <User className="w-5 h-5" />
          <span className="text-[10px]">حسابي</span>
        </button>
      </nav>

      {/* CREATE COURSE MODAL (Principal Dashboard) */}
      {showCreateCourseModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-6 border border-slate-700 shadow-2xl flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-slate-700 pb-3">
              <h3 className="text-sm font-bold">إنشاء مقرر دراسي واعتماد المعلم</h3>
              <button onClick={() => setShowCreateCourseModal(false)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleCreateCourse} className="flex flex-col gap-3 text-xs">
              <div>
                <label className="text-slate-400 mb-1 block">اسم المقرر / المادة:</label>
                <input type="text" required value={newCourseName} onChange={(e) => setNewCourseName(e.target.value)} placeholder="مثال: الكيمياء العضوية المتقدمة" className="w-full bg-slate-100 dark:bg-slate-800 rounded-xl px-3 py-2.5 border border-slate-700" />
              </div>
              <div>
                <label className="text-slate-400 mb-1 block">الصف الدراسي:</label>
                <input type="text" value={newCourseGrade} onChange={(e) => setNewCourseGrade(e.target.value)} className="w-full bg-slate-100 dark:bg-slate-800 rounded-xl px-3 py-2.5 border border-slate-700" />
              </div>
              <div>
                <label className="text-slate-400 mb-1 block">اعتماد المعلم للمقرر:</label>
                <select value={newCourseTeacher} onChange={(e) => setNewCourseTeacher(e.target.value)} className="w-full bg-slate-100 dark:bg-slate-800 rounded-xl px-3 py-2.5 border border-slate-700 font-bold text-indigo-500">
                  <option value="">بدون إسناد معلم حالياً</option>
                  {teachers.map((teacher) => <option key={teacher.id} value={teacher.id}>{teacher.name}</option>)}
                </select>
                {teachers.length === 0 && <p className="text-[10px] text-amber-600 mt-1">لا يوجد معلمون نشطون مرتبطون بهذه المدرسة حتى الآن.</p>}
              </div>
              <div className="flex justify-end pt-2">
                <button type="submit" className="px-5 py-2.5 bg-indigo-600 text-white rounded-2xl text-xs font-bold shadow">إنشاء واعتماد المقرر</button>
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
                onClick={async () => {
                  if (!currentUser?.schoolId) return;
                  const { error } = await supabase.from('school_settings').upsert({
                    school_id: currentUser.schoolId, principal_message: tempPrincipalWord,
                    updated_by: currentUser.id
                  }, { onConflict: 'school_id' });
                  if (error) {
                    alert('تعذر حفظ كلمة المدير: ' + error.message);
                    return;
                  }
                  setPrincipalWord(tempPrincipalWord);
                  setShowPrincipalWordModal(false);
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
