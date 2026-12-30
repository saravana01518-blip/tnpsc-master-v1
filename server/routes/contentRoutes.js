import { Router } from 'express';
import { optionalAuth } from '../middleware/authMiddleware.js';
import { memoryStore } from '../utils/inMemoryStore.js';

const router = Router();

function computeExamStats(userId, examId) {
  if (!userId) return { quizzes: 0, pct: 0 };
  const attempts = memoryStore.sessions.filter(
    (s) => s.userId === userId && s.submittedAt && s.examId === examId
  );
  if (attempts.length === 0) return { quizzes: 0, pct: 0 };
  const totalQ = attempts.reduce((sum, a) => sum + a.total, 0);
  const totalC = attempts.reduce((sum, a) => sum + a.correct, 0);
  return {
    quizzes: attempts.length,
    pct: totalQ > 0 ? Math.round((totalC / totalQ) * 100) : 0,
  };
}

function computeSubjectPct(userId, subjectId) {
  if (!userId) return 0;
  const attempts = memoryStore.sessions.filter(
    (s) => s.userId === userId && s.submittedAt && s.subjectId === subjectId
  );
  if (attempts.length === 0) return 0;
  const totalQ = attempts.reduce((sum, a) => sum + a.total, 0);
  const totalC = attempts.reduce((sum, a) => sum + a.correct, 0);
  return totalQ > 0 ? Math.round((totalC / totalQ) * 100) : 0;
}

function matchesExam(q, examId) {
  if (!examId) return true;
  return !q.examIds || q.examIds.includes(examId);
}

router.get('/exams', optionalAuth, (req, res) => {
  const userId = req.user?.id || null;
  const rawExams =
    req.user?.targetExamId === 'g4'
      ? memoryStore.exams.filter((e) => e.id === 'g4')
      : memoryStore.exams;
  const exams = rawExams.map((exam) => {
    const { quizzes, pct } = computeExamStats(userId, exam.id);
    return {
      id: exam.id,
      num: exam.num,
      en: exam.en,
      ta: exam.ta,
      quizzes,
      pct,
    };
  });
  res.json({ exams });
});

router.get('/exams/:examId/subjects', optionalAuth, (req, res) => {
  const { examId } = req.params;
  const userId = req.user?.id || null;
  const effectiveExamId = req.user?.targetExamId === 'g4' ? 'g4' : examId;

  const subjects = memoryStore.subjects
    .filter((s) => s.examIds.includes(effectiveExamId))
    .map((s) => {
      const qs = memoryStore.questions.filter(
        (q) => q.isActive && q.subjectId === s.id && matchesExam(q, effectiveExamId)
      );
      const pyq = qs.filter((q) => q.pyqYear !== null).length;
      return {
        id: s.id,
        en: s.en,
        ta: s.ta,
        path: s.path,
        q: qs.length,
        pct: computeSubjectPct(userId, s.id),
        pyq,
      };
    });

  res.json({ subjects });
});

router.get('/subjects/:subjectId/topics', optionalAuth, (req, res) => {
  const { subjectId } = req.params;
  const examId = req.user?.targetExamId === 'g4' ? 'g4' : req.query.examId || null;
  const topics = memoryStore.topics
    .filter((t) => t.subjectId === subjectId)
    .map((t) => {
      const qs = memoryStore.questions.filter(
        (q) => q.isActive && q.topicId === t.id && matchesExam(q, examId)
      );
      const pyq = qs.filter((q) => q.pyqYear !== null).length;
      return {
        id: t.id,
        en: t.en,
        ta: t.ta,
        q: qs.length,
        pyq,
      };
    });

  res.json({ topics });
});

router.get('/subjects/:subjectId/units', optionalAuth, (req, res) => {
  const { subjectId } = req.params;
  const examId = req.user?.targetExamId === 'g4' ? 'g4' : req.query.examId || null;
  const subjectTopics = memoryStore.topics.filter((t) => t.subjectId === subjectId);

  const unitMap = new Map();
  for (const t of subjectTopics) {
    const qs = memoryStore.questions.filter(
      (q) => q.isActive && q.topicId === t.id && matchesExam(q, examId)
    );
    const pyq = qs.filter((q) => q.pyqYear !== null).length;
    const topicPayload = {
      id: t.id,
      en: t.en,
      ta: t.ta,
      q: qs.length,
      pyq,
    };

    const existing = unitMap.get(t.unitIndex) || {
      index: t.unitIndex,
      en: t.unitEn,
      ta: t.unitTa,
      topics: [],
    };
    existing.topics.push(topicPayload);
    unitMap.set(t.unitIndex, existing);
  }

  const units = Array.from(unitMap.values()).sort((a, b) => a.index - b.index);
  res.json({ units });
});

router.get('/catalog/export', (_req, res) => {
  const exams = memoryStore.exams.map((exam, index) => ({
    id: exam.id,
    num: exam.num,
    en: exam.en,
    ta: exam.ta,
    order: index + 1,
    isActive: true,
  }));

  const subjects = memoryStore.subjects.map((sub, index) => {
    const qs = memoryStore.questions.filter((q) => q.isActive && q.subjectId === sub.id);
    const pyq = qs.filter((q) => q.pyqYear !== null).length;
    return {
      id: sub.id,
      en: sub.en,
      ta: sub.ta,
      path: sub.path,
      examIds: sub.examIds,
      order: index + 1,
      questionCount: qs.length,
      pyqCount: pyq,
      isActive: true,
    };
  });

  const topics = memoryStore.topics.map((topic) => {
    const qs = memoryStore.questions.filter((q) => q.isActive && q.topicId === topic.id);
    const pyq = qs.filter((q) => q.pyqYear !== null).length;
    return {
      id: topic.id,
      subjectId: topic.subjectId,
      unitIndex: topic.unitIndex,
      unitEn: topic.unitEn,
      unitTa: topic.unitTa,
      en: topic.en,
      ta: topic.ta,
      questionCount: qs.length,
      pyqCount: pyq,
      isActive: true,
    };
  });

  const questions = memoryStore.questions
    .filter((q) => q.isActive)
    .map((q) => ({
      id: q.id,
      code: q.code,
      topicId: q.topicId,
      subjectId: q.subjectId,
      difficulty: q.difficulty,
      en: q.en,
      ta: q.ta,
      options: q.options.map((o) => ({
        id: o.id,
        en: o.en,
        ta: o.ta,
        isCorrect: Boolean(o.isCorrect),
      })),
      expEn: q.expEn || null,
      expTa: q.expTa || null,
      memoryTipEn: q.memoryTipEn || null,
      memoryTipTa: q.memoryTipTa || null,
      samacheerRef: q.samacheerRef || null,
      pyqYear: q.pyqYear ?? null,
      isActive: true,
      flagCount: q.flagCount ?? 0,
    }));

  res.json({ exams, subjects, topics, questions });
});

export default router;
