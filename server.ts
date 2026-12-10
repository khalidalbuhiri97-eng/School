import express from 'express';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
app.use(express.json());

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Health check endpoint for database / server verification
app.get('/api/health', (_req, res) => {
  // This endpoint reports server availability only; it does not claim a database
  // connection until an actual Supabase connectivity check is implemented.
  res.json({ status: 'online', database: 'not_checked', timestamp: new Date().toISOString() });
});

// AI Quiz Generation from topic or PDF text material & difficulty level
app.post('/api/ai/generate-quiz', async (req, res) => {
  try {
    const { topic, sourceText, grade, difficulty = 'متوسط', count = 5, durationMinutes = 5 } = req.body;
    
    if (!topic && !sourceText) {
      return res.status(400).json({ error: 'Topic or source text is required' });
    }

    const prompt = `Generate an educational multiple-choice quiz (MCQ) in Arabic for high school students.
    Topic: "${topic || 'محتوى تعليمي من ملف PDF'}"
    Source Material / PDF content: "${sourceText || 'لا يوجد نص إضافي'}"
    Grade: "${grade || 'الثالث الثانوي'}"
    Difficulty Level: "${difficulty}"
    Provide exactly ${count} questions. Each question must have 4 options, the correct option index (0 to 3), and an explanation.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            quizTitle: { type: Type.STRING },
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  questionText: { type: Type.STRING },
                  options: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING }
                  },
                  correctIndex: { type: Type.INTEGER, description: "0 to 3 index of the correct option" },
                  explanation: { type: Type.STRING }
                },
                required: ["questionText", "options", "correctIndex", "explanation"]
              }
            }
          },
          required: ["quizTitle", "questions"]
        }
      }
    });

    const quizData = JSON.parse(response.text || '{}');
    res.json({ success: true, quiz: quizData, durationMinutes: Number(durationMinutes) || 5 });
  } catch (error: any) {
    console.error('AI Quiz Generation Error:', error);
    res.status(500).json({ error: error.message || 'Failed to generate quiz with AI' });
  }
});

async function startServer() {
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: 'spa',
  });

  app.use(vite.middlewares);

  const port = process.env.PORT || 3000;
  app.listen(Number(port), '0.0.0.0', () => {
    console.log(`Server running at http://0.0.0.0:${port}`);
  });
}

startServer();
