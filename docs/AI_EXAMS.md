# AI-assisted exams and teacher approval

## Teacher workflow
1. Sign in with a real Supabase Auth account whose trusted profile role is `teacher` or `admin`.
2. Open **الاختبارات الذكية والتقييم**.
3. Select the class and subject, choose difficulty, question count and duration, then upload a PDF (maximum 16 MiB) or paste source text.
4. Generate a draft. The teacher can edit the title, every question, all four options, the correct option and the explanation.
5. Edit generated questions, options, correct answers, explanations and point weights. The teacher can also build an MCQ test manually, add/remove questions, and reopen saved drafts.
6. Save as draft or approve and publish. Students only receive published quizzes for classes in which they are enrolled.

## Student workflow
1. The student sees published quizzes only for their current class enrollments and active availability window.
2. Starting a quiz creates an `in_progress` attempt. Submission calls the database grading function.
3. The automatic MCQ score remains pending and is not exposed to the student.
4. The student sees the final score and teacher feedback only after teacher approval.

## Teacher review
- The review queue shows attempts for quizzes created by the signed-in teacher (school administrators and academic supervisors have school-level review access).
- Teachers can inspect each selected answer against the correct answer and rationale.
- The teacher may accept or adjust the automatic score, add feedback, and approve.
- Approval writes the final result to `grade_records` when the quiz has a class and subject, records an audit event, and sends a notification.

## Security model
- Source PDFs are stored in the private `exam-source-files` bucket, scoped by school and uploader.
- Answer keys and explanations are separate from student-visible question data.
- Students cannot directly update attempt scores or response correctness.
- Pending scores are returned to students only as null by `get_student_quiz_attempts()`; the database does not grant students SELECT on score columns.
- Submission and review are server-side database functions with explicit user, role, school and quiz ownership checks.

## Required environment
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY` (or legacy `VITE_SUPABASE_ANON_KEY`)
- `SUPABASE_URL` and `SUPABASE_ANON_KEY` for the Express AI endpoint (can be the public URL and publishable/anon key; never use service_role here)
- `GEMINI_API_KEY` on the Node server only; never prefix it with `VITE_`

The Node/Express server must be deployed alongside the Vite app so `/api/ai/generate-quiz` is available. The hosting platform must support the Express server or provide an equivalent server runtime. A static-only Vite deployment will not run this API.

## Operational notes
- The database schema and RLS changes are in `supabase/migrations/20261210150000_ai_exam_teacher_review_workflow.sql`.
- The database migration has been applied to the configured Supabase project. Reapplying the migration file is designed to be idempotent.
- No production deployment is implied by a successful GitHub build. Configure the environment variables and deploy the Node server before using PDF-to-AI generation in production.
