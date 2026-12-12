export type GameMode = 'obby' | 'tycoon' | 'arena' | 'sandbox' | 'party' | 'splash' | 'zombie';
export type WeatherCondition = 'day' | 'night' | 'rainy';
export type CameraViewMode = 'third_person' | 'first_person' | 'cinematic';

export interface PartyRunnerInfo {
  id: string;
  name: string;
  progressPercent: number; // 0 to 100
  isPlayer: boolean;
  avatarColor: string;
  rank: number;
  isQualified: boolean;
  isEliminated: boolean;
  finishTime?: number;
}

export interface PartyRaceState {
  timeElapsed: number;
  timeRemaining: number;
  roundTimeLimit: number;
  isRacing: boolean;
  isFinished: boolean;
  playerRank: number;
  qualifiedCount: number;
  maxQualified: number;
  toEliminateCount: number;
  currentCheckpoint: number;
  totalCheckpoints: number;
  runners: PartyRunnerInfo[];
  countdown: number; // 3, 2, 1, 0 (0 = GO)
  currentRound: number; // 1, 2, 3, 4
  totalRounds: number;
  isPlayerQualified: boolean;
  isPlayerEliminated: boolean;
  roundTransitionCountdown?: number;
  roundStatus: 'countdown' | 'racing' | 'round_over' | 'tournament_won' | 'eliminated';
  eliminatedRunners: string[];
}

export type OfficialCharacterId = 'char1' | 'char2' | 'char3' | 'char4' | 'char5' | 'char6' | 'char7';

export interface AvatarConfig {
  name: string;
  officialCharacterId?: OfficialCharacterId;
  headColor: string;
  torsoColor: string;
  leftArmColor: string;
  rightArmColor: string;
  leftLegColor: string;
  rightLegColor: string;
  hat: 'none' | 'fedora' | 'dominus' | 'valkyrie' | 'tophat' | 'cap' | 'antlers' | 'samurai';
  face: 'smile' | 'chill' | 'wink' | 'beast' | 'ninja';
  accessory: 'none' | 'sword_back' | 'wings_angel' | 'wings_demon';
  pet: 'none' | 'doge' | 'dragon' | 'robot';
  equippedSkinId?: string | null;
}

export interface InventoryItem {
  id: string;
  name: string;
  icon: string;
  type: 'weapon' | 'coil' | 'consumable' | 'tool';
  description: string;
  color?: string;
}

export interface ChatMessage {
  id: string;
  sender: string;
  senderRole?: 'guest' | 'player' | 'vip' | 'admin' | 'bot';
  text: string;
  timestamp: string;
  isSystem?: boolean;
}

export interface LeaderboardPlayer {
  id: string;
  name: string;
  role: string;
  coins: number;
  score: number; // Obby Stage or Arena Kills or Tycoon Net Worth
  ping: number;
  isSelf?: boolean;
}

export interface TycoonButton {
  id: string;
  title: string;
  cost: number;
  position: [number, number, number];
  color: string;
  purchased: boolean;
  unlocks: string;
}

export interface SandboxBlock {
  id: string;
  x: number;
  y: number;
  z: number;
  color: string;
  materialType: 'stud' | 'neon' | 'brick' | 'wood' | 'bouncy' | 'glass' | 'lava';
}

export type SandboxToolMode = 'block' | 'spring' | 'hinge' | 'delete' | 'drive';

export interface SpringConstraintConfig {
  id: string;
  blockAId: string;
  blockBId: string;
  restLength: number;
  stiffness: number;
  damping: number;
}

export interface HingeConstraintConfig {
  id: string;
  blockAId: string;
  blockBId: string;
  axis: 'x' | 'y' | 'z';
  mode: 'free' | 'motor' | 'steer';
  motorSpeed?: number;
  minAngle?: number;
  maxAngle?: number;
}

export type DailyQuestType =
  | 'obby_stages'
  | 'arena_kills'
  | 'tycoon_cash'
  | 'sandbox_blocks'
  | 'drive_vehicle'
  | 'sword_attacks'
  | 'splash_match'
  | 'zombie_survive';

export interface DailyQuest {
  id: string;
  type: DailyQuestType;
  title: string;
  description: string;
  icon: string;
  target: number;
  progress: number;
  rewardCoins: number;
  completed: boolean;
  claimed: boolean;
}

export interface DailyQuestState {
  date: string; // YYYY-MM-DD
  quests: DailyQuest[];
  dailyBonusClaimed: boolean;
  dailyBonusReward: number;
}




export type ArenaTeamId = 'red' | 'blue' | 'green' | 'yellow';

export interface ArenaTeamInfo {
  id: ArenaTeamId;
  name: string;
  color: string;
  hex: number;
  score: number;
  membersCount: number;
  isPlayerTeam: boolean;
}

export interface ArenaMatchState {
  status: 'countdown' | 'in_progress' | 'match_ended';
  countdown: number;
  timeRemaining: number;
  matchDuration: number;
  playerTeam: ArenaTeamId;
  playerKills: number;
  playerDeaths: number;
  playerScore: number;
  playerEnergy: number;
  maxEnergy: number;
  isHealingInBase: boolean;
  teams: ArenaTeamInfo[];
  isPlayerEliminated: boolean;
  winnerTeam?: ArenaTeamId | 'tie';
  winnerName?: string;
  isPlayerWinner?: boolean;
  rewardCoins?: number;
  leaderboard: { name: string; kills: number; deaths: number; isPlayer: boolean; team: string }[];
}

export interface ObbyStats {
  currentStage: number;
  totalStages: number;
  tierName: string;
  tierColor: string;
  deaths: number;
  elapsedTime: number;
  hasFinished: boolean;
}

export interface GravityEffectState {
  isActive: boolean;
  remainingTime: number;
  maxDuration: number;
  chargesRemaining: number;
  maxCharges: number;
}

export type SplashTeamId = 'team_a' | 'team_b';

export interface SplashTeamInfo {
  id: SplashTeamId;
  name: string;
  color: string;
  numHex: number;
  territoryPercent: number;
  kills: number;
  score: number;
  members: string[];
}

export interface SplashMatchState {
  status: 'countdown' | 'in_progress' | 'match_ended';
  countdown: number;
  timeRemaining: number;
  matchDuration: number;
  playerTeam: SplashTeamId;
  teamA: SplashTeamInfo;
  teamB: SplashTeamInfo;
  playerInk: number; // 0 to 100
  maxInk: number;
  playerHealth: number;
  maxHealth: number;
  playerKills: number;
  playerDeaths: number;
  isPlayerEliminated: boolean;
  respawnCountdown: number;
  isRefillingInk: boolean;
  winnerTeam?: SplashTeamId | 'tie';
  isPlayerWinner?: boolean;
  rewardCoins?: number;
  accuracyPercent: number;
}

export interface ZombieMatchState {
  status: 'countdown' | 'in_progress' | 'survived' | 'defeated';
  countdown: number;
  timeRemaining: number;
  matchDuration: number;
  progressToDawn: number;
  clockLabel: string;
  activeZombiesCount: number;
  zombiesChasingCount: number;
  isInsideCabin: boolean;
  isDoorClosed: boolean;
  nearbyDoorName: string | null;
  nearbyDoorIsOpen: boolean;
  cabinsCount: number;
  playerHealth: number;
  maxHealth: number;
  rewardCoins: number;
}
