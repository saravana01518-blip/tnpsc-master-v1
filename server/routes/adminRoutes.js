import { Router } from 'express';
import { adminGuard, protect } from '../middleware/authMiddleware.js';
import { parseQuestionsCsv } from '../utils/csvParser.js';
import {
  allocateOptionId,
  allocateQuestionId,
  memoryStore,
} from '../utils/inMemoryStore.js';

const router = Router();

router.use(protect, adminGuard);

function toAdminQuestionSummary(q) {
  const topic = memoryStore.topics.find((t) => t.id === q.topicId);
  const subject = memoryStore.subjects.find((s) => s.id === q.subjectId);
  return {
    id: q.id,
    code: q.code,
    en: q.en,
    ta: q.ta,
    topicId: q.topicId,
    topic: topic?.en || null,
    subjectId: q.subjectId || null,
    subject: subject?.en || null,
    optionCount: q.options.length,
    difficulty: q.difficulty,
    pyqYear: q.pyqYear,
    isActive: q.isActive,
    flagCount: q.flagCount || 0,
  };
}

function toAdminQuestion(q) {
  return {
    ...toAdminQuestionSummary(q),
    explanationEn: q.expEn || null,
    explanationTa: q.expTa || null,
    memoryTipEn: q.memoryTipEn || null,
    memoryTipTa: q.memoryTipTa || null,
    samacheerRef: q.samacheerRef || null,
    options: q.options,
  };
}

router.get('/metrics', (req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const activeQuestions = memoryStore.questions.filter((q) => q.isActive);
  const attemptsToday = memoryStore.sessions.filter(
    (s) => s.submittedAt && s.submittedAt.slice(0, 10) === today
  ).length;

  res.json({
    questions: activeQuestions.length,
    users: memoryStore.users.filter((u) => u.role === 'LEARNER').length,
    attemptsToday,
    flagged: 0,
    noExplanation: activeQuestions.filter((q) => !q.expEn || !q.expEn.trim()).length,
  });
});

router.get('/questions', (req, res) => {
  const {
    search = '',
    subjectId = '',
    topicId = '',
    difficulty = '',
    pyqOnly = '',
    active = '',
    page = '1',
    pageSize = '20',
  } = req.query;

  const qSearch = String(search).trim().toLowerCase();
  const filtered = memoryStore.questions.filter((q) => {
    if (subjectId && q.subjectId !== subjectId) return false;
    if (topicId && q.topicId !== Number(topicId)) return false;
    if (difficulty && q.difficulty !== String(difficulty).toUpperCase()) return false;
    if (pyqOnly === 'true' && q.pyqYear === null) return false;
    if (active === 'true' && !q.isActive) return false;
    if (active === 'false' && q.isActive) return false;
    if (qSearch) {
      const hay = `${q.code} ${q.en} ${q.ta}`.toLowerCase();
      if (!hay.includes(qSearch)) return false;
    }
    return true;
  });

  const p = Math.max(1, Number(page) || 1);
  const size = Math.min(Math.max(1, Number(pageSize) || 20), 100);
  const slice = filtered.slice((p - 1) * size, p * size);

  res.json({
    total: filtered.length,
    page: p,
    pageSize: size,
    questions: slice.map(toAdminQuestionSummary),
  });
});

router.get('/questions/:id', (req, res, next) => {
  const q = memoryStore.questions.find((item) => item.id === Number(req.params.id));
  if (!q) {
    res.status(404);
    return next(new Error('Question not found'));
  }
  return res.json(toAdminQuestion(q));
});

router.post('/questions', (req, res, next) => {
  try {
    const body = req.body || {};
    const topic = memoryStore.topics.find((t) => t.id === Number(body.topicId));
    if (!topic) {
      res.status(400);
      throw new Error('Valid topicId is required');
    }

    const id = allocateQuestionId();
    const newQuestion = {
      id,
      code: `TNPSC-${String(id).padStart(3, '0')}`,
      topicId: topic.id,
      subjectId: topic.subjectId,
      difficulty: body.difficulty || 'MEDIUM',
      en: String(body.en || '').trim(),
      ta: String(body.ta || '').trim(),
      options: (body.options || []).map((o) => ({
        id: allocateOptionId(),
        en: String(o.en || '').trim(),
        ta: String(o.ta || '').trim(),
        isCorrect: Boolean(o.isCorrect),
      })),
      expEn: body.explanationEn || null,
      expTa: body.explanationTa || null,
      memoryTipEn: body.memoryTipEn || null,
      memoryTipTa: body.memoryTipTa || null,
      samacheerRef: body.samacheerRef || null,
      pyqYear: body.pyqYear ?? null,
      isActive: body.isActive ?? true,
      flagCount: 0,
    };

    memoryStore.questions.unshift(newQuestion);
    res.status(201).json(toAdminQuestion(newQuestion));
  } catch (error) {
    next(error);
  }
});

router.put('/questions/:id', (req, res, next) => {
  try {
    const q = memoryStore.questions.find((item) => item.id === Number(req.params.id));
    if (!q) {
      res.status(404);
      throw new Error('Question not found');
    }

    const body = req.body || {};
    if (body.topicId !== undefined) {
      const topic = memoryStore.topics.find((t) => t.id === Number(body.topicId));
      if (topic) {
        q.topicId = topic.id;
        q.subjectId = topic.subjectId;
      }
    }
    if (body.en !== undefined) q.en = String(body.en).trim();
    if (body.ta !== undefined) q.ta = String(body.ta).trim();
    if (body.difficulty !== undefined) q.difficulty = body.difficulty;
    if (body.explanationEn !== undefined) q.expEn = body.explanationEn;
    if (body.explanationTa !== undefined) q.expTa = body.explanationTa;
    if (body.memoryTipEn !== undefined) q.memoryTipEn = body.memoryTipEn;
    if (body.memoryTipTa !== undefined) q.memoryTipTa = body.memoryTipTa;
    if (body.samacheerRef !== undefined) q.samacheerRef = body.samacheerRef;
    if (body.pyqYear !== undefined) q.pyqYear = body.pyqYear;
    if (body.isActive !== undefined) q.isActive = Boolean(body.isActive);
    if (Array.isArray(body.options)) {
      q.options = body.options.map((o) => ({
        id: o.id || allocateOptionId(),
        en: String(o.en || '').trim(),
        ta: String(o.ta || '').trim(),
        isCorrect: Boolean(o.isCorrect),
      }));
    }

    res.json(toAdminQuestion(q));
  } catch (error) {
    next(error);
  }
});

router.delete('/questions/:id', (req, res, next) => {
  const q = memoryStore.questions.find((item) => item.id === Number(req.params.id));
  if (!q) {
    res.status(404);
    return next(new Error('Question not found'));
  }
  q.isActive = false;
  return res.json({});
});

router.post('/questions/import', async (req, res, next) => {
  try {
    const {
      subjectId,
      topicId,
      fileName = 'upload.csv',
      data = '',
      commit = false,
    } = req.body || {};

    const buffer = Buffer.from(data, 'base64');
    const { validDocs, errors } = await parseQuestionsCsv(buffer);

    const problems = errors.map((msg, idx) => ({ line: idx + 2, msg }));
    let inserted = 0;

    if (commit && validDocs.length > 0) {
      const fallbackTopic =
        memoryStore.topics.find((t) => t.id === Number(topicId)) ||
        memoryStore.topics.find((t) => t.subjectId === subjectId) ||
        memoryStore.topics[0];

      for (const doc of validDocs) {
        const id = allocateQuestionId();
        memoryStore.questions.unshift({
          id,
          code: `TNPSC-${String(id).padStart(3, '0')}`,
          topicId: fallbackTopic.id,
          subjectId: fallbackTopic.subjectId,
          difficulty: String(doc.difficulty || 'MEDIUM').toUpperCase(),
          en: doc.questionText.en,
          ta: doc.questionText.ta,
          options: doc.options.map((o) => ({
            id: allocateOptionId(),
            en: o.text.en,
            ta: o.text.ta,
            isCorrect: o.key === doc.correctOption,
          })),
          expEn: doc.explanation?.en || null,
          expTa: doc.explanation?.ta || null,
          memoryTipEn: null,
          memoryTipTa: null,
          samacheerRef: doc.yearTag ? `TNPSC · ${doc.yearTag}` : null,
          pyqYear: doc.yearTag && /^\d{4}$/.test(doc.yearTag) ? Number(doc.yearTag) : null,
          isActive: true,
          flagCount: 0,
        });
        inserted += 1;
      }
    }

    res.json({
      fileName,
      rowsRead: validDocs.length + problems.length,
      ready: validDocs.length,
      problems,
      newTopics: [],
      committed: Boolean(commit),
      ...(commit ? { inserted, skippedExisting: 0, topicsCreated: 0, skippedInvalid: problems.length } : {}),
    });
  } catch (error) {
    next(error);
  }
});

router.get('/users', (req, res) => {
  const { search = '', status = '', role = '', page = '1', pageSize = '20' } = req.query;
  const qSearch = String(search).trim().toLowerCase();

  const filtered = memoryStore.users.filter((u) => {
    if (role === 'ADMIN' && u.role !== 'ADMIN') return false;
    if (role && role !== 'ADMIN' && u.role === 'ADMIN') return false;
    if (!role && u.role === 'ADMIN') return false;
    if (status && u.status !== status) return false;
    if (qSearch) {
      const hay = `${u.fullName} ${u.email} ${u.mobile}`.toLowerCase();
      if (!hay.includes(qSearch)) return false;
    }
    return true;
  });

  const p = Math.max(1, Number(page) || 1);
  const size = Math.min(Math.max(1, Number(pageSize) || 20), 100);
  const users = filtered.slice((p - 1) * size, p * size).map((u) => {
    const attempts = memoryStore.sessions.filter(
      (s) => s.userId === u.id && s.submittedAt
    );
    const totalQ = attempts.reduce((sum, a) => sum + a.total, 0);
    const totalC = attempts.reduce((sum, a) => sum + a.correct, 0);
    return {
      id: u.id,
      fullName: u.fullName,
      email: u.email,
      mobile: u.mobile,
      targetExamId: u.targetExamId,
      role: u.role,
      status: u.status,
      createdAt: u.createdAt,
      quizzesDone: attempts.length,
      accuracyPct: totalQ > 0 ? Math.round((totalC / totalQ) * 100) : 0,
    };
  });

  res.json({
    total: filtered.length,
    page: p,
    pageSize: size,
    users,
  });
});

router.put('/users/:id/status', (req, res, next) => {
  const user = memoryStore.users.find((u) => u.id === req.params.id);
  if (!user) {
    res.status(404);
    return next(new Error('User not found'));
  }
  const status = req.body?.status;
  if (!['ACTIVE', 'SUSPENDED'].includes(status)) {
    res.status(400);
    return next(new Error('Invalid status'));
  }
  user.status = status;
  return res.json({});
});

router.get('/reports', (req, res) => {
  const days = Math.min(Math.max(Number(req.query.days) || 7, 1), 90);
  const attempts = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const date = d.toISOString().slice(0, 10);
    const count = memoryStore.sessions.filter(
      (s) => s.submittedAt && s.submittedAt.slice(0, 10) === date
    ).length;
    attempts.push({ date, count });
  }

  const accuracy = memoryStore.subjects.map((sub) => {
    const subAttempts = memoryStore.sessions.filter(
      (s) => s.submittedAt && s.subjectId === sub.id
    );
    const answered = subAttempts.reduce((sum, a) => sum + a.total, 0);
    const correct = subAttempts.reduce((sum, a) => sum + a.correct, 0);
    return {
      subjectId: sub.id,
      subject: sub.en,
      answered,
      pct: answered > 0 ? Math.round((correct / answered) * 100) : 0,
    };
  });

  res.json({ attempts, accuracy });
});

export default router;
