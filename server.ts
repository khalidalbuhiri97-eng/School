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

const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, httpOptions: { headers: { 'User-Agent': 'sallou-school-platform' } } })
  : null;

async function requireStaff(req: express.Request, res: express.Response, next: express.NextFunction) {
  const token = req.header('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token || !supabase) return res.status(401).json({ error: 'Authentication required' });
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) return res.status(401).json({ error: 'Invalid or expired session' });
  const { data: profile, error: profileError } = await supabase.from('profiles')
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

async function startServer() {
  const vite = await createViteServer({ server: { middlewareMode: true }, appType: 'spa' });
  app.use(vite.middlewares);
  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => console.log(`Server running at http://0.0.0.0:${port}`));
}
startServer();
