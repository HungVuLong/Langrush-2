import 'dotenv/config';

import { GradeLevel, PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

interface SeedQuestion {
  promptText: string;
  audioText: string;
  imageUrl: string | null;
  options: string[];
  correctIndex: number;
}

interface SeedSet {
  id: string;
  title: string;
  gradeLevel: GradeLevel;
  language: string;
  questions: SeedQuestion[];
}

const primaryAnimals: SeedSet = {
  id: 'set-primary-animals',
  title: 'Primary - Animals',
  gradeLevel: GradeLevel.PRIMARY,
  language: 'en',
  questions: [
    {
      promptText: 'Which animal says "Meow"?',
      audioText: 'Which animal says meow?',
      imageUrl: null,
      options: ['Dog', 'Cat', 'Cow'],
      correctIndex: 1,
    },
    {
      promptText: 'Which animal is the King of the Jungle?',
      audioText: 'Which animal is the king of the jungle?',
      imageUrl: null,
      options: ['Lion', 'Fish', 'Bird'],
      correctIndex: 0,
    },
    {
      promptText: 'Which animal lives in water?',
      audioText: 'Which animal lives in water?',
      imageUrl: null,
      options: ['Cat', 'Dog', 'Fish'],
      correctIndex: 2,
    },
    {
      promptText: 'Which animal has a long trunk?',
      audioText: 'Which animal has a long trunk?',
      imageUrl: null,
      options: ['Elephant', 'Rabbit', 'Horse'],
      correctIndex: 0,
    },
    {
      promptText: 'Which animal hops and eats carrots?',
      audioText: 'Which animal hops and eats carrots?',
      imageUrl: null,
      options: ['Tiger', 'Rabbit', 'Snake'],
      correctIndex: 1,
    },
  ],
};

const secondaryGrammar: SeedSet = {
  id: 'set-secondary-grammar',
  title: 'Secondary - Grammar',
  gradeLevel: GradeLevel.SECONDARY,
  language: 'en',
  questions: [
    {
      promptText: 'She ___ to school every day.',
      audioText: 'She blank to school every day.',
      imageUrl: null,
      options: ['go', 'goes', 'going'],
      correctIndex: 1,
    },
    {
      promptText: 'They ___ playing football now.',
      audioText: 'They blank playing football now.',
      imageUrl: null,
      options: ['is', 'are', 'am'],
      correctIndex: 1,
    },
    {
      promptText: 'I have lived here ___ 2010.',
      audioText: 'I have lived here blank two thousand and ten.',
      imageUrl: null,
      options: ['for', 'since', 'at'],
      correctIndex: 1,
    },
    {
      promptText: 'This is ___ book I have ever read.',
      audioText: 'This is blank book I have ever read.',
      imageUrl: null,
      options: ['the best', 'better', 'good'],
      correctIndex: 0,
    },
    {
      promptText: 'If it rains, we ___ at home.',
      audioText: 'If it rains, we blank at home.',
      imageUrl: null,
      options: ['stay', 'stayed', 'will stay'],
      correctIndex: 2,
    },
  ],
};

const pets = [
  {
    id: 'pet-fox',
    name: 'Fox',
    modelConfig: { shape: 'box', color: '#f97316', accent: '#fb923c', ears: 'cone' },
    unlockCost: 300,
  },
  {
    id: 'pet-bunny',
    name: 'Bunny',
    modelConfig: { shape: 'sphere', color: '#f8fafc', accent: '#fda4af', ears: 'cylinder' },
    unlockCost: 300,
  },
  {
    id: 'pet-dino',
    name: 'Dino',
    modelConfig: { shape: 'cylinder', color: '#22c55e', accent: '#86efac', ears: 'none' },
    unlockCost: 300,
  },
];

async function upsertSet(set: SeedSet): Promise<void> {
  const base = {
    title: set.title,
    gradeLevel: set.gradeLevel,
    language: set.language,
  };

  await prisma.questionSet.upsert({
    where: { id: set.id },
    update: {
      ...base,
      questions: {
        deleteMany: {},
        create: set.questions,
      },
    },
    create: {
      id: set.id,
      ...base,
      questions: {
        create: set.questions,
      },
    },
  });

  console.log(`Seeded question set: ${set.title} (${set.questions.length} questions)`);
}

async function upsertPet(pet: (typeof pets)[number]): Promise<void> {
  const { id, ...data } = pet;

  await prisma.pet.upsert({
    where: { id },
    update: data,
    create: pet,
  });

  console.log(`Seeded pet: ${pet.name}`);
}

async function main(): Promise<void> {
  await upsertSet(primaryAnimals);
  await upsertSet(secondaryGrammar);

  for (const pet of pets) {
    await upsertPet(pet);
  }
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
