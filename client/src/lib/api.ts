import type {
  GradeLevel,
  QuestionSetDTO,
  QuestionSetListResponse,
} from '@langrush/shared';

const baseUrl = import.meta.env.VITE_SERVER_URL ?? '';

export async function fetchQuestionSets(
  gradeLevel: GradeLevel,
): Promise<QuestionSetDTO[]> {
  const response = await fetch(
    `${baseUrl}/api/question-sets?gradeLevel=${gradeLevel}`,
  );

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const data = (await response.json()) as QuestionSetListResponse;
  return data.sets;
}
