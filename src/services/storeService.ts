/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  SkinDefinition,
  SurpriseBoxDefinition,
  SurpriseBoxType,
  SeasonalCollectionDefinition,
  CreatorSubmission,
  SkinRarity,
  StoreTransactionRecord,
} from '../types/store';
import { db, auth } from '../firebase/config';
import { doc, getDoc, setDoc, updateDoc, arrayUnion } from 'firebase/firestore';

const LOCAL_OWNED_SKINS_KEY = 'bb_builder_store_owned_skins_v1';
const LOCAL_EQUIPPED_SKIN_KEY = 'bb_builder_store_equipped_skin_v1';
const LOCAL_TRANSACTIONS_KEY = 'bb_builder_store_transactions_v1';
const LOCAL_CREATOR_SUBMISSIONS_KEY = 'bb_builder_store_creator_submissions_v1';

// =============================================================================
// 1. THE 24 INITIAL OFFICIAL BLOCK BUILDERS SKINS (73.800 MOEDAS TOTAL)
// =============================================================================
export const INITIAL_SKINS_CATALOG: SkinDefinition[] = [
  // --- COMMON (500 MOEDAS) ---
  {
    id: 'pintinho',
    name: 'Pintinho',
    tagline: 'O pintinho amarelinho mais fofo do pedaço',
    description: 'Macacão amarelo de pintinho com bico laranja no capuz, asinhas suaves nos braços e pezinhos laranja.',
    rarity: 'common',
    price: 500,
    category: 'animals',
    costumeType: 'pintinho',
    isPopular: true,
    previewColors: { torso: '#fde047', head: '#fde047', limbs: '#fde047', accent: '#f97316' },
  },
  {
    id: 'coelhinho',
    name: 'Coelhinho',
    tagline: 'Saltos ágeis e orelhas caídas',
    description: 'Fantasia pastel de coelho com longas orelhas caídas com interior rosa, capuz fofo e rabinho de algodão.',
    rarity: 'common',
    price: 500,
    category: 'animals',
    costumeType: 'coelhinho',
    previewColors: { torso: '#fbcfe8', head: '#fbcfe8', limbs: '#fbcfe8', accent: '#f472b6' },
  },
  {
    id: 'gatinho',
    name: 'Gatinho',
    tagline: 'Curiosidade felina e muita fofura',
    description: 'Macacão aveludado de gatinho com orelhas pontudas, focinho delicado, patinhas e cauda curvada.',
    rarity: 'common',
    price: 500,
    category: 'animals',
    costumeType: 'gatinho',
    previewColors: { torso: '#fdba74', head: '#fdba74', limbs: '#fdba74', accent: '#ffffff' },
  },
  {
    id: 'ursinho',
    name: 'Ursinho',
    tagline: 'Abraços quentinhos e maciez',
    description: 'Fantasia de urso marrom com orelhas arredondadas, textura aveludada e barriga clara acolchoada.',
    rarity: 'common',
    price: 500,
    category: 'animals',
    costumeType: 'ursinho',
    previewColors: { torso: '#78350f', head: '#78350f', limbs: '#78350f', accent: '#fde68a' },
  },
  {
    id: 'sapo',
    name: 'Sapo',
    tagline: 'Especialista em super saltos nos pântanos',
    description: 'Macacão verde vivo de sapo com olhos saltados elevados no capuz e patas com membranas flexíveis.',
    rarity: 'common',
    price: 500,
    category: 'animals',
    costumeType: 'sapo',
    previewColors: { torso: '#22c55e', head: '#22c55e', limbs: '#22c55e', accent: '#bbf7d0' },
  },
  {
    id: 'panda',
    name: 'Panda',
    tagline: 'O mestre do descanso e do bambu',
    description: 'Fantasia clássica preto e branco de panda com capuz arredondado, orelhas pretas e barriga macia.',
    rarity: 'common',
    price: 500,
    category: 'animals',
    costumeType: 'panda',
    previewColors: { torso: '#18181b', head: '#18181b', limbs: '#18181b', accent: '#f8fafc' },
  },

  // --- RARE (1.200 MOEDAS) ---
  {
    id: 'dinossauro',
    name: 'Dinossauro',
    tagline: 'Um rugido pré-histórico nos servidores',
    description: 'Macacão verde de dinossauro com espinhos dorsais pontiagudos, cauda longa articulada e capuz com dentes afiados.',
    rarity: 'rare',
    price: 1200,
    category: 'animals',
    costumeType: 'dinossauro',
    isPopular: true,
    previewColors: { torso: '#15803d', head: '#15803d', limbs: '#15803d', accent: '#facc15' },
  },
  {
    id: 'raposa',
    name: 'Raposa',
    tagline: 'Astúcia rápida e cauda esvoaçante',
    description: 'Macacão laranja de raposa veloz com barriguinha branca, grandes orelhas pontudas e cauda volumosa.',
    rarity: 'rare',
    price: 1200,
    category: 'animals',
    costumeType: 'raposa',
    previewColors: { torso: '#ea580c', head: '#ea580c', limbs: '#ea580c', accent: '#ffffff' },
  },
  {
    id: 'abelhinha',
    name: 'Abelhinha',
    tagline: 'Zumbindo pelas alturas com doçura',
    description: 'Fantasia listrada amarela e preta com pequenas asas translúcidas reluzentes e antenas em mola.',
    rarity: 'rare',
    price: 1200,
    category: 'animals',
    costumeType: 'abelhinha',
    previewColors: { torso: '#eab308', head: '#eab308', limbs: '#18181b', accent: '#06b6d4' },
  },
  {
    id: 'tubarao',
    name: 'Tubarão',
    tagline: 'O predador dos mares e dos minigames',
    description: 'Macacão azul marinho de tubarão com imponente barbatana dorsal, focinho dentado e nadadeiras laterais.',
    rarity: 'rare',
    price: 1200,
    category: 'animals',
    costumeType: 'tubarao',
    isPopular: true,
    previewColors: { torso: '#0284c7', head: '#0284c7', limbs: '#0284c7', accent: '#f1f5f9' },
  },
  {
    id: 'pinguim',
    name: 'Pinguim',
    tagline: 'Elegância no gelo com estilo smoking',
    description: 'Macacão preto e branco de pinguim imperador com bico e pés alaranjados e asas nadadeiras.',
    rarity: 'rare',
    price: 1200,
    category: 'animals',
    costumeType: 'pinguim',
    previewColors: { torso: '#0f172a', head: '#0f172a', limbs: '#0f172a', accent: '#f97316' },
  },
  {
    id: 'unicornio',
    name: 'Unicórnio',
    tagline: 'Magia pastel e arco-íris radiante',
    description: 'Fantasia mágica pastel arco-íris com chifre espiral dourado, crina colorida e cauda brilhante.',
    rarity: 'rare',
    price: 1200,
    category: 'fantasy',
    costumeType: 'unicornio',
    previewColors: { torso: '#fdf4ff', head: '#fdf4ff', limbs: '#fdf4ff', accent: '#f59e0b' },
  },

  // --- EPIC (2.500 MOEDAS) ---
  {
    id: 'dragao_mistico',
    name: 'Dragão Místico',
    tagline: 'Poder arcano das montanhas ancestrais',
    description: 'Fantasia de dragão roxo cósmico com chifres dourados, asas de morcego mágicas e cauda escamosa.',
    rarity: 'epic',
    price: 2500,
    category: 'fantasy',
    costumeType: 'dragao_mistico',
    isPopular: true,
    previewColors: { torso: '#7e22ce', head: '#7e22ce', limbs: '#7e22ce', accent: '#fbbf24' },
  },
  {
    id: 'astronauta_cosmico',
    name: 'Astronauta Cósmico',
    tagline: 'Explorador das galáxias distantes',
    description: 'Traje espacial futurista com viseira reflexiva de ouro espelhado, mochila de suporte vital com oxigênio duplo.',
    rarity: 'epic',
    price: 2500,
    category: 'scifi',
    costumeType: 'astronauta_cosmico',
    previewColors: { torso: '#f8fafc', head: '#f8fafc', limbs: '#f8fafc', accent: '#eab308' },
  },
  {
    id: 'robo_divertido',
    name: 'Robô Divertido',
    tagline: 'Engrenagens sincronizadas e inteligência artificial',
    description: 'Fantasia mecânica de robô com detalhes de chapa de aço, antena com bulbo de neon e medidores no peito.',
    rarity: 'epic',
    price: 2500,
    category: 'scifi',
    costumeType: 'robo_divertido',
    previewColors: { torso: '#475569', head: '#475569', limbs: '#475569', accent: '#06b6d4' },
  },
  {
    id: 'abominavel_neve',
    name: 'Abominável da Neve',
    tagline: 'A lenda fofa do pico congelado',
    description: 'Traje de Yeti albino felpudo com chifres recurvados de gelo azul, ombreiras densas e máscara gélida.',
    rarity: 'epic',
    price: 2500,
    category: 'monsters' as any,
    costumeType: 'abominavel_neve',
    previewColors: { torso: '#ffffff', head: '#ffffff', limbs: '#ffffff', accent: '#38bdf8' },
  },
  {
    id: 'polvo_maluco',
    name: 'Polvo Maluco',
    tagline: 'Oito tentáculos para bagunçar a arena',
    description: 'Fantasia de polvo violeta com capuz cefalópode bulboso, olhos cartunescos e tentáculos ondulantes com ventosas.',
    rarity: 'epic',
    price: 2500,
    category: 'animals',
    costumeType: 'polvo_maluco',
    previewColors: { torso: '#a855f7', head: '#a855f7', limbs: '#a855f7', accent: '#f472b6' },
  },
  {
    id: 'pirata_fantasma',
    name: 'Pirata Fantasma',
    tagline: 'Navegando nos mares do além-vida',
    description: 'Fantasia divertida de pirata espectral com brilho ectoplásmico verde-água, chapéu tricorne com caveira e gancho.',
    rarity: 'epic',
    price: 2500,
    category: 'fantasy',
    costumeType: 'pirata_fantasma',
    previewColors: { torso: '#2dd4bf', head: '#2dd4bf', limbs: '#2dd4bf', accent: '#0f172a' },
  },

  // --- LEGENDARY (5.000 MOEDAS) ---
  {
    id: 'rei_leao',
    name: 'Rei Leão',
    tagline: 'A nobreza suprema da savana',
    description: 'Fantasia dourada com juba majestosa em anel denso, capuz felino e coroa real banhada a ouro cravada de rubis.',
    rarity: 'legendary',
    price: 5000,
    category: 'royal',
    costumeType: 'rei_leao',
    isPopular: true,
    isFeatured: true,
    previewColors: { torso: '#d97706', head: '#d97706', limbs: '#d97706', accent: '#fbbf24' },
  },
  {
    id: 'dragao_fogo',
    name: 'Dragão de Fogo',
    tagline: 'Chamas vivas forjadas no vulcão',
    description: 'Fantasia vermelha e laranja de dragão flamejante com asas recortadas de magma, chifres de lava e cauda pontiaguda.',
    rarity: 'legendary',
    price: 5000,
    category: 'elemental',
    costumeType: 'dragao_fogo',
    isFeatured: true,
    previewColors: { torso: '#dc2626', head: '#dc2626', limbs: '#dc2626', accent: '#fbbf24' },
  },
  {
    id: 'guardiao_galactico',
    name: 'Guardião Galáctico',
    tagline: 'O defensor das constelações estelares',
    description: 'Traje cósmico de elite com auréola orbital de energia, ombreiras holográficas e viseira luminosa pulsante.',
    rarity: 'legendary',
    price: 5000,
    category: 'scifi',
    costumeType: 'guardiao_galactico',
    isNew: true,
    previewColors: { torso: '#030712', head: '#030712', limbs: '#030712', accent: '#06b6d4' },
  },
  {
    id: 'rei_gelado',
    name: 'Rei Gelado',
    tagline: 'Soberano das neves eternas',
    description: 'Fantasia azul e branca de rei do gelo com coroa imponente de cristais pontiagudos translúcidos e manto gélido.',
    rarity: 'legendary',
    price: 5000,
    category: 'royal',
    costumeType: 'rei_gelado',
    previewColors: { torso: '#f8fafc', head: '#f8fafc', limbs: '#f8fafc', accent: '#38bdf8' },
  },

  // --- MYTHIC (9.000 MOEDAS) ---
  {
    id: 'fenix_suprema',
    name: 'Fênix Suprema',
    tagline: 'O renascimento triunfal em fogo dourado',
    description: 'Fantasia espetacular de pássaro imortal com asas flamejantes multi-camadas, crista de labaredas e garras reais.',
    rarity: 'mythic',
    price: 9000,
    category: 'elemental',
    costumeType: 'fenix_suprema',
    isNew: true,
    isPopular: true,
    isFeatured: true,
    specialEffects: ['Asas de fogo luminescentes', 'Partículas de brasas vivas'],
    previewColors: { torso: '#f59e0b', head: '#f59e0b', limbs: '#f59e0b', accent: '#dc2626' },
  },
  {
    id: 'guardiao_sombras',
    name: 'Guardião das Sombras',
    tagline: 'O mistério cósmico do vazio infinito',
    description: 'Traje de fantasia sombria com armadura de obsidiana, capuz das trevas com olhos violeta radiantes e orbes do vazio.',
    rarity: 'mythic',
    price: 9000,
    category: 'fantasy',
    costumeType: 'guardiao_sombras',
    isNew: true,
    isFeatured: true,
    specialEffects: ['Olhos cósmicos brilhantes', 'Orbes de antimatéria gravitacionais'],
    previewColors: { torso: '#020617', head: '#020617', limbs: '#020617', accent: '#c084fc' },
  },
];

// =============================================================================
// 2. SURPRISE BOXES DEFINITIONS (3 TIPOS)
// =============================================================================
export const SURPRISE_BOXES: SurpriseBoxDefinition[] = [
  {
    id: 'basic',
    name: 'Caixa Básica',
    tagline: 'Ótima para iniciantes com chance de itens raros',
    description: 'Contém 1 skin aleatória focada na categoria Comum, com boas chances de itens Raros.',
    price: 800,
    accentColor: '#10b981',
    glowColor: 'rgba(16, 185, 129, 0.4)',
    icon: '📦',
    probabilities: {
      common: 70,
      rare: 25,
      epic: 5,
      legendary: 0,
      mythic: 0,
    },
    duplicateCompensation: 400, // 50% refund
  },
  {
    id: 'premium',
    name: 'Caixa Premium',
    tagline: 'Zero comuns! Itens raros, épicos e lendários',
    description: 'Sem skins comuns garantidas! Excelente probabilidade de Épicos e chance de Lendários.',
    price: 2000,
    accentColor: '#06b6d4',
    glowColor: 'rgba(6, 182, 212, 0.4)',
    icon: '💎',
    probabilities: {
      common: 0,
      rare: 65,
      epic: 30,
      legendary: 5,
      mythic: 0,
    },
    duplicateCompensation: 1000, // 50% refund
  },
  {
    id: 'legendary',
    name: 'Caixa Lendária',
    tagline: 'Exclusividade total com chance de Skins Míticas!',
    description: 'A caixa definitiva! 100% de chance de itens Épicos, Lendários ou as cobiçadas Skins Míticas.',
    price: 5000,
    accentColor: '#f59e0b',
    glowColor: 'rgba(245, 158, 11, 0.5)',
    icon: '👑',
    probabilities: {
      common: 0,
      rare: 0,
      epic: 70,
      legendary: 27,
      mythic: 3,
    },
    duplicateCompensation: 2500, // 50% refund
  },
];

// =============================================================================
// 3. SEASONAL COLLECTIONS (HALLOWEEN, NATAL, VERÃO, INVERNO)
// =============================================================================
export const SEASONAL_COLLECTIONS: SeasonalCollectionDefinition[] = [
  {
    id: 'halloween',
    title: 'Coleção Noturna de Halloween',
    theme: 'Doces, Travessuras e Criaturas da Noite',
    description: 'Vista-se para o evento mais assustadoramente divertido de BLOCK BUILDERS.',
    bannerGradient: 'from-orange-950 via-purple-950 to-slate-950',
    accentColor: '#ea580c',
    icon: '🎃',
    skins: [
      {
        id: 'hallow_vampiro',
        name: 'Vampirinho',
        tagline: 'Capa preta e dentes de leite pontudos',
        description: 'Traje charmoso de vampiro com capa forrada em vermelho rubi e laço gótico.',
        rarity: 'rare',
        price: 1500,
        category: 'seasonal',
        costumeType: 'gatinho',
        isSeasonal: true,
        seasonId: 'halloween',
        previewColors: { torso: '#18181b', head: '#fed7aa', limbs: '#18181b', accent: '#ef4444' },
      },
      {
        id: 'hallow_abobora',
        name: 'Monstro Abóbora',
        tagline: 'Cabeça de Jack-o-lantern brilhante',
        description: 'Capuz de abóbora esculpida com olhos incandescentes e folhas verdes nos ombros.',
        rarity: 'epic',
        price: 2800,
        category: 'seasonal',
        costumeType: 'dinossauro',
        isSeasonal: true,
        seasonId: 'halloween',
        previewColors: { torso: '#c2410c', head: '#ea580c', limbs: '#15803d', accent: '#fde047' },
      },
      {
        id: 'hallow_bruxa',
        name: 'Bruxinha Mística',
        tagline: 'Feitiços e caldeirões mágicos',
        description: 'Chapéu pontiagudo com fivela dourada, manto roxo estrelado e poções cintilantes.',
        rarity: 'legendary',
        price: 5200,
        category: 'seasonal',
        costumeType: 'dragao_mistico',
        isSeasonal: true,
        seasonId: 'halloween',
        previewColors: { torso: '#581c87', head: '#fed7aa', limbs: '#3b0764', accent: '#a855f7' },
      },
    ],
  },
  {
    id: 'christmas',
    title: 'Coleção Natalina de Neve',
    theme: 'Presentes, Guirlandas e Espírito Festivo',
    description: 'Celebre o final de ano com trajes festivos e aconchegantes em BLOCK BUILDERS.',
    bannerGradient: 'from-rose-950 via-emerald-950 to-slate-950',
    accentColor: '#ef4444',
    icon: '🎄',
    skins: [
      {
        id: 'natal_noel',
        name: 'Papai Noel Blox',
        tagline: 'O bom velhinho trazendo presentes',
        description: 'Traje clássico vermelho com pompom fofo, cinto preto com fivela dourada e botas.',
        rarity: 'epic',
        price: 2800,
        category: 'seasonal',
        costumeType: 'ursinho',
        isSeasonal: true,
        seasonId: 'christmas',
        previewColors: { torso: '#dc2626', head: '#fed7aa', limbs: '#dc2626', accent: '#ffffff' },
      },
      {
        id: 'natal_rena',
        name: 'Rena do Polo',
        tagline: 'Chifres elegantes e focinho vermelho',
        description: 'Macacão aveludado com chifres galhados de rena e pequeno focinho luminoso.',
        rarity: 'rare',
        price: 1500,
        category: 'seasonal',
        costumeType: 'ursinho',
        isSeasonal: true,
        seasonId: 'christmas',
        previewColors: { torso: '#78350f', head: '#78350f', limbs: '#78350f', accent: '#ef4444' },
      },
    ],
  },
  {
    id: 'summer',
    title: 'Coleção Tropical de Verão',
    theme: 'Sol, Praia, Surf e Água Fresca',
    description: 'Skins com roupas de praia tropicais e animais marinhos festivos.',
    bannerGradient: 'from-amber-950 via-sky-950 to-slate-950',
    accentColor: '#0ea5e9',
    icon: '☀️',
    skins: [
      {
        id: 'verao_surf',
        name: 'Pinguim Surfista',
        tagline: 'Pegando as melhores ondas do arquipélago',
        description: 'Pinguim descolado usando óculos de sol espelhados e bermuda floral havaiana.',
        rarity: 'rare',
        price: 1500,
        category: 'seasonal',
        costumeType: 'pinguim',
        isSeasonal: true,
        seasonId: 'summer',
        previewColors: { torso: '#0ea5e9', head: '#0f172a', limbs: '#0f172a', accent: '#facc15' },
      },
      {
        id: 'verao_flamingo',
        name: 'Flamingo Tropical',
        tagline: 'Elegância rosa sobre uma perna só',
        description: 'Traje vibrante em tons rosa choque com bico curvo e plumas tropicais.',
        rarity: 'epic',
        price: 2800,
        category: 'seasonal',
        costumeType: 'pintinho',
        isSeasonal: true,
        seasonId: 'summer',
        previewColors: { torso: '#ec4899', head: '#ec4899', limbs: '#db2777', accent: '#f43f5e' },
      },
    ],
  },
  {
    id: 'winter',
    title: 'Coleção Glacial de Inverno',
    theme: 'Gelo, Cristais e Tempestades de Neve',
    description: 'Armaduras geladas e feras míticas das tundras congeladas.',
    bannerGradient: 'from-blue-950 via-cyan-950 to-slate-950',
    accentColor: '#38bdf8',
    icon: '❄️',
    skins: [
      {
        id: 'inverno_urso',
        name: 'Urso Polar do Ártico',
        tagline: 'Manto branco resistente ao frio extremo',
        description: 'Pelagem branca impecável com cachecol azul gélido e garras de escalada no gelo.',
        rarity: 'rare',
        price: 1500,
        category: 'seasonal',
        costumeType: 'ursinho',
        isSeasonal: true,
        seasonId: 'winter',
        previewColors: { torso: '#f8fafc', head: '#f8fafc', limbs: '#f8fafc', accent: '#0284c7' },
      },
      {
        id: 'inverno_dragao',
        name: 'Dragão Glacial',
        tagline: 'Sopro congelante das montanhas de gelo',
        description: 'Dragão de cristal azul com asas de gelo translúcidas e chifres de iceberg.',
        rarity: 'legendary',
        price: 5200,
        category: 'seasonal',
        costumeType: 'rei_gelado',
        isSeasonal: true,
        seasonId: 'winter',
        previewColors: { torso: '#0284c7', head: '#38bdf8', limbs: '#0284c7', accent: '#e0f2fe' },
      },
    ],
  },
];

// =============================================================================
// 4. APPROVED COMMUNITY CREATOR SKINS
// =============================================================================
export const CREATOR_APPROVED_SKINS: SkinDefinition[] = [
  {
    id: 'creator_cyber_ninja',
    name: 'Ninja Cibernético',
    tagline: 'Criado pela comunidade verificado',
    description: 'Traje de assassino futurista com lâminas de plasma nas costas e máscara com filtro de neon.',
    rarity: 'epic',
    price: 2800,
    category: 'creator',
    costumeType: 'robo_divertido',
    isCreator: true,
    creatorName: 'Lucas_BlockPro',
    creatorVerified: true,
    creatorId: 'c_lucas_01',
    previewColors: { torso: '#09090b', head: '#09090b', limbs: '#18181b', accent: '#10b981' },
  },
  {
    id: 'creator_mago_astral',
    name: 'Mago Astral',
    tagline: 'Criado pela comunidade verificado',
    description: 'Túnica de astrólogo místico com constelações bordadas em fio de prata e cajado de meteorito.',
    rarity: 'legendary',
    price: 5500,
    category: 'creator',
    costumeType: 'guardiao_galactico',
    isCreator: true,
    creatorName: 'Mariana_VoxelArt',
    creatorVerified: true,
    creatorId: 'c_mariana_02',
    previewColors: { torso: '#312e81', head: '#4338ca', limbs: '#1e1b4b', accent: '#f59e0b' },
  },
];

// =============================================================================
// 5. INVENTORY & TRANSACTION MANAGEMENT (LOCAL + FIRESTORE SYNC)
// =============================================================================

export function getOwnedSkinIds(): string[] {
  try {
    const raw = localStorage.getItem(LOCAL_OWNED_SKINS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (err) {
    console.warn('Error reading owned skins:', err);
  }
  // Default starter: Classic Pintinho is unlocked by default so every player can test
  const defaults = ['pintinho'];
  localStorage.setItem(LOCAL_OWNED_SKINS_KEY, JSON.stringify(defaults));
  return defaults;
}

export function saveOwnedSkinIds(ids: string[]) {
  try {
    const unique = Array.from(new Set(ids));
    localStorage.setItem(LOCAL_OWNED_SKINS_KEY, JSON.stringify(unique));
  } catch (err) {
    console.warn('Error saving owned skins:', err);
  }
}

export function getEquippedSkinId(): string | null {
  try {
    const val = localStorage.getItem(LOCAL_EQUIPPED_SKIN_KEY);
    return val && val !== 'none' ? val : null;
  } catch {
    return null;
  }
}

export function setEquippedSkinId(skinId: string | null) {
  try {
    if (skinId) {
      localStorage.setItem(LOCAL_EQUIPPED_SKIN_KEY, skinId);
    } else {
      localStorage.removeItem(LOCAL_EQUIPPED_SKIN_KEY);
    }
  } catch (err) {
    console.warn('Error setting equipped skin:', err);
  }
}

export function isSkinOwned(skinId: string): boolean {
  return getOwnedSkinIds().includes(skinId);
}

/**
 * Finds skin definition from catalog or seasonal/creator collections
 */
export function findSkinById(skinId: string): SkinDefinition | undefined {
  const allSkins = [
    ...INITIAL_SKINS_CATALOG,
    ...SEASONAL_COLLECTIONS.flatMap((s) => s.skins),
    ...CREATOR_APPROVED_SKINS,
  ];
  return allSkins.find((s) => s.id === skinId);
}

/**
 * Validates and executes a skin purchase
 */
export function purchaseSkin(
  skinId: string,
  currentCoins: number,
  userId?: string
): { success: boolean; error?: string; newCoins: number; skin?: SkinDefinition } {
  const skin = findSkinById(skinId);
  if (!skin) {
    return { success: false, error: 'Skin não encontrada no catálogo.', newCoins: currentCoins };
  }

  const owned = getOwnedSkinIds();
  if (owned.includes(skinId)) {
    return { success: false, error: 'Você já possui este traje em sua coleção!', newCoins: currentCoins };
  }

  if (currentCoins < skin.price) {
    const missing = skin.price - currentCoins;
    return {
      success: false,
      error: `Saldo insuficiente. Você precisa de mais ${missing} BloxCoins.`,
      newCoins: currentCoins,
    };
  }

  // Deduct coins & Add to inventory
  const newCoins = currentCoins - skin.price;
  const updatedOwned = [...owned, skinId];
  saveOwnedSkinIds(updatedOwned);

  // Record transaction
  recordTransaction({
    id: `tx_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    userId: userId || auth.currentUser?.uid || 'guest',
    type: 'purchase_skin',
    itemId: skin.id,
    itemName: skin.name,
    coinsSpent: skin.price,
    timestamp: Date.now(),
  });

  // Background sync with Firestore
  syncInventoryWithFirestore(userId, updatedOwned, skinId);

  return { success: true, newCoins, skin };
}

/**
 * Opens a surprise box with transparent probabilities and duplicate protection
 */
export function openSurpriseBox(
  boxType: SurpriseBoxType,
  currentCoins: number,
  userId?: string
): {
  success: boolean;
  error?: string;
  newCoins: number;
  skin: SkinDefinition;
  isDuplicate: boolean;
  compensationCoins: number;
} {
  const box = SURPRISE_BOXES.find((b) => b.id === boxType);
  if (!box) {
    throw new Error('Tipo de caixa inválido');
  }

  if (currentCoins < box.price) {
    const missing = box.price - currentCoins;
    return {
      success: false,
      error: `Saldo insuficiente! Faltam ${missing} BloxCoins para abrir a ${box.name}.`,
      newCoins: currentCoins,
      skin: INITIAL_SKINS_CATALOG[0],
      isDuplicate: false,
      compensationCoins: 0,
    };
  }

  // 1. Roll rarity according to configured probabilities
  const roll = Math.random() * 100;
  let accumulated = 0;
  let selectedRarity: SkinRarity = 'common';

  const rarities: SkinRarity[] = ['mythic', 'legendary', 'epic', 'rare', 'common'];
  for (const r of rarities) {
    const prob = box.probabilities[r];
    if (prob > 0) {
      accumulated += prob;
      if (roll <= accumulated) {
        selectedRarity = r;
        break;
      }
    }
  }

  // 2. Pick a random skin from that rarity pool
  const candidateSkins = INITIAL_SKINS_CATALOG.filter((s) => s.rarity === selectedRarity);
  const chosenSkin =
    candidateSkins.length > 0
      ? candidateSkins[Math.floor(Math.random() * candidateSkins.length)]
      : INITIAL_SKINS_CATALOG[Math.floor(Math.random() * INITIAL_SKINS_CATALOG.length)];

  // 3. Deduct box price
  let nextCoins = currentCoins - box.price;

  // 4. Duplicate protection check
  const owned = getOwnedSkinIds();
  const isDuplicate = owned.includes(chosenSkin.id);
  const compensationCoins = isDuplicate ? box.duplicateCompensation : 0;

  if (isDuplicate) {
    // Refund compensation
    nextCoins += compensationCoins;
  } else {
    // Add new skin to inventory
    const updated = [...owned, chosenSkin.id];
    saveOwnedSkinIds(updated);
    syncInventoryWithFirestore(userId, updated);
  }

  // 5. Record transaction
  recordTransaction({
    id: `tx_box_${Date.now()}`,
    userId: userId || auth.currentUser?.uid || 'guest',
    type: 'surprise_box',
    itemId: box.id,
    itemName: box.name,
    coinsSpent: box.price,
    coinsRefunded: compensationCoins,
    timestamp: Date.now(),
  });

  return {
    success: true,
    newCoins: nextCoins,
    skin: chosenSkin,
    isDuplicate,
    compensationCoins,
  };
}

/**
 * Calculates collection completion metrics
 */
export function getCollectionProgress() {
  const total = INITIAL_SKINS_CATALOG.length;
  const owned = getOwnedSkinIds();
  const initialOwnedCount = INITIAL_SKINS_CATALOG.filter((s) => owned.includes(s.id)).length;
  const percentage = Math.round((initialOwnedCount / total) * 100);
  return {
    total,
    owned: initialOwnedCount,
    percentage,
    isComplete: initialOwnedCount >= total,
  };
}

/**
 * Stores local transaction history
 */
function recordTransaction(tx: StoreTransactionRecord) {
  try {
    const raw = localStorage.getItem(LOCAL_TRANSACTIONS_KEY);
    const list: StoreTransactionRecord[] = raw ? JSON.parse(raw) : [];
    list.unshift(tx);
    localStorage.setItem(LOCAL_TRANSACTIONS_KEY, JSON.stringify(list.slice(0, 50)));
  } catch (err) {
    console.warn('Error recording transaction:', err);
  }
}

/**
 * Moderation / Creator Submissions
 */
export function getCreatorSubmissions(): CreatorSubmission[] {
  try {
    const raw = localStorage.getItem(LOCAL_CREATOR_SUBMISSIONS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return [];
}

export function submitCreatorSkin(submission: Omit<CreatorSubmission, 'id' | 'status' | 'submittedAt'>): CreatorSubmission {
  const newSub: CreatorSubmission = {
    ...submission,
    id: `csub_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    status: 'pending',
    submittedAt: Date.now(),
  };

  const list = getCreatorSubmissions();
  list.unshift(newSub);
  try {
    localStorage.setItem(LOCAL_CREATOR_SUBMISSIONS_KEY, JSON.stringify(list));
  } catch {}

  return newSub;
}

/**
 * Asynchronously syncs inventory with Firestore if user is authenticated
 */
async function syncInventoryWithFirestore(userId?: string, ownedSkins?: string[], newlyEquipped?: string) {
  const uid = userId || auth.currentUser?.uid;
  if (!uid || !db) return;

  try {
    const ref = doc(db, 'player_inventories', uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        userId: uid,
        ownedSkinIds: ownedSkins || getOwnedSkinIds(),
        equippedSkinId: newlyEquipped || getEquippedSkinId(),
        updatedAt: new Date().toISOString(),
      });
    } else {
      await updateDoc(ref, {
        ownedSkinIds: ownedSkins || getOwnedSkinIds(),
        equippedSkinId: newlyEquipped || getEquippedSkinId(),
        updatedAt: new Date().toISOString(),
      });
    }
  } catch (err) {
    // Non-blocking fallback to local storage
    console.warn('Firestore inventory sync notice:', err);
  }
}
