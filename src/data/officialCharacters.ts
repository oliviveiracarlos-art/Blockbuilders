/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AvatarConfig, OfficialCharacterId } from '../types/game';

export interface OfficialCharacter {
  id: OfficialCharacterId;
  name: string;
  shortName: string;
  roleTitle: string;
  description: string;
  accentColor: string;
  eyeColor: string;
  hairColor: string;
  outfitSummary: string;
  frontImage: string;
  backImage: string;
  avatarImage: string;
  presetConfig: Partial<AvatarConfig>;
}

const STORAGE_KEY = 'blockbuilders_official_character_v2';

export const OFFICIAL_CHARACTERS: OfficialCharacter[] = [
  {
    id: 'char1',
    name: 'Zoe (Engenheira Tech)',
    shortName: 'Zoe',
    roleTitle: 'Engenheira de Drones',
    description:
      'Coque cacheado escuro, óculos amarelos de proteção na testa, jaqueta azul e amarela xadrez, cinto com chaves inglesas, tablet holográfico ciano e mini drone flutuante.',
    accentColor: '#f59e0b',
    eyeColor: '#4a2511',
    hairColor: '#2c1b12',
    outfitSummary: 'Jaqueta Tech, Óculos & Drone',
    frontImage: '/assets/characters/char1.png',
    backImage: '/assets/aistudio/1796912801588_1__1__85f5a576.jpg',
    avatarImage: '/assets/characters/char1_avatar.png',
    presetConfig: {
      officialCharacterId: 'char1',
      headColor: '#ffcb9a',
      torsoColor: '#1d4ed8',
      leftArmColor: '#1d4ed8',
      rightArmColor: '#1d4ed8',
      leftLegColor: '#1f2937',
      rightLegColor: '#1f2937',
      hat: 'none',
      face: 'smile',
      accessory: 'none',
      equippedSkinId: null,
    },
  },
  {
    id: 'char2',
    name: 'Beto (Mestre de Obras)',
    shortName: 'Beto',
    roleTitle: 'Mestre Construtor BB',
    description:
      'Capacete amarelo com selo BB, abafadores de ouvido, barba castanha cheia, colete laranja refletivo sobre camisa azul, manopla mecânica amarela e viga de madeira no ombro.',
    accentColor: '#f97316',
    eyeColor: '#4a2511',
    hairColor: '#5a351d',
    outfitSummary: 'Capacete BB, Colete & Manopla',
    frontImage: '/assets/characters/char2.png',
    backImage: '/assets/aistudio/1796912809033_c71af256.jpg',
    avatarImage: '/assets/characters/char2_avatar.png',
    presetConfig: {
      officialCharacterId: 'char2',
      headColor: '#ffcb9a',
      torsoColor: '#f97316',
      leftArmColor: '#2563eb',
      rightArmColor: '#2563eb',
      leftLegColor: '#1e3a5f',
      rightLegColor: '#1e3a5f',
      hat: 'none',
      face: 'smile',
      accessory: 'none',
      equippedSkinId: null,
    },
  },
  {
    id: 'char3',
    name: 'Lara (Arquiteta)',
    shortName: 'Lara',
    roleTitle: 'Arquiteta de Mundos',
    description:
      'Rabo de cavalo castanho em blocos, camisa rosa com detalhes pretos, cinto marrom com trena amarela e lápis, calça roxa cargo e prancheta com planta baixa.',
    accentColor: '#ec4899',
    eyeColor: '#4a2511',
    hairColor: '#63371a',
    outfitSummary: 'Camisa Rosa, Trena & Prancheta',
    frontImage: '/assets/characters/char3.png',
    backImage: '/assets/aistudio/Lara_v2__personagem_3_do_BLOCKBUILDERS_9f8fdde8.jpg',
    avatarImage: '/assets/characters/char3_avatar.png',
    presetConfig: {
      officialCharacterId: 'char3',
      headColor: '#ffcb9a',
      torsoColor: '#ec4899',
      leftArmColor: '#ec4899',
      rightArmColor: '#ec4899',
      leftLegColor: '#6b21a8',
      rightLegColor: '#6b21a8',
      hat: 'none',
      face: 'smile',
      accessory: 'none',
      equippedSkinId: null,
    },
  },
  {
    id: 'char4',
    name: 'Mia (Exploradora)',
    shortName: 'Mia',
    roleTitle: 'Exploradora de Aventuras',
    description:
      'Cabelo ruivo-acastanhado ondulado, bandana verde amarrada, sardas, camisa verde-claro de exploradora, bolsa transversal de couro, shorts jeans com folhas e pá prateada.',
    accentColor: '#22c55e',
    eyeColor: '#4a2511',
    hairColor: '#9a431b',
    outfitSummary: 'Bandana Verde, Bolsa & Pá',
    frontImage: '/assets/characters/char4.png',
    backImage: '/assets/aistudio/1796912818099_1__532dad9b.jpg',
    avatarImage: '/assets/characters/char4_avatar.png',
    presetConfig: {
      officialCharacterId: 'char4',
      headColor: '#ffcb9a',
      torsoColor: '#76b947',
      leftArmColor: '#76b947',
      rightArmColor: '#76b947',
      leftLegColor: '#3b6ca8',
      rightLegColor: '#3b6ca8',
      hat: 'none',
      face: 'smile',
      accessory: 'none',
      equippedSkinId: null,
    },
  },
  {
    id: 'char5',
    name: 'Theo (Construtor Clássico)',
    shortName: 'Theo',
    roleTitle: 'Construtor de Blocos',
    description:
      'Cabelo loiro dourado espetado, camiseta verde quadriculada em blocos, munhequeiras escuras, calça marrom cargo com bolsos e bloco verde de 2 pinos nas mãos.',
    accentColor: '#4ade80',
    eyeColor: '#4a2511',
    hairColor: '#eab308',
    outfitSummary: 'Camisa Verde Blocos & Bloco',
    frontImage: '/assets/characters/char5.png',
    backImage: '/assets/aistudio/Theo_v2__personagem_5_do_BLOCKBUILDERS_b1d729ae.jpg',
    avatarImage: '/assets/characters/char5_avatar.png',
    presetConfig: {
      officialCharacterId: 'char5',
      headColor: '#ffcb9a',
      torsoColor: '#46b928',
      leftArmColor: '#46b928',
      rightArmColor: '#46b928',
      leftLegColor: '#5c3c22',
      rightLegColor: '#5c3c22',
      hat: 'none',
      face: 'smile',
      accessory: 'none',
      equippedSkinId: null,
    },
  },
  {
    id: 'char6',
    name: 'Lucas (Guardião do Cubo)',
    shortName: 'Lucas',
    roleTitle: 'Mestre de Energia',
    description:
      'Boné laranja virado para trás sobre cabelo castanho espetado, colete azul-petróleo e laranja sobre camisa branca, calça cáqui com joelheiras, chave inglesa e cubo de energia dourado.',
    accentColor: '#fb923c',
    eyeColor: '#4a2511',
    hairColor: '#6b3e1f',
    outfitSummary: 'Boné Laranja, Colete & Cubo Solar',
    frontImage: '/assets/characters/char6.png',
    backImage: '/assets/aistudio/1796912792273_7a4c825d.jpg',
    avatarImage: '/assets/characters/char6_avatar.png',
    presetConfig: {
      officialCharacterId: 'char6',
      headColor: '#ffcb9a',
      torsoColor: '#0284c7',
      leftArmColor: '#0284c7',
      rightArmColor: '#0284c7',
      leftLegColor: '#b89668',
      rightLegColor: '#b89668',
      hat: 'none',
      face: 'smile',
      accessory: 'none',
      equippedSkinId: null,
    },
  },
  {
    id: 'char7',
    name: 'Kael (Operador Logística)',
    shortName: 'Kael',
    roleTitle: 'Operador Gamer',
    description:
      'Cabelo preto espetado com fone roxo supra-auricular, camiseta e munhequeiras roxas, cinto com ferramentas, calça azul-marinho escura e caixa de madeira no ombro.',
    accentColor: '#9333ea',
    eyeColor: '#4a2511',
    hairColor: '#1f1b24',
    outfitSummary: 'Fone Roxo, Ferramentas & Caixote',
    frontImage: '/assets/characters/char7.png',
    backImage: '/assets/aistudio/Mia_v2__personagem_4_do_BLOCKBUILDERS_0ee6edc8.jpg',
    avatarImage: '/assets/characters/char7_avatar.png',
    presetConfig: {
      officialCharacterId: 'char7',
      headColor: '#ffcb9a',
      torsoColor: '#7e3af2',
      leftArmColor: '#7e3af2',
      rightArmColor: '#7e3af2',
      leftLegColor: '#1e3a5f',
      rightLegColor: '#1e3a5f',
      hat: 'none',
      face: 'smile',
      accessory: 'none',
      equippedSkinId: null,
    },
  },
];

export function getOfficialCharacterById(id?: string | null): OfficialCharacter {
  return OFFICIAL_CHARACTERS.find((c) => c.id === id) || OFFICIAL_CHARACTERS[0];
}

export function getSavedOfficialCharacterId(): OfficialCharacterId {
  try {
    const saved = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('climbies_official_character_v1');
    if (
      saved === 'char1' ||
      saved === 'char2' ||
      saved === 'char3' ||
      saved === 'char4' ||
      saved === 'char5' ||
      saved === 'char6' ||
      saved === 'char7'
    ) {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return 'char1';
}

export function saveOfficialCharacterId(id: OfficialCharacterId): void {
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // ignore storage errors
  }
}

export function applyOfficialCharacterToConfig(
  current: AvatarConfig,
  charId: OfficialCharacterId
): AvatarConfig {
  const char = getOfficialCharacterById(charId);
  return {
    ...current,
    ...char.presetConfig,
    officialCharacterId: char.id,
    hat: 'none',
    accessory: 'none',
    equippedSkinId: null,
  };
}

/**
 * Deterministically maps any friend/user/bot identifier to one of the 7 official BLOCKBUILDERS characters.
 */
export function getOfficialCharacterForIdentifier(
  seed?: string,
  hintHat?: string
): OfficialCharacter {
  if (seed) {
    const lower = seed.toLowerCase();
    if (lower.includes('zoe') || lower.includes('tech') || lower.includes('drone')) {
      return OFFICIAL_CHARACTERS[0];
    }
    if (lower.includes('beto') || lower.includes('mestre') || lower.includes('obras')) {
      return OFFICIAL_CHARACTERS[1];
    }
    if (lower.includes('lara') || lower.includes('arquitet') || lower.includes('rosa')) {
      return OFFICIAL_CHARACTERS[2];
    }
    if (lower.includes('mia') || lower.includes('explor') || lower.includes('girl')) {
      return OFFICIAL_CHARACTERS[3];
    }
    if (lower.includes('theo') || lower.includes('loiro') || lower.includes('builder')) {
      return OFFICIAL_CHARACTERS[4];
    }
    if (lower.includes('lucas') || lower.includes('cubo') || lower.includes('solar')) {
      return OFFICIAL_CHARACTERS[5];
    }
    if (lower.includes('kael') || lower.includes('logist') || lower.includes('neko') || lower.includes('valkyrie')) {
      return OFFICIAL_CHARACTERS[6];
    }
  }

  if (hintHat === 'tophat' || hintHat === 'samurai') return OFFICIAL_CHARACTERS[1];
  if (hintHat === 'cap') return OFFICIAL_CHARACTERS[5];
  if (hintHat === 'valkyrie') return OFFICIAL_CHARACTERS[6];
  if (hintHat === 'antlers') return OFFICIAL_CHARACTERS[3];

  if (!seed) return OFFICIAL_CHARACTERS[0];

  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return OFFICIAL_CHARACTERS[hash % OFFICIAL_CHARACTERS.length];
}
