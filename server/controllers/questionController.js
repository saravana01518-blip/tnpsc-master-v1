import { isDbConnected } from '../config/db.js';
import Question from '../models/Question.js';
import { memoryStore } from '../utils/inMemoryStore.js';

export async function getPracticeQuestions(req, res, next) {
  try {
    const { examGroup, unitNumber, topicId, difficulty, mode, limit } = req.query;

    const filter = {};
    if (examGroup) filter.examGroup = examGroup;
    if (unitNumber) filter.unitNumber = Number(unitNumber);
    if (topicId) filter.topicId = String(topicId).trim();
    if (difficulty) filter.difficulty = String(difficulty).trim().toLowerCase();

    const parsedLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
    const isTimed = String(mode || '').toLowerCase() === 'timed';

    let questions;
    if (isDbConnected()) {
      const projection = isTimed ? '-correctOption -explanation' : '';
      questions = await Question.find(filter)
        .select(projection)
        .limit(parsedLimit)
        .lean();
    } else {
      questions = memoryStore.questions
        .filter((q) => {
          if (filter.examGroup && q.examGroup !== filter.examGroup) return false;
          if (filter.unitNumber && q.unitNumber !== filter.unitNumber) return false;
          if (filter.topicId && q.topicId !== filter.topicId) return false;
          if (filter.difficulty && q.difficulty !== filter.difficulty) return false;
          return true;
        })
        .slice(0, parsedLimit)
        .map((q) => {
          if (!isTimed) return q;
          const { correctOption, explanation, ...rest } = q;
          return rest;
        });
    }

    res.status(200).json({
      success: true,
      data: questions,
      message: 'Practice questions fetched successfully',
    });
  } catch (error) {
    next(error);
  }
}
