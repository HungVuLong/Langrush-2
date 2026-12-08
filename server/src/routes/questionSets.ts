import { Router } from 'express';

import type { GradeLevel, QuestionSetListResponse } from '@langrush/shared';

import { toQuestionSetDTO } from '../lib/mappers';
import { prisma } from '../lib/prisma';

export const questionSetsRouter = Router();

/**
 * GET /api/question-sets?gradeLevel=PRIMARY|SECONDARY
 * Returns the question sets, optionally filtered by grade level.
 */
questionSetsRouter.get('/', async (req, res) => {
  const rawGradeLevel = req.query.gradeLevel;

  let gradeLevel: GradeLevel | undefined;

  if (rawGradeLevel !== undefined) {
    const normalized =
      typeof rawGradeLevel === 'string' ? rawGradeLevel.toUpperCase() : '';

    if (normalized === 'PRIMARY' || normalized === 'SECONDARY') {
      gradeLevel = normalized;
    } else {
      res.status(400).json({ error: 'INVALID_GRADE_LEVEL' });
      return;
    }
  }

  try {
    const sets = await prisma.questionSet.findMany({
      where: gradeLevel ? { gradeLevel } : {},
      orderBy: { title: 'asc' },
    });

    const body: QuestionSetListResponse = {
      sets: sets.map(toQuestionSetDTO),
    };

    res.json(body);
  } catch (error) {
    console.error('[api] GET /api/question-sets failed:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR' });
  }
});
