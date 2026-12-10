import type { Question, QuestionSet } from '@prisma/client';

import type { QuestionDTO, QuestionSetDTO } from '@langrush/shared';

/**
 * Converts a Prisma question row into the shared DTO.
 * Returns null for malformed data (e.g. options is not 3 strings).
 */
export function toQuestionDTO(question: Question): QuestionDTO | null {
  const { options, correctIndex } = question;

  if (!Array.isArray(options) || options.length !== 3) {
    return null;
  }

  const [first, second, third] = options;

  if (
    typeof first !== 'string' ||
    typeof second !== 'string' ||
    typeof third !== 'string'
  ) {
    return null;
  }

  if (correctIndex < 0 || correctIndex > 2) {
    return null;
  }

  return {
    id: question.id,
    setId: question.setId,
    promptText: question.promptText,
    audioText: question.audioText,
    imageUrl: question.imageUrl,
    isAudioOnly: question.isAudioOnly,
    options: [first, second, third],
    correctIndex: correctIndex as 0 | 1 | 2,
  };
}

export function toQuestionSetDTO(set: QuestionSet): QuestionSetDTO {
  return {
    id: set.id,
    title: set.title,
    gradeLevel: set.gradeLevel,
    language: set.language,
  };
}
