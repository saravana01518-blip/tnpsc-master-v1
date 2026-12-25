import { Router } from 'express';
import { formatUser } from '../controllers/authController.js';
import { protect } from '../middleware/authMiddleware.js';
import { getUserPreferences, memoryStore, saveUserPreferences } from '../utils/inMemoryStore.js';

const router = Router();

router.get('/stats', protect, (req, res) => {
  const attempts = memoryStore.sessions.filter(
    (s) => s.userId === req.user.id && s.submittedAt
  );
  const quizzesDone = attempts.length;
  const totalQuestionsAttempted = attempts.reduce((sum, a) => sum + (a.answeredCount ?? a.total), 0);
  const totalCorrect = attempts.reduce((sum, a) => sum + a.correct, 0);
  const accuracyPct =
    totalQuestionsAttempted > 0
      ? Math.round((totalCorrect / totalQuestionsAttempted) * 100)
      : 0;

  res.json({
    stats: {
      streakDays: req.user.streakDays || 0,
      quizzesDone,
      totalQuestionsAttempted,
      totalCorrect,
      lastActiveDate: req.user.lastActiveDate || null,
      accuracyPct,
      revisionCount: req.user.missedQuestionIds ? req.user.missedQuestionIds.size : 0,
    },
  });
});

router.get('/preferences', protect, (req, res) => {
  const preferences = getUserPreferences(req.user.id);
  res.json({ preferences });
});

router.put('/preferences', protect, (req, res) => {
  const current = getUserPreferences(req.user.id);
  const patch = req.body || {};
  if (patch.languageMode && ['EN', 'TA', 'BOTH'].includes(patch.languageMode)) {
    current.languageMode = patch.languageMode;
  }
  if (typeof patch.timerDefault === 'boolean') {
    current.timerDefault = patch.timerDefault;
  }
  if (typeof patch.defaultQuestionCount === 'number' && patch.defaultQuestionCount >= 1) {
    current.defaultQuestionCount = Math.min(100, Math.round(patch.defaultQuestionCount));
  }
  if (typeof patch.revealAfterAnswer === 'boolean') {
    current.revealAfterAnswer = patch.revealAfterAnswer;
  }
  if (typeof patch.darkMode === 'boolean') {
    current.darkMode = patch.darkMode;
  }
  saveUserPreferences();
  res.json({ preferences: current });
});

router.put('/target-exam', protect, (req, res) => {
  const examId = String(req.body?.examId || '').trim();
  const exam = memoryStore.exams.find((e) => e.id === examId);
  if (!exam) {
    res.status(400);
    throw new Error('Invalid exam selection');
  }
  req.user.targetExamId = exam.id;
  res.json({ user: formatUser(req.user) });
});

export default router;
