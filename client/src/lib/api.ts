import type {
  ApiErrorResponse,
  CreateQuestionSetPayload,
  GradeLevel,
  QuestionSetDTO,
  QuestionSetListResponse,
  QuestionSetMutationResponse,
  UpdateQuestionSetPayload,
} from '@langrush/shared';

import { API_BASE_URL } from './serverUrl';

const baseUrl = API_BASE_URL;

async function readError(response: Response): Promise<Error> {
  try {
    const body = (await response.json()) as ApiErrorResponse;

    if (body?.error) {
      return new Error(body.error);
    }
  } catch {
    // Fall through to the HTTP status.
  }

  return new Error(`HTTP ${response.status}`);
}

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

async function mutateQuestionSet(
  path: string,
  method: 'POST' | 'PUT',
  payload: CreateQuestionSetPayload | UpdateQuestionSetPayload,
): Promise<QuestionSetDTO> {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw await readError(response);
  }

  const data = (await response.json()) as QuestionSetMutationResponse;

  if (!data.ok || !data.set) {
    throw new Error(data.error ?? 'INTERNAL_ERROR');
  }

  return data.set;
}

export function createQuestionSet(
  payload: CreateQuestionSetPayload,
): Promise<QuestionSetDTO> {
  return mutateQuestionSet('/api/question-sets', 'POST', payload);
}

export function updateQuestionSet(
  id: string,
  payload: UpdateQuestionSetPayload,
): Promise<QuestionSetDTO> {
  return mutateQuestionSet(
    `/api/question-sets/${encodeURIComponent(id)}`,
    'PUT',
    payload,
  );
}
