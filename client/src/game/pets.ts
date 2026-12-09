export interface PetOption {
  id: string;
  name: string;
  body: string;
  accent: string;
  emoji: string;
}

export const DEFAULT_PET: PetOption = {
  id: 'pet-fox',
  name: 'Cáo',
  body: '#f97316',
  accent: '#fed7aa',
  emoji: '🦊',
};

/** Mirrors the pets created by server/prisma/seed.ts. */
export const PETS: PetOption[] = [
  DEFAULT_PET,
  {
    id: 'pet-bunny',
    name: 'Thỏ',
    body: '#f8fafc',
    accent: '#fda4af',
    emoji: '🐰',
  },
  {
    id: 'pet-dino',
    name: 'Khủng long',
    body: '#22c55e',
    accent: '#bbf7d0',
    emoji: '🦖',
  },
];

export function getPet(id: string | undefined): PetOption {
  return PETS.find((pet) => pet.id === id) ?? DEFAULT_PET;
}
