import { Router } from 'express';
import { optionalAuth, protect } from '../middleware/authMiddleware.js';
import { generateId, getUserPreferences, memoryStore } from '../utils/inMemoryStore.js';

const router = Router();

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function serializeQuestion(q, includeAnswers) {
  const topic = memoryStore.topics.find((t) => t.id === q.topicId);
  const base = {
    id: q.id,
    topicId: q.topicId,
    topicEn: topic?.en || 'General',
    topicTa: topic?.ta || 'பொது',
    difficulty: q.difficulty,
    en: q.en,
    ta: q.ta,
    ref: q.samacheerRef || null,
    opts: q.options.map((o) =>
      includeAnswers
        ? { id: o.id, en: o.en, ta: o.ta, ok: o.isCorrect }
        : { id: o.id, en: o.en, ta: o.ta }
    ),
  };
  if (includeAnswers) {
    base.expEn = q.expEn || null;
    base.expTa = q.expTa || null;
    base.tipEn = q.memoryTipEn || null;
    base.tipTa = q.memoryTipTa || null;
  }
  return base;
}

function buildResult(session) {
  const total = session.questionIds.length;
  let correct = 0;
  let wrong = 0;
  let skipped = 0;

  const topicStats = new Map();
  const review = [];

  for (const qId of session.questionIds) {
    const q = memoryStore.questions.find((item) => item.id === qId);
    if (!q) continue;

    const topic = memoryStore.topics.find((t) => t.id === q.topicId);
    const topicKey = q.topicId;
    const tStat = topicStats.get(topicKey) || {
      en: topic?.en || 'General',
      ta: topic?.ta || 'பொது',
      asked: 0,
      correct: 0,
    };
    tStat.asked += 1;

    const selectedOptionId = session.answers.has(qId)
      ? session.answers.get(qId)
      : null;

    const correctOpt = q.options.find((o) => o.isCorrect);
    const isCorrect = selectedOptionId !== null && correctOpt && selectedOptionId === correctOpt.id;

    if (selectedOptionId === null) {
      skipped += 1;
    } else if (isCorrect) {
      correct += 1;
      tStat.correct += 1;
    } else {
      wrong += 1;
    }

    topicStats.set(topicKey, tStat);

    review.push({
      ...serializeQuestion(q, true),
      selectedOptionId,
      isCorrect,
    });
  }

  const topics = Array.from(topicStats.values()).map((t) => {
    const raw = t.asked > 0 ? t.correct / t.asked : 0;
    return {
      en: t.en,
      ta: t.ta,
      asked: t.asked,
      correct: t.correct,
      raw,
      pct: `${Math.round(raw * 100)}%`,
    };
  });

  const sortedByRaw = [...topics].sort((a, b) => b.raw - a.raw);
  const strong = sortedByRaw.filter((t) => t.raw >= 0.7);
  const weak = sortedByRaw.filter((t) => t.raw < 0.7).reverse();

  const accuracyPct = total > 0 ? Math.round((correct / total) * 100) : 0;

  return {
    sessionId: session.sessionId,
    examId: session.examId,
    subjectId: session.subjectId,
    topicId: session.topicId,
    quizType: session.quizType,
    total,
    correct,
    wrong,
    skipped,
    accuracyPct,
    timeTakenSecs: session.timeTakenSecs || 0,
    topics,
    strong,
    weak,
    review,
  };
}

router.post('/sessions', optionalAuth, (req, res, next) => {
  try {
    const {
      examId = 'g4',
      subjectId = null,
      topicId = null,
      quizType = 'PRACTICE',
      questionCount,
    } = req.body || {};

    const prefs = req.user ? getUserPreferences(req.user.id) : null;
    const desiredCount = Math.min(
      Math.max(Number(questionCount) || prefs?.defaultQuestionCount || 10, 1),
      100
    );

    const effectiveExamId = req.user?.targetExamId === 'g4' ? 'g4' : examId;
    let pool = memoryStore.questions.filter(
      (q) => q.isActive && (!effectiveExamId || !q.examIds || q.examIds.includes(effectiveExamId))
    );

    if (topicId !== null && topicId !== undefined) {
      pool = pool.filter((q) => q.topicId === Number(topicId));
    } else if (subjectId) {
      pool = pool.filter((q) => q.subjectId === subjectId);
    }

    if (quizType === 'PYQ') {
      const pyqPool = pool.filter((q) => q.pyqYear !== null);
      if (pyqPool.length > 0) pool = pyqPool;
    } else if (quizType === 'REVISION' && req.user?.missedQuestionIds?.size) {
      const revPool = pool.filter((q) => req.user.missedQuestionIds.has(q.id));
      if (revPool.length > 0) pool = revPool;
    }

    if (pool.length === 0) {
      pool = memoryStore.questions.filter(
        (q) => q.isActive && (!effectiveExamId || !q.examIds || q.examIds.includes(effectiveExamId))
      );
    }

    const picked = shuffle(pool).slice(0, desiredCount);
    const reveal = quizType !== 'MOCK_TEST' && (prefs?.revealAfterAnswer ?? true);
    const timerOn = quizType === 'MOCK_TEST' || (prefs?.timerDefault ?? true);

    const sessionId = generateId('ses');
    const session = {
      sessionId,
      userId: req.user?.id || null,
      examId,
      subjectId: subjectId || null,
      topicId: topicId !== null && topicId !== undefined ? Number(topicId) : null,
      quizType,
      reveal,
      timerOn,
      questionIds: picked.map((q) => q.id),
      answers: new Map(),
      createdAt: new Date().toISOString(),
      submittedAt: null,
      timeTakenSecs: 0,
      total: picked.length,
      answeredCount: 0,
      correct: 0,
      pct: 0,
    };

    memoryStore.sessions.push(session);

    res.status(201).json({
      sessionId,
      quizType,
      reveal,
      timerOn,
      questions: picked.map((q) => serializeQuestion(q, reveal)),
    });
  } catch (error) {
    next(error);
  }
});

router.post('/sessions/:sessionId/answers', optionalAuth, (req, res, next) => {
  try {
    const session = memoryStore.sessions.find((s) => s.sessionId === req.params.sessionId);
    if (!session) {
      res.status(404);
      throw new Error('Quiz session not found');
    }
    if (session.submittedAt) {
      res.status(400);
      throw new Error('Quiz session has already been submitted');
    }

    const questionId = Number(req.body?.questionId);
    const selectedOptionId =
      req.body?.selectedOptionId === null || req.body?.selectedOptionId === undefined
        ? null
        : Number(req.body.selectedOptionId);

    const question = memoryStore.questions.find((q) => q.id === questionId);
    if (!question) {
      res.status(404);
      throw new Error('Question not found');
    }

    session.answers.set(questionId, selectedOptionId);

    if (session.quizType === 'MOCK_TEST' || !session.reveal) {
      return res.json({ recorded: true });
    }

    const correctOpt = question.options.find((o) => o.isCorrect);
    const isCorrect =
      selectedOptionId !== null && correctOpt ? selectedOptionId === correctOpt.id : false;

    return res.json({
      recorded: true,
      isCorrect,
      correctOptionId: correctOpt?.id,
      expEn: question.expEn || null,
      expTa: question.expTa || null,
      tipEn: question.memoryTipEn || null,
      tipTa: question.memoryTipTa || null,
      ref: question.samacheerRef || null,
    });
  } catch (error) {
    next(error);
  }
});

router.post('/sessions/:sessionId/submit', optionalAuth, (req, res, next) => {
  try {
    const session = memoryStore.sessions.find((s) => s.sessionId === req.params.sessionId);
    if (!session) {
      res.status(404);
      throw new Error('Quiz session not found');
    }

    if (!session.submittedAt) {
      session.timeTakenSecs = Math.max(0, Number(req.body?.timeTakenSecs) || 0);
      session.submittedAt = new Date().toISOString();
    }

    const result = buildResult(session);
    session.total = result.total;
    session.correct = result.correct;
    session.answeredCount = result.correct + result.wrong;
    session.pct = result.accuracyPct;

    if (req.user) {
      const today = new Date().toISOString().slice(0, 10);
      const lastDay = req.user.lastActiveDate ? req.user.lastActiveDate.slice(0, 10) : null;
      if (lastDay !== today) {
        req.user.streakDays = (req.user.streakDays || 0) + 1;
      }
      req.user.lastActiveDate = new Date().toISOString();

      if (!req.user.missedQuestionIds) req.user.missedQuestionIds = new Set();
      for (const item of result.review) {
        if (item.selectedOptionId !== null) {
          if (item.isCorrect) req.user.missedQuestionIds.delete(item.id);
          else req.user.missedQuestionIds.add(item.id);
        }
      }
    }

    res.json(result);
  } catch (error) {
    next(error);
  }
});

router.get('/sessions/:sessionId/result', optionalAuth, (req, res, next) => {
  try {
    const session = memoryStore.sessions.find((s) => s.sessionId === req.params.sessionId);
    if (!session) {
      res.status(404);
      throw new Error('Quiz session not found');
    }
    res.json(buildResult(session));
  } catch (error) {
    next(error);
  }
});

router.delete('/sessions/:sessionId', protect, (req, res, next) => {
  try {
    const idx = memoryStore.sessions.findIndex(
      (s) => s.sessionId === req.params.sessionId && s.userId === req.user.id
    );
    if (idx === -1) {
      res.status(404);
      throw new Error('Quiz session not found');
    }
    memoryStore.sessions.splice(idx, 1);
    res.json({});
  } catch (error) {
    next(error);
  }
});

router.get('/sessions', protect, (req, res) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 5, 1), 50);

  const attempts = memoryStore.sessions
    .filter((s) => s.userId === req.user.id && s.submittedAt)
    .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime())
    .slice(0, limit)
    .map((s) => {
      const exam = memoryStore.exams.find((e) => e.id === s.examId);
      const subject = s.subjectId
        ? memoryStore.subjects.find((sub) => sub.id === s.subjectId)
        : null;
      const topic = s.topicId
        ? memoryStore.topics.find((t) => t.id === s.topicId)
        : null;
      return {
        sessionId: s.sessionId,
        quizType: s.quizType,
        total: s.total,
        correct: s.correct,
        pct: s.pct,
        timeTakenSecs: s.timeTakenSecs,
        createdAt: s.submittedAt || s.createdAt,
        examEn: exam?.en || 'TNPSC',
        examTa: exam?.ta || 'டிஎன்பிஎஸ்சி',
        subjectEn: subject?.en || null,
        subjectTa: subject?.ta || null,
        topicEn: topic?.en || null,
        topicTa: topic?.ta || null,
      };
    });

  res.json({ attempts });
});

export default router;
