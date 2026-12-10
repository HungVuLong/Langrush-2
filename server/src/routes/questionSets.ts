import { Router } from 'express';

import type {
  GradeLevel,
  QuestionInputDTO,
  QuestionLanguage,
  QuestionSetListResponse,
  QuestionSetMutationResponse,
} from '@langrush/shared';

import { toQuestionSetDTO } from '../lib/mappers';
import { prisma } from '../lib/prisma';

export const questionSetsRouter = Router();

const MIN_QUESTIONS = 5;
const MAX_QUESTIONS = 100;
const MAX_TITLE_LENGTH = 100;
const MAX_PROMPT_LENGTH = 300;
const MAX_OPTION_LENGTH = 120;
const MAX_MEDIA_LENGTH = 500;

interface ParsedQuestionSet {
  title: string;
  gradeLevel: GradeLevel;
  language: QuestionLanguage;
  editCode: string;
  questions: QuestionInputDTO[];
}

type ParseResult =
  | { ok: true; value: ParsedQuestionSet }
  | { ok: false; error: string };

function asTrimmedString(value: unknown, maxLength: number): string | null {
  if (typeof value !== 'string') {
    return null;
  }

  const trimmed = value.trim();

  if (trimmed.length === 0 || trimmed.length > maxLength) {
    return null;
  }

  return trimmed;
}

function parseQuestions(value: unknown): QuestionInputDTO[] | null {
  if (!Array.isArray(value)) {
    return null;
  }

  const parsed: QuestionInputDTO[] = [];

  for (const raw of value) {
    if (!raw || typeof raw !== 'object') {
      return null;
    }

    const candidate = raw as Record<string, unknown>;
    const promptText = asTrimmedString(candidate.promptText, MAX_PROMPT_LENGTH);
    const options = candidate.options;

    if (
      !promptText ||
      !Array.isArray(options) ||
      options.length !== 3
    ) {
      return null;
    }

    const [first, second, third] = options;
    const optionValues = [first, second, third].map((option) =>
      asTrimmedString(option, MAX_OPTION_LENGTH),
    );

    if (optionValues.some((option) => option === null)) {
      return null;
    }

    const correctIndex = candidate.correctIndex;

    if (
      correctIndex !== 0 &&
      correctIndex !== 1 &&
      correctIndex !== 2
    ) {
      return null;
    }

    let imageUrl: string | null = null;

    if (
      candidate.imageUrl !== undefined &&
      candidate.imageUrl !== null
    ) {
      if (typeof candidate.imageUrl !== 'string') {
        return null;
      }

      const trimmed = candidate.imageUrl.trim();

      if (trimmed.length > 0) {
        if (
          trimmed.length > MAX_MEDIA_LENGTH ||
          !/^https?:\/\/\S+$/i.test(trimmed)
        ) {
          return null;
        }

        imageUrl = trimmed;
      }
    }

    let audioText: string | null = null;

    if (candidate.audioText !== undefined && candidate.audioText !== null) {
      if (typeof candidate.audioText !== 'string') {
        return null;
      }

      const trimmed = candidate.audioText.trim();

      if (trimmed.length > MAX_MEDIA_LENGTH) {
        return null;
      }

      audioText = trimmed.length > 0 ? trimmed : null;
    }

    // Blind Audio Challenge flag (optional, defaults to false).
    let isAudioOnly = false;

    if (
      candidate.isAudioOnly !== undefined &&
      candidate.isAudioOnly !== null
    ) {
      if (typeof candidate.isAudioOnly !== 'boolean') {
        return null;
      }

      isAudioOnly = candidate.isAudioOnly;
    }

    parsed.push({
      promptText,
      audioText,
      imageUrl,
      isAudioOnly,
      options: optionValues as [string, string, string],
      correctIndex,
    });
  }

  return parsed;
}

function parseQuestionSetBody(body: unknown): ParseResult {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'INVALID_QUESTION_SET_PAYLOAD' };
  }

  const candidate = body as Record<string, unknown>;
  const title = asTrimmedString(candidate.title, MAX_TITLE_LENGTH);

  if (!title) {
    return { ok: false, error: 'INVALID_SET_TITLE' };
  }

  const rawGradeLevel =
    typeof candidate.gradeLevel === 'string'
      ? candidate.gradeLevel.toUpperCase()
      : '';

  if (rawGradeLevel !== 'PRIMARY' && rawGradeLevel !== 'SECONDARY') {
    return { ok: false, error: 'INVALID_GRADE_LEVEL' };
  }

  const rawLanguage =
    typeof candidate.language === 'string'
      ? candidate.language.toLowerCase()
      : '';

  if (rawLanguage !== 'en' && rawLanguage !== 'ja') {
    return { ok: false, error: 'INVALID_LANGUAGE' };
  }

  const editCode =
    typeof candidate.editCode === 'string' ? candidate.editCode.trim() : '';

  if (!/^\d{4}$/.test(editCode)) {
    return { ok: false, error: 'INVALID_EDIT_CODE_FORMAT' };
  }

  if (!Array.isArray(candidate.questions)) {
    return { ok: false, error: 'INVALID_QUESTIONS' };
  }

  if (candidate.questions.length < MIN_QUESTIONS) {
    return { ok: false, error: 'TOO_FEW_QUESTIONS' };
  }

  if (candidate.questions.length > MAX_QUESTIONS) {
    return { ok: false, error: 'TOO_MANY_QUESTIONS' };
  }

  const questions = parseQuestions(candidate.questions);

  if (!questions) {
    return { ok: false, error: 'INVALID_QUESTIONS' };
  }

  return {
    ok: true,
    value: {
      title,
      gradeLevel: rawGradeLevel,
      language: rawLanguage,
      editCode,
      questions,
    },
  };
}

function toCreateData(value: ParsedQuestionSet) {
  return {
    title: value.title,
    gradeLevel: value.gradeLevel,
    language: value.language,
    editCode: value.editCode,
    questions: {
      create: value.questions.map((question) => ({
        promptText: question.promptText,
        audioText: question.audioText ?? null,
        imageUrl: question.imageUrl ?? null,
        isAudioOnly: question.isAudioOnly ?? false,
        options: question.options,
        correctIndex: question.correctIndex,
      })),
    },
  };
}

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

/**
 * POST /api/question-sets
 * Creates a teacher-authored set protected by a 4-digit edit code.
 */
questionSetsRouter.post('/', async (req, res) => {
  const parsed = parseQuestionSetBody(req.body);

  if (!parsed.ok) {
    res.status(400).json({ error: parsed.error });
    return;
  }

  try {
    const set = await prisma.questionSet.create({
      data: toCreateData(parsed.value),
    });

    const body: QuestionSetMutationResponse = {
      ok: true,
      set: toQuestionSetDTO(set),
    };

    res.status(201).json(body);
  } catch (error) {
    console.error('[api] POST /api/question-sets failed:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR' });
  }
});

/**
 * PUT /api/question-sets/:id
 * Replaces a custom set after checking its 4-digit edit code.
 */
questionSetsRouter.put('/:id', async (req, res) => {
  const id = req.params.id;
  const rawCode =
    req.body && typeof req.body.editCode === 'string'
      ? req.body.editCode.trim()
      : '';

  if (!/^\d{4}$/.test(rawCode)) {
    res.status(400).json({ error: 'INVALID_EDIT_CODE_FORMAT' });
    return;
  }

  try {
    const existing = await prisma.questionSet.findUnique({
      where: { id },
      select: { id: true, editCode: true },
    });

    if (!existing) {
      res.status(404).json({ error: 'QUESTION_SET_NOT_FOUND' });
      return;
    }

    if (!existing.editCode) {
      res.status(403).json({ error: 'QUESTION_SET_NOT_EDITABLE' });
      return;
    }

    if (existing.editCode !== rawCode) {
      res.status(403).json({ error: 'INVALID_EDIT_CODE' });
      return;
    }

    const parsed = parseQuestionSetBody(req.body);

    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    const set = await prisma.questionSet.update({
      where: { id },
      data: {
        title: parsed.value.title,
        gradeLevel: parsed.value.gradeLevel,
        language: parsed.value.language,
        questions: {
          deleteMany: {},
          create: parsed.value.questions.map((question) => ({
            promptText: question.promptText,
            audioText: question.audioText ?? null,
            imageUrl: question.imageUrl ?? null,
            isAudioOnly: question.isAudioOnly ?? false,
            options: question.options,
            correctIndex: question.correctIndex,
          })),
        },
      },
    });

    const body: QuestionSetMutationResponse = {
      ok: true,
      set: toQuestionSetDTO(set),
    };

    res.json(body);
  } catch (error) {
    console.error('[api] PUT /api/question-sets failed:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR' });
  }
});
