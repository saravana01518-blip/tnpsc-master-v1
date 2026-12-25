import { isDbConnected } from '../config/db.js';
import Question from '../models/Question.js';
import QuizAttempt from '../models/QuizAttempt.js';
import User from '../models/User.js';
import { generateId, memoryStore } from '../utils/inMemoryStore.js';
import { calculateUpdatedStreak } from '../utils/streakHelper.js';

export async function submitQuiz(req, res, next) {
  try {
    const { mode = 'untimed', examGroup = 'Group 2', topicId = null, answers = [], durationSec = 0 } =
      req.body;

    if (!Array.isArray(answers) || answers.length === 0) {
      res.status(400);
      throw new Error('Answers array is required');
    }

    const questionIds = answers.map((a) => a.questionId).filter(Boolean);
    const idSet = new Set(questionIds.map(String));

    const questions = isDbConnected()
      ? await Question.find({ _id: { $in: questionIds } }).lean()
      : memoryStore.questions.filter((q) => idSet.has(String(q._id)));

    const questionMap = new Map(questions.map((q) => [String(q._id), q]));

    let score = 0;
    const gradedAnswers = [];
    const breakdown = [];

    for (const item of answers) {
      const q = questionMap.get(String(item.questionId));
      if (!q) continue;

      const selectedOption = item.selectedOption || null;
      const isCorrect = selectedOption === q.correctOption;
      if (isCorrect) score += 1;

      gradedAnswers.push({
        questionId: q._id,
        selectedOption,
        isCorrect,
        timeTakenSec: Number(item.timeTakenSec) || 0,
      });

      breakdown.push({
        questionId: q._id,
        selectedOption,
        correctOption: q.correctOption,
        isCorrect,
        explanation: q.explanation,
      });
    }

    if (gradedAnswers.length === 0) {
      res.status(400);
      throw new Error('No valid questions found for submitted answers');
    }

    let attemptId;
    let updatedStreak = null;

    if (isDbConnected()) {
      const attempt = await QuizAttempt.create({
        userId: req.user ? req.user._id : null,
        mode,
        examGroup,
        topicId,
        answers: gradedAnswers,
        score,
        totalQuestions: gradedAnswers.length,
        durationSec: Number(durationSec) || 0,
        completedAt: new Date(),
      });
      attemptId = attempt._id;

      if (req.user) {
        const user = await User.findById(req.user._id);
        if (user) {
          user.stats.totalAttempted += gradedAnswers.length;
          user.stats.totalCorrect += score;
          user.streak = calculateUpdatedStreak(user.streak, new Date());
          await user.save();
          updatedStreak = user.streak;
        }
      }
    } else {
      attemptId = generateId('att');
      memoryStore.quizAttempts.push({
        _id: attemptId,
        userId: req.user ? req.user._id : null,
        mode,
        examGroup,
        topicId,
        answers: gradedAnswers,
        score,
        totalQuestions: gradedAnswers.length,
        durationSec: Number(durationSec) || 0,
        completedAt: new Date(),
      });

      if (req.user) {
        const user = memoryStore.users.find((u) => String(u._id) === String(req.user._id));
        if (user) {
          user.stats.totalAttempted += gradedAnswers.length;
          user.stats.totalCorrect += score;
          user.streak = calculateUpdatedStreak(user.streak, new Date());
          updatedStreak = user.streak;
        }
      }
    }

    const accuracy = Math.round((score / gradedAnswers.length) * 100);

    res.status(201).json({
      success: true,
      data: {
        attemptId,
        score,
        totalQuestions: gradedAnswers.length,
        accuracy,
        streak: updatedStreak,
        breakdown,
      },
      message: 'Quiz graded and saved successfully',
    });
  } catch (error) {
    next(error);
  }
}

export async function getQuizHistory(req, res, next) {
  try {
    let attempts;
    let topicSummary;

    if (isDbConnected()) {
      [attempts, topicSummary] = await Promise.all([
        QuizAttempt.find({ userId: req.user._id })
          .sort({ completedAt: -1 })
          .limit(20)
          .select('-answers')
          .lean(),
        QuizAttempt.aggregate([
          { $match: { userId: req.user._id, topicId: { $ne: null } } },
          {
            $group: {
              _id: '$topicId',
              attempts: { $sum: 1 },
              totalScore: { $sum: '$score' },
              totalQuestions: { $sum: '$totalQuestions' },
            },
          },
          {
            $project: {
              _id: 0,
              topicId: '$_id',
              attempts: 1,
              totalScore: 1,
              totalQuestions: 1,
              accuracyPct: {
                $cond: [
                  { $gt: ['$totalQuestions', 0] },
                  {
                    $round: [
                      { $multiply: [{ $divide: ['$totalScore', '$totalQuestions'] }, 100] },
                      0,
                    ],
                  },
                  0,
                ],
              },
            },
          },
        ]),
      ]);
    } else {
      const userAttempts = memoryStore.quizAttempts
        .filter((a) => String(a.userId) === String(req.user._id))
        .sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt));

      attempts = userAttempts.slice(0, 20).map(({ answers, ...rest }) => rest);

      const topicMap = new Map();
      for (const att of userAttempts) {
        if (!att.topicId) continue;
        const entry = topicMap.get(att.topicId) || {
          topicId: att.topicId,
          attempts: 0,
          totalScore: 0,
          totalQuestions: 0,
        };
        entry.attempts += 1;
        entry.totalScore += att.score;
        entry.totalQuestions += att.totalQuestions;
        topicMap.set(att.topicId, entry);
      }
      topicSummary = Array.from(topicMap.values()).map((entry) => ({
        ...entry,
        accuracyPct:
          entry.totalQuestions > 0
            ? Math.round((entry.totalScore / entry.totalQuestions) * 100)
            : 0,
      }));
    }

    res.status(200).json({
      success: true,
      data: {
        attempts,
        topicAccuracy: topicSummary,
      },
      message: 'Quiz history fetched successfully',
    });
  } catch (error) {
    next(error);
  }
}
