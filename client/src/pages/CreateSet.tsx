import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import type {
  CreateQuestionSetPayload,
  GradeLevel,
  QuestionLanguage,
  QuestionSetDTO,
} from '@langrush/shared';

import { createQuestionSet } from '../lib/api';
import { errorMessage } from '../lib/messages';
import { parseBulkQuestionText } from '../lib/questionCsv';

const MIN_QUESTIONS = 5;

const EMOJIS = [
  '🐶',
  '🐱',
  '🐘',
  '🦁',
  '🐟',
  '🍎',
  '🍌',
  '🚗',
  '🏫',
  '☀️',
  '🌧️',
  '⚽',
  '🎨',
  '📚',
];

const GRADES: { id: GradeLevel; label: string; hint: string }[] = [
  { id: 'PRIMARY', label: 'Tiểu học', hint: 'Lớp 1 – 5' },
  { id: 'SECONDARY', label: 'THCS', hint: 'Lớp 6 – 9' },
];

const LANGUAGES: { id: QuestionLanguage; label: string }[] = [
  { id: 'en', label: 'EN · English' },
  { id: 'ja', label: 'JA · 日本語' },
];

interface DraftQuestion {
  key: string;
  promptText: string;
  options: [string, string, string];
  correctIndex: 0 | 1 | 2;
  imageUrl: string;
  isAudioOnly: boolean;
}

const OPTION_LABELS = ['A', 'B', 'C'];

function draftKey(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function emptyQuestion(): DraftQuestion {
  return {
    key: draftKey(),
    promptText: '',
    options: ['', '', ''],
    correctIndex: 0,
    imageUrl: '',
    isAudioOnly: false,
  };
}

const inputClass =
  'w-full rounded-xl border-2 border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-800 outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-sky-400';

export function CreateSetPage() {
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [gradeLevel, setGradeLevel] = useState<GradeLevel>('PRIMARY');
  const [language, setLanguage] = useState<QuestionLanguage>('en');
  const [editCode, setEditCode] = useState('');
  const [questions, setQuestions] = useState<DraftQuestion[]>([
    emptyQuestion(),
  ]);
  const [bulkText, setBulkText] = useState('');
  const [bulkNotice, setBulkNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [createdSet, setCreatedSet] = useState<QuestionSetDTO | null>(null);

  const answeredCount = questions.filter(
    (question) =>
      question.promptText.trim().length > 0 &&
      question.options.every((option) => option.trim().length > 0),
  ).length;

  const updateQuestion = (
    key: string,
    patch: Partial<Omit<DraftQuestion, 'key'>>,
  ) => {
    setQuestions((current) =>
      current.map((question) =>
        question.key === key ? { ...question, ...patch } : question,
      ),
    );
  };

  const updateOption = (key: string, index: number, value: string) => {
    setQuestions((current) =>
      current.map((question) => {
        if (question.key !== key) {
          return question;
        }

        const options = [...question.options] as [string, string, string];
        options[index] = value;
        return { ...question, options };
      }),
    );
  };

  const addQuestion = () => {
    setQuestions((current) => [...current, emptyQuestion()]);
  };

  const removeQuestion = (key: string) => {
    setQuestions((current) => {
      if (current.length <= 1) {
        return current;
      }

      return current.filter((question) => question.key !== key);
    });
  };

  const insertEmoji = (key: string, emoji: string) => {
    const question = questions.find((item) => item.key === key);

    if (!question) {
      return;
    }

    const prompt = question.promptText.trimStart();
    updateQuestion(key, {
      promptText: prompt.startsWith(emoji)
        ? prompt
        : `${emoji} ${prompt}`.trimEnd(),
    });
  };

  const handleBulkImport = () => {
    const parsed = parseBulkQuestionText(bulkText);

    if (parsed.questions.length === 0) {
      setBulkNotice(
        'Không đọc được câu hỏi nào. Kiểm tra lại 5 cột: Câu hỏi | A | B | C | 1/2/3.',
      );
      return;
    }

    const imported: DraftQuestion[] = parsed.questions.map((question) => ({
      key: draftKey(),
      promptText: question.promptText,
      options: [...question.options] as [string, string, string],
      correctIndex: question.correctIndex,
      imageUrl: '',
      isAudioOnly: question.isAudioOnly === true,
    }));

    setQuestions((current) => {
      const hasContent = current.some(
        (question) =>
          question.promptText.trim().length > 0 ||
          question.options.some((option) => option.trim().length > 0),
      );

      return hasContent ? [...current, ...imported] : imported;
    });

    setBulkText('');
    setBulkNotice(
      `Đã thêm ${imported.length} câu${
        parsed.skipped > 0 ? `, bỏ qua ${parsed.skipped} dòng lỗi` : ''
      }.`,
    );
    setError(null);
  };

  const handleSubmit = async () => {
    setError(null);

    const trimmedTitle = title.trim();

    if (!trimmedTitle) {
      setError('Hãy nhập tên bộ đề.');
      return;
    }

    if (!/^\d{4}$/.test(editCode)) {
      setError('Mã chỉnh sửa phải gồm đúng 4 chữ số.');
      return;
    }

    const prepared = questions
      .map((question) => ({
        promptText: question.promptText.trim(),
        options: question.options.map((option) => option.trim()) as [
          string,
          string,
          string,
        ],
        correctIndex: question.correctIndex,
        imageUrl: question.imageUrl.trim(),
        isAudioOnly: question.isAudioOnly,
      }))
      .filter(
        (question) =>
          question.promptText.length > 0 &&
          question.options.every((option) => option.length > 0),
      );

    if (prepared.length < MIN_QUESTIONS) {
      setError(`Bộ đề cần ít nhất ${MIN_QUESTIONS} câu hỏi đầy đủ.`);
      return;
    }

    const payload: CreateQuestionSetPayload = {
      title: trimmedTitle,
      gradeLevel,
      language,
      editCode,
      questions: prepared.map((question) => ({
        promptText: question.promptText,
        options: question.options,
        correctIndex: question.correctIndex,
        imageUrl: question.imageUrl ? question.imageUrl : null,
        isAudioOnly: question.isAudioOnly,
      })),
    };

    setSubmitting(true);

    try {
      const set = await createQuestionSet(payload);
      setCreatedSet(set);
    } catch (caught) {
      setError(
        errorMessage(caught instanceof Error ? caught.message : undefined),
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (createdSet) {
    return (
      <div className="flex h-full w-full items-center justify-center overflow-y-auto bg-gradient-to-b from-emerald-300 via-sky-200 to-sky-100 p-5">
        <div className="w-full max-w-xl rounded-[2rem] bg-white p-6 text-center shadow-2xl">
          <p className="text-5xl">🎉</p>
          <h1 className="mt-3 text-2xl font-black text-slate-800">
            Đã tạo bộ đề!
          </h1>
          <p className="mt-1 text-sm font-bold text-slate-500">
            {createdSet.title}
          </p>

          <div className="mt-4 rounded-2xl bg-amber-50 px-4 py-3 text-left">
            <p className="text-xs font-extrabold uppercase tracking-wider text-amber-700">
              Mã chỉnh sửa của bạn
            </p>
            <p className="mt-1 text-3xl font-black tracking-[0.35em] text-amber-600">
              {editCode}
            </p>
            <p className="mt-1 text-[11px] font-semibold text-amber-700/80">
              Ghi lại mã này để sửa bộ đề sau. Không cần tạo tài khoản.
            </p>
          </div>

          <p className="mt-4 text-xs font-semibold leading-relaxed text-slate-400">
            Bộ đề đã sẵn sàng trong mục “Tạo phòng mới” ở trang chủ. Chọn đúng
            cấp học và bộ đề để mở phòng cho lớp.
          </p>

          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="flex-1 rounded-2xl bg-gradient-to-b from-sky-400 to-sky-500 px-5 py-3 text-sm font-black text-white shadow-[0_4px_0_#0369a1] transition active:translate-y-0.5 active:shadow-[0_1px_0_#0369a1]"
            >
              🏠 Về trang chủ
            </button>
            <button
              type="button"
              onClick={() => {
                setCreatedSet(null);
                setTitle('');
                setEditCode('');
                setQuestions([emptyQuestion()]);
                setBulkText('');
                setBulkNotice(null);
              }}
              className="flex-1 rounded-2xl bg-slate-100 px-5 py-3 text-sm font-black text-slate-600 transition hover:bg-slate-200"
            >
              ➕ Tạo bộ đề khác
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full w-full overflow-y-auto bg-gradient-to-b from-sky-300 via-sky-100 to-emerald-100">
      <div className="mx-auto w-full max-w-4xl px-4 py-5 sm:px-6 sm:py-8">
        <header className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.3em] text-sky-700/70">
              Teacher Tools
            </p>
            <h1 className="text-2xl font-black text-slate-800 sm:text-3xl">
              Tạo bộ đề nhanh
            </h1>
            <p className="mt-1 text-xs font-semibold text-slate-500">
              Nhập tay hoặc dán trực tiếp từ Excel/CSV. Tối thiểu{' '}
              {MIN_QUESTIONS} câu.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="rounded-full bg-white/90 px-4 py-2 text-sm font-extrabold text-slate-500 shadow transition hover:bg-white"
          >
            ← Trang chủ
          </button>
        </header>

        <section className="mt-4 rounded-[1.75rem] bg-white/95 p-4 shadow-xl sm:p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="set-title"
                className="text-xs font-extrabold uppercase tracking-wider text-slate-500"
              >
                Tên bộ đề
              </label>
              <input
                id="set-title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={100}
                placeholder="VD: Animals – Grade 2 Review"
                className={`mt-1 ${inputClass}`}
              />
            </div>

            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Cấp học
              </p>
              <div className="mt-1 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1.5">
                {GRADES.map((grade) => {
                  const active = grade.id === gradeLevel;

                  return (
                    <button
                      key={grade.id}
                      type="button"
                      onClick={() => setGradeLevel(grade.id)}
                      className={`rounded-lg px-2 py-2 text-center text-xs font-extrabold transition ${
                        active
                          ? 'bg-white text-slate-800 shadow'
                          : 'text-slate-500 hover:bg-white/60'
                      }`}
                    >
                      {grade.label}
                      <span className="block text-[10px] font-semibold text-slate-400">
                        {grade.hint}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Ngôn ngữ
              </p>
              <div className="mt-1 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1.5">
                {LANGUAGES.map((item) => {
                  const active = item.id === language;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setLanguage(item.id)}
                      className={`rounded-lg px-2 py-2.5 text-xs font-extrabold transition ${
                        active
                          ? 'bg-white text-slate-800 shadow'
                          : 'text-slate-500 hover:bg-white/60'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="edit-code"
                className="text-xs font-extrabold uppercase tracking-wider text-slate-500"
              >
                Mã chỉnh sửa (4 số)
              </label>
              <input
                id="edit-code"
                value={editCode}
                onChange={(event) =>
                  setEditCode(event.target.value.replace(/\D/g, '').slice(0, 4))
                }
                inputMode="numeric"
                autoComplete="off"
                placeholder="VD: 2468"
                className={`mt-1 text-center text-lg font-black tracking-[0.35em] ${inputClass}`}
              />
              <p className="mt-1 text-[11px] font-semibold text-slate-400">
                Dùng để sửa bộ đề sau này, không cần tài khoản.
              </p>
            </div>

            <div className="rounded-xl bg-sky-50 px-3 py-2 text-[11px] font-semibold leading-relaxed text-sky-700">
              Mẹo: mỗi câu có đúng 3 đáp án. Bấm nút tròn cạnh đáp án đúng để
              đánh dấu.
            </div>
          </div>
        </section>

        <section className="mt-4 rounded-[1.75rem] bg-white/95 p-4 shadow-xl sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-black text-slate-800">
                Dán từ Excel / CSV
              </h2>
              <p className="text-xs font-semibold text-slate-400">
                5 cột: Câu hỏi | Đáp án A | Đáp án B | Đáp án C | Vị trí đúng
                (1/2/3)
              </p>
            </div>
          </div>

          <textarea
            value={bulkText}
            onChange={(event) => {
              setBulkText(event.target.value);
              setBulkNotice(null);
            }}
            rows={5}
            placeholder={`Which animal says meow?\tDog\tCat\tCow\t2\nWhich animal is the king?\tLion\tFish\tBird\t1`}
            className="mt-3 w-full resize-y rounded-xl border-2 border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-800 outline-none transition focus:border-sky-400 focus:bg-white"
          />

          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleBulkImport}
              disabled={bulkText.trim().length === 0}
              className="rounded-xl bg-sky-500 px-4 py-2 text-xs font-extrabold text-white transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              ⚡ Dán & thêm câu hỏi
            </button>
            <button
              type="button"
              onClick={() => {
                setBulkText('');
                setBulkNotice(null);
              }}
              className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-extrabold text-slate-500 transition hover:bg-slate-200"
            >
              Xóa nội dung
            </button>
            {bulkNotice && (
              <span className="text-[11px] font-bold text-emerald-600">
                {bulkNotice}
              </span>
            )}
          </div>
        </section>

        <section className="mt-4 space-y-3">
          {questions.map((question, questionNumber) => (
            <article
              key={question.key}
              className="rounded-[1.75rem] bg-white/95 p-4 shadow-xl sm:p-5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-sky-100 text-sm font-black text-sky-600">
                    {questionNumber + 1}
                  </span>
                  <p className="text-sm font-extrabold text-slate-700">
                    Câu hỏi
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeQuestion(question.key)}
                  disabled={questions.length <= 1}
                  className="rounded-full bg-rose-50 px-3 py-1.5 text-xs font-extrabold text-rose-500 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Xóa
                </button>
              </div>

              <textarea
                value={question.promptText}
                onChange={(event) =>
                  updateQuestion(question.key, {
                    promptText: event.target.value,
                  })
                }
                rows={2}
                maxLength={300}
                placeholder="Nhập câu hỏi..."
                className={`mt-2 resize-y ${inputClass}`}
              />

              <div className="mt-2">
                <label className="text-[11px] font-bold text-slate-400">
                  Link ảnh minh họa (không bắt buộc)
                </label>
                <input
                  value={question.imageUrl}
                  onChange={(event) =>
                    updateQuestion(question.key, {
                      imageUrl: event.target.value,
                    })
                  }
                  placeholder="https://..."
                  className={`mt-1 ${inputClass}`}
                />
              </div>

              <label className="mt-2 flex cursor-pointer items-center gap-2 rounded-xl bg-sky-50 px-3 py-2 text-xs font-bold text-sky-700">
                <input
                  type="checkbox"
                  checked={question.isAudioOnly}
                  onChange={(event) =>
                    updateQuestion(question.key, {
                      isAudioOnly: event.target.checked,
                    })
                  }
                  className="h-4 w-4 accent-sky-500"
                />
                🎧 Câu hỏi chỉ nghe (Blind Audio): ẩn chữ/ảnh, chỉ phát âm thanh
              </label>

              {gradeLevel === 'PRIMARY' && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-bold text-slate-400">
                    Chèn emoji:
                  </span>
                  {EMOJIS.map((emoji) => (
                    <button
                      key={`${question.key}-${emoji}`}
                      type="button"
                      onClick={() => insertEmoji(question.key, emoji)}
                      className="rounded-lg bg-slate-100 px-2 py-1 text-base transition hover:bg-sky-100 active:scale-95"
                      aria-label={`Chèn ${emoji}`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              )}

              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                {question.options.map((option, optionIndex) => {
                  const active = question.correctIndex === optionIndex;

                  return (
                    <div
                      key={`${question.key}-option-${optionIndex}`}
                      className={`rounded-xl border-2 p-2 transition ${
                        active
                          ? 'border-emerald-400 bg-emerald-50'
                          : 'border-slate-200 bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <input
                          type="radio"
                          name={`correct-${question.key}`}
                          checked={active}
                          onChange={() =>
                            updateQuestion(question.key, {
                              correctIndex: optionIndex as 0 | 1 | 2,
                            })
                          }
                          className="h-4 w-4 accent-emerald-500"
                          aria-label={`Đáp án ${OPTION_LABELS[optionIndex]} là đáp án đúng`}
                        />
                        <span className="text-xs font-black text-slate-500">
                          {OPTION_LABELS[optionIndex]}
                        </span>
                        {active && (
                          <span className="text-[10px] font-bold text-emerald-600">
                            Đúng
                          </span>
                        )}
                      </div>
                      <input
                        value={option}
                        onChange={(event) =>
                          updateOption(
                            question.key,
                            optionIndex,
                            event.target.value,
                          )
                        }
                        maxLength={120}
                        placeholder={`Đáp án ${OPTION_LABELS[optionIndex]}`}
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm font-semibold text-slate-800 outline-none focus:border-sky-400"
                      />
                    </div>
                  );
                })}
              </div>
            </article>
          ))}
        </section>

        <div className="sticky bottom-3 mt-4 flex flex-wrap items-center gap-2 rounded-2xl bg-white/95 p-3 shadow-2xl backdrop-blur">
          <button
            type="button"
            onClick={addQuestion}
            className="rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-extrabold text-slate-600 transition hover:bg-slate-200"
          >
            ➕ Thêm câu hỏi
          </button>
          <span className="text-xs font-bold text-slate-400">
            {answeredCount}/{questions.length} câu đã đầy đủ · cần tối thiểu{' '}
            {MIN_QUESTIONS}
          </span>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="ml-auto rounded-xl bg-gradient-to-b from-orange-400 to-orange-500 px-5 py-2.5 text-sm font-black text-white shadow-[0_4px_0_#c2410c] transition active:translate-y-0.5 active:shadow-[0_1px_0_#c2410c] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Đang lưu...' : '💾 Lưu bộ đề'}
          </button>
        </div>

        {error && (
          <p className="mt-3 rounded-2xl bg-rose-50 px-4 py-3 text-sm font-bold text-rose-600">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
