import express from 'express';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
app.use(express.json({ limit: '1mb' }));

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
const supabase = supabaseUrl && supabaseAnonKey
  ? createClient(supabaseUrl, supabaseAnonKey, { auth: { persistSession: false, autoRefreshToken: false } })
  : null;

const supabaseAdmin = supabaseUrl && process.env.SUPABASE_SERVICE_ROLE_KEY
  ? createClient(supabaseUrl, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
  : null;

const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, httpOptions: { headers: { 'User-Agent': 'sallou-school-platform' } } })
  : null;

async function requireStaff(req: express.Request, res: express.Response, next: express.NextFunction) {
  const token = req.header('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token || !supabase) return res.status(401).json({ error: 'Authentication required' });
  const requestSupabase = createClient(supabaseUrl!, supabaseAnonKey!, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) return res.status(401).json({ error: 'Invalid or expired session' });
  const { data: profile, error: profileError } = await requestSupabase.from('profiles')
    .select('role,is_active,school_id').eq('id', data.user.id).single();
  if (profileError || !profile?.is_active || !profile.school_id || !['admin','teacher'].includes(profile.role))
    return res.status(403).json({ error: 'Only active school teachers and administrators can generate quizzes' });
  (req as any).user = data.user;
  next();
}

app.post('/api/ai/generate-quiz', requireStaff, async (req, res) => {
  try {
    if (!ai) return res.status(503).json({ error: 'AI provider is not configured' });
    const { topic, sourceText, grade, difficulty = 'متوسط', count = 5, durationMinutes = 5 } = req.body || {};
    const questionCount = Math.min(30, Math.max(1, Number(count) || 5));
    if ((!topic && !sourceText) || String(topic || '').length > 300 || String(sourceText || '').length > 30000)
      return res.status(400).json({ error: 'Provide a topic or source text within the allowed length' });

    const prompt = `Create an educational multiple-choice quiz in Arabic.
Topic: ${String(topic || 'محتوى تعليمي')}
Source material: ${String(sourceText || 'لا يوجد')}
Grade: ${String(grade || 'غير محدد')}
Difficulty: ${String(difficulty)}
Create exactly ${questionCount} questions. Each question must have four options, correctIndex 0-3, and an explanation.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            quizTitle: { type: Type.STRING },
            questions: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: {
              questionText: { type: Type.STRING },
              options: { type: Type.ARRAY, items: { type: Type.STRING } },
              correctIndex: { type: Type.INTEGER, description: '0 to 3' },
              explanation: { type: Type.STRING }
            }, required: ['questionText','options','correctIndex','explanation'] } }
          },
          required: ['quizTitle','questions']
        }
      }
    });

    const quizData = JSON.parse(response.text || '{}');
    if (!Array.isArray(quizData.questions) || quizData.questions.length !== questionCount ||
        quizData.questions.some((q: any) => !q.questionText || !Array.isArray(q.options) || q.options.length !== 4 ||
          !Number.isInteger(q.correctIndex) || q.correctIndex < 0 || q.correctIndex > 3))
      return res.status(502).json({ error: 'AI returned an invalid quiz structure' });

    res.json({ success: true, quiz: quizData, durationMinutes: Math.min(300, Math.max(1, Number(durationMinutes) || 5)) });
  } catch (error: any) {
    console.error('AI Quiz Generation Error:', error);
    res.status(500).json({ error: 'Failed to generate quiz' });
  }
});


app.post('/api/exams/submit', async (req, res) => {
  try {
    const token = req.header('authorization')?.replace(/^Bearer\\s+/i, '');
    const { attemptId, answers } = req.body || {};
    if (!token || !supabase || !attemptId || !Array.isArray(answers))
      return res.status(400).json({ error: 'Invalid submission' });
    const requestSupabase = createClient(supabaseUrl!, supabaseAnonKey!, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false, autoRefreshToken: false } });
    const { data: authData, error: authError } = await supabase.auth.getUser(token);
    if (authError || !authData.user) return res.status(401).json({ error: 'Invalid session' });
    const { data: attempt, error: attemptError } = await requestSupabase.from('quiz_attempts')
      .select('id,quiz_id,student_id,status,school_id').eq('id', attemptId).single();
    if (attemptError || !attempt || attempt.student_id !== authData.user.id || attempt.status !== 'in_progress')
      return res.status(403).json({ error: 'Attempt is unavailable' });
    const { data: profile } = await requestSupabase.from('profiles').select('role,school_id,is_active')
      .eq('id', authData.user.id).single();
    if (!profile?.is_active || profile.role !== 'student' || profile.school_id !== attempt.school_id)
      return res.status(403).json({ error: 'Student access denied' });
    const { data: questions, error: questionsError } = await requestSupabase.from('quiz_questions')
      .select('id,quiz_id,points').eq('quiz_id', attempt.quiz_id);
    if (questionsError || !questions) return res.status(500).json({ error: 'Could not load quiz questions' });
    if (!supabaseAdmin) return res.status(503).json({ error: 'Server grading secret is not configured' });
    const { data: keys, error: keysError } = await supabaseAdmin.from('quiz_answer_keys')
      .select('question_id,correct_option_index').in('question_id', questions.map(q => q.id));
    if (keysError || !keys) return res.status(500).json({ error: 'Could not grade answers' });
    const keyMap = new Map(keys.map(k => [k.question_id, k.correct_option_index]));
    const questionMap = new Map(questions.map(q => [q.id, q]));
    const validAnswers = answers.filter((a: any) => questionMap.has(a.question_id) &&
      Number.isInteger(a.selected_option_index) && a.selected_option_index >= 0 && a.selected_option_index <= 3);
    const rows = validAnswers.map((a: any) => {
      const q = questionMap.get(a.question_id)!;
      const correct = keyMap.get(a.question_id) === a.selected_option_index;
      return { attempt_id: attemptId, question_id: q.id, selected_option_index: a.selected_option_index,
        is_correct: correct, points_awarded: correct ? q.points : 0 };
    });
    if (rows.length) {
      const { error } = await requestSupabase.from('quiz_responses').upsert(rows, { onConflict: 'attempt_id,question_id' });
      if (error) return res.status(500).json({ error: 'Could not save responses' });
    }
    const total = questions.reduce((sum, q) => sum + Number(q.points), 0);
    const awarded = rows.reduce((sum, r) => sum + Number(r.points_awarded), 0);
    const score = total ? Math.round((awarded / total) * 10000) / 100 : 0;
    const { error: updateError } = await requestSupabase.from('quiz_attempts')
      .update({ score, total_points: total, status: 'submitted', submitted_at: new Date().toISOString() })
      .eq('id', attemptId).eq('student_id', authData.user.id).eq('status', 'in_progress');
    if (updateError) return res.status(500).json({ error: 'Could not finalize attempt' });
    return res.json({ success: true, score });
  } catch (error) {
    console.error('Quiz submission error:', error);
    return res.status(500).json({ error: 'Submission failed' });
  }
});

async function startServer() {
  const vite = await createViteServer({ server: { middlewareMode: true }, appType: 'spa' });
  app.use(vite.middlewares);
  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => console.log(`Server running at http://0.0.0.0:${port}`));
}
startServer();
