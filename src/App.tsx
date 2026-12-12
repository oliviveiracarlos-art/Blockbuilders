import React, { useEffect, useRef, useState } from 'react';
import { soundEngine } from './audio/SoundEffects';
import { BuilderStoreModal } from './components/store/BuilderStoreModal';
import { getEquippedSkinId, setEquippedSkinId } from './services/storeService';
import { ChatBox } from './components/ui/ChatBox';
import { DailyQuestsModal } from './components/ui/DailyQuestsModal';
import { EmoteWheel } from './components/ui/EmoteWheel';
import { EscMenu } from './components/ui/EscMenu';
import { FriendsModal } from './components/ui/FriendsModal';
import { GlobalLeaderboardModal } from './components/ui/GlobalLeaderboardModal';
import { Hotbar } from './components/ui/Hotbar';
import { Leaderboard } from './components/ui/Leaderboard';
import { SandboxToolbar } from './components/ui/SandboxToolbar';
import { TopBar } from './components/ui/TopBar';
import { TouchControls } from './components/ui/TouchControls';
import { GameEngine } from './engine/GameEngine';
import {
  FriendItem,
  FriendRequest,
  GameInvite,
  getCommunityFriendsList,
  respondToGameInvite,
  startPresenceHeartbeat,
  subscribeFriendsList,
  subscribeIncomingFriendRequests,
  subscribeSentFriendRequests,
  subscribeIncomingGameInvites,
} from './firebase/friendsService';
import { auth, googleProvider } from './firebase/config';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { savePlayerScoreToFirebase } from './firebase/leaderboardService';
import confetti from 'canvas-confetti';
import { X } from 'lucide-react';
import {
  getUnclaimedCount,
  loadDailyQuestState,
  recordQuestProgress,
  subscribeToDailyQuests,
} from './services/questService';
import { RunToFinishHUD } from './components/ui/RunToFinishHUD';
import { SplashHUD } from './components/ui/SplashHUD';
import { ZombieHUD } from './components/ui/ZombieHUD';
import { ArenaHUD } from './components/ui/ArenaHUD';
import { TvBoxHomeMenu } from './components/ui/TvBoxHomeMenu';
import { BlockBuilderStudio } from './components/studio/BlockBuilderStudio';
import { StudioProject } from './types/studio';
import { Sparkles } from 'lucide-react';
import { AvatarConfig, CameraViewMode, ChatMessage, DailyQuestType, GameMode, PartyRaceState, SandboxBlock, SandboxToolMode, WeatherCondition, ArenaMatchState, SplashMatchState, ZombieMatchState } from './types/game';
import {
  applyOfficialCharacterToConfig,
  getSavedOfficialCharacterId,
  saveOfficialCharacterId,
} from './data/officialCharacters';

const savedOfficialId = getSavedOfficialCharacterId();
const savedEquippedSkin = getEquippedSkinId();

const initialAvatar: AvatarConfig = {
  ...applyOfficialCharacterToConfig(
    {
      name: 'PlayerBR',
      headColor: '#ffdbac',
      torsoColor: '#141418',
      leftArmColor: '#141418',
      rightArmColor: '#141418',
      leftLegColor: '#111217',
      rightLegColor: '#111217',
      hat: 'none',
      face: 'smile',
      accessory: 'none',
      pet: 'doge',
      equippedSkinId: null,
    },
    savedOfficialId
  ),
  equippedSkinId: savedEquippedSkin,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);

  // UI States
  const [isInGame, setIsInGame] = useState(false);
  const [currentMode, setCurrentMode] = useState<GameMode>('obby');
  const [cameraMode, setCameraMode] = useState<CameraViewMode>('third_person');
  const [weather, setWeather] = useState<WeatherCondition>('day');
  const [isAutoWeather, setIsAutoWeather] = useState(true);
  const [health, setHealth] = useState(100);
  const [maxHealth, setMaxHealth] = useState(100);
  const [coins, setCoins] = useState(2850);
  const [stage, setStage] = useState(1);
  const [kills, setKills] = useState(0);
  const [tycoonBanked, setTycoonBanked] = useState(0);
  const [equippedToolId, setEquippedToolId] = useState<string | null>(null);
  const [activeEmote, setActiveEmote] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(false);

  // Modals & Drawers
  const [isEscMenuOpen, setIsEscMenuOpen] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isEmoteWheelOpen, setIsEmoteWheelOpen] = useState(false);
  const [isAvatarShopOpen, setIsAvatarShopOpen] = useState(false);
  const [isGlobalLeaderboardOpen, setIsGlobalLeaderboardOpen] = useState(false);
  const [isQuestsOpen, setIsQuestsOpen] = useState(false);
  const [isFriendsOpen, setIsFriendsOpen] = useState(false);
  const [friendsModalTab, setFriendsModalTab] = useState<'friends' | 'requests' | 'add'>('friends');
  const [friends, setFriends] = useState<FriendItem[]>([]);
  const [pendingFriendRequests, setPendingFriendRequests] = useState<FriendRequest[]>([]);
  const [sentFriendRequests, setSentFriendRequests] = useState<FriendRequest[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(auth.currentUser);
  const [activeGameInvite, setActiveGameInvite] = useState<GameInvite | null>(null);
  const [unclaimedQuestsCount, setUnclaimedQuestsCount] = useState(() => getUnclaimedCount(loadDailyQuestState()));
  const [questToast, setQuestToast] = useState<{ title: string; reward: number } | null>(null);
  const [isHotbarCollapsed, setIsHotbarCollapsed] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [avatarConfig, setAvatarConfig] = useState<AvatarConfig>(initialAvatar);

  // Sandbox state
  const [sandboxAction, setSandboxAction] = useState<SandboxToolMode>('block');
  const [sandboxMaterial, setSandboxMaterial] = useState<SandboxBlock['materialType']>('stud');
  const [sandboxColor, setSandboxColor] = useState('#3b82f6');
  const [isFlying, setIsFlying] = useState(false);
  const [isDriving, setIsDriving] = useState(false);
  const [firstConstraintBlock, setFirstConstraintBlock] = useState<string | null>(null);

  // Party Royale Run to Finish state
  const [partyRaceState, setPartyRaceState] = useState<PartyRaceState | null>(null);

  // Arena, Splash & Zombie match states
  const [arenaMatchState, setArenaMatchState] = useState<ArenaMatchState | null>(null);
  const [splashMatchState, setSplashMatchState] = useState<SplashMatchState | null>(null);
  const [zombieMatchState, setZombieMatchState] = useState<ZombieMatchState | null>(null);

  // BlockBuilder Studio state
  const [isStudioOpen, setIsStudioOpen] = useState(false);
  const isStudioOpenRef = useRef(false);
  useEffect(() => {
    isStudioOpenRef.current = isStudioOpen;
    engineRef.current?.setSuspended(isStudioOpen);
  }, [isStudioOpen]);

  // Chat messages
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'msg_welcome',
      sender: 'ADMIN',
      senderRole: 'admin',
      text: '⭐ Bem-vindo ao BLOCKBUILDERS! Use WASD para andar, Espaço para pular e 1-6 para ferramentas!',
      timestamp: '12:00',
    },
    {
      id: 'msg_bot1',
      sender: 'NoobLord2026',
      senderRole: 'bot',
      text: 'e aí galera! bora passar esse obby de primeira!',
      timestamp: '12:00',
    },
    {
      id: 'msg_bot2',
      sender: 'ValkyrieQueen',
      senderRole: 'vip',
      text: 'cuidado com as fases com lava vermelha, encostou é OOF haha',
      timestamp: '12:01',
    },
  ]);

  // Initialize GameEngine once
  useEffect(() => {
    if (!mountRef.current) return;

    const engine = new GameEngine(mountRef.current, initialAvatar, {
      onHealthChange: (hp, maxHp) => {
        setHealth(hp);
        setMaxHealth(maxHp);
      },
      onCoinsChange: (c) => setCoins(c),
      onStageChange: (stg) => {
        setStage(stg);
        savePlayerScoreToFirebase({
          playerName: engineRef.current?.avatarConfig.name || avatarConfig.name,
          gameMode: 'obby',
          score: stg,
          coins: engineRef.current?.coins ?? 250,
          avatarHat: engineRef.current?.avatarConfig.hat || avatarConfig.hat,
          avatarColor: engineRef.current?.avatarConfig.torsoColor || avatarConfig.torsoColor,
        });
      },
      onKillsChange: (k) => {
        setKills(k);
        savePlayerScoreToFirebase({
          playerName: engineRef.current?.avatarConfig.name || avatarConfig.name,
          gameMode: 'arena',
          score: k,
          coins: engineRef.current?.coins ?? 250,
          avatarHat: engineRef.current?.avatarConfig.hat || avatarConfig.hat,
          avatarColor: engineRef.current?.avatarConfig.torsoColor || avatarConfig.torsoColor,
        });
      },
      onChatMessage: (sender, text, role) => {
        const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        setMessages((prev) => [
          ...prev.slice(-40),
          {
            id: `msg_${Date.now()}_${Math.random()}`,
            sender,
            senderRole: role || 'player',
            text,
            timestamp: timeStr,
          },
        ]);
      },
      onModeChange: (m) => setCurrentMode(m),
      onTycoonCashUpdate: (banked) => setTycoonBanked(banked),
      onQuestAction: (type, amount, isAbsolute) => {
        const result = recordQuestProgress(type, amount, isAbsolute);
        if (result.newlyCompleted.length > 0) {
          result.newlyCompleted.forEach((quest) => {
            soundEngine.playCoin();
            const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            setMessages((prev) => [
              ...prev.slice(-40),
              {
                id: `msg_quest_${Date.now()}_${Math.random()}`,
                sender: 'MISSÕES',
                senderRole: 'vip',
                text: `🎯 Missão Concluída: "${quest.title}"! Pressione Q para resgatar +${quest.rewardCoins} BloxCoins!`,
                timestamp: timeStr,
              },
            ]);
            setQuestToast({ title: quest.title, reward: quest.rewardCoins });
            setTimeout(() => setQuestToast(null), 4500);
          });
        }
      },
      onWeatherChange: (cond, isAuto) => {
        setWeather(cond);
        setIsAutoWeather(isAuto);
      },
      onCameraModeChange: (cm) => {
        setCameraMode(cm);
      },
      onArenaMatchStateChange: (st) => {
        setArenaMatchState(st);
      },
      onSplashMatchStateChange: (st) => {
        setSplashMatchState(st);
      },
      onZombieMatchStateChange: (st) => {
        setZombieMatchState(st);
      },
    });

    engine.coins = 2850;
    engine.onConstraintSelectChange = (id) => setFirstConstraintBlock(id);
    engine.onPartyRaceStateChange = (state) => setPartyRaceState(state);
    engineRef.current = engine;

    const unsubscribeQuests = subscribeToDailyQuests((state) => {
      setUnclaimedQuestsCount(getUnclaimedCount(state));
    });

    const unsubAuth = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      if (user?.displayName) {
        setAvatarConfig((prev) => ({ ...prev, name: user.displayName || prev.name }));
      }
    });

    // Global shortcut listener
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isStudioOpenRef.current) return;
      const tag = document.activeElement?.tagName;
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (e.key === 'Escape') {
        setIsEscMenuOpen((prev) => !prev);
      } else if (e.key === 'c' || e.key === 'C') {
        if (!isTyping) {
          setIsChatOpen((prev) => !prev);
        }
      } else if (e.key === 'q' || e.key === 'Q') {
        if (!isTyping) {
          setIsQuestsOpen((prev) => !prev);
        }
      } else if (e.key === 'g' || e.key === 'G' || (e.key.toLowerCase() === 'f' && engineRef.current?.currentMode !== 'sandbox')) {
        if (!isTyping) {
          setFriendsModalTab('friends');
          setIsFriendsOpen((prev) => !prev);
        }
      } else if (e.key === 'k' || e.key === 'K') {
        if (!isTyping) {
          engineRef.current?.cycleWeather();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      unsubscribeQuests();
      unsubAuth();
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Sync Firestore presence, friends, requests, and invites only when authenticated
  useEffect(() => {
    const uid = currentUser?.uid;
    if (!uid) {
      setFriends(getCommunityFriendsList());
      setPendingFriendRequests([]);
      setSentFriendRequests([]);
      setActiveGameInvite(null);
      return;
    }

    const unsubFriends = subscribeFriendsList(uid, (updatedFriends) => {
      setFriends(updatedFriends);
    });
    const unsubRequests = subscribeIncomingFriendRequests(uid, (reqs) => {
      setPendingFriendRequests(reqs);
    });
    const unsubSentRequests = subscribeSentFriendRequests(uid, (reqs) => {
      setSentFriendRequests(reqs);
    });
    const unsubInvites = subscribeIncomingGameInvites(uid, (inv) => {
      setActiveGameInvite(inv);
      soundEngine.playCoin();
    });
    const stopPresence = startPresenceHeartbeat(
      () => engineRef.current?.avatarConfig.name || avatarConfig.name,
      () => engineRef.current?.avatarConfig || avatarConfig,
      () => engineRef.current?.currentMode || currentMode,
      () => engineRef.current?.currentStage || stage
    );

    return () => {
      unsubFriends();
      unsubRequests();
      unsubSentRequests();
      unsubInvites();
      stopPresence();
    };
  }, [currentUser?.uid]);

  // Sync tool selection
  const handleSelectTool = (toolId: string | null) => {
    setEquippedToolId(toolId);
    engineRef.current?.equipTool(toolId);
  };

  // Sync mode changes
  const handleChangeMode = (mode: GameMode) => {
    setCurrentMode(mode);
    setIsStudioOpen(false);
    if (engineRef.current) {
      engineRef.current.startGameplay(mode);
      if (mode === 'party') {
        engineRef.current.restartPartyTournament();
      }
    }
    soundEngine.switchMusicTrack(mode);
    setIsInGame(true);
  };

  // Sync avatar updates & persist official character selection
  const handleSaveAvatar = (newConfig: AvatarConfig) => {
    if (newConfig.officialCharacterId) {
      saveOfficialCharacterId(newConfig.officialCharacterId);
    }
    setEquippedSkinId(newConfig.equippedSkinId ?? null);
    setAvatarConfig(newConfig);
    engineRef.current?.updateAvatar(newConfig);
  };

  // Sync emote selection
  const handleSelectEmote = (emoteName: string) => {
    const next = activeEmote === emoteName ? null : emoteName;
    setActiveEmote(next);
    engineRef.current?.triggerEmote(emoteName);
  };

  // Reset character
  const handleResetCharacter = () => {
    engineRef.current?.killPlayer();
  };

  // Chat message send
  const handleSendMessage = (text: string) => {
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    // Check slash commands
    if (text.startsWith('/e ')) {
      const emoteCmd = text.replace('/e ', '').trim().toLowerCase();
      if (['dance', 'wave', 'cheer'].includes(emoteCmd)) {
        handleSelectEmote(emoteCmd);
      }
    } else if (text === '/reset') {
      handleResetCharacter();
    } else if (text === '/fly' && currentMode === 'sandbox') {
      const nextFly = !isFlying;
      setIsFlying(nextFly);
      if (engineRef.current) engineRef.current.isFlying = nextFly;
    } else if (text === '/day') {
      engineRef.current?.setWeather('day');
    } else if (text === '/night') {
      engineRef.current?.setWeather('night');
    } else if (text === '/rain' || text === '/rainy') {
      engineRef.current?.setWeather('rainy');
    } else if (text === '/weather') {
      engineRef.current?.cycleWeather();
    } else if (text === '/autoweather') {
      engineRef.current?.toggleWeatherAutoCycle();
    } else if (text === '/cam' || text === '/camera') {
      handleToggleCameraMode();
    } else if (text === '/firstperson' || text === '/fp') {
      handleSetCameraMode('first_person');
    } else if (text === '/thirdperson' || text === '/tp') {
      handleSetCameraMode('third_person');
    } else if (text === '/cinematic') {
      handleSetCameraMode('cinematic');
    }

    setMessages((prev) => [
      ...prev,
      {
        id: `msg_${Date.now()}`,
        sender: avatarConfig.name || 'Você',
        senderRole: 'player',
        text,
        timestamp: timeStr,
      },
    ]);
  };

  // Mute audio
  const handleToggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    soundEngine.setMuted(next);
  };

  // Sandbox callbacks
  const handleSandboxAction = (act: SandboxToolMode) => {
    setSandboxAction(act);
    if (engineRef.current) engineRef.current.buildToolAction = act;
  };

  const handleSandboxMaterial = (mat: SandboxBlock['materialType']) => {
    setSandboxMaterial(mat);
    if (engineRef.current) engineRef.current.selectedMaterial = mat;
  };

  const handleSandboxColor = (col: string) => {
    setSandboxColor(col);
    if (engineRef.current) engineRef.current.selectedColor = col;
  };

  const handleToggleFly = () => {
    const nextFly = !isFlying;
    setIsFlying(nextFly);
    if (engineRef.current) engineRef.current.isFlying = nextFly;
  };

  const handleToggleDrive = () => {
    if (!engineRef.current) return;
    const isNowDriving = engineRef.current.toggleDriveVehicle();
    setIsDriving(isNowDriving);
  };

  const handleSpawnVehicle = () => {
    engineRef.current?.spawnVehicleAtPlayer();
  };

  const handleSpawnCatapult = () => {
    engineRef.current?.spawnCatapultAtPlayer();
  };

  const handleSpawnDoor = () => {
    engineRef.current?.spawnDoorAtPlayer();
  };

  const handleSpawnRotor = () => {
    engineRef.current?.spawnRotorAtPlayer();
  };

  const handleLoadPreset = (preset: 'machines' | 'castle' | 'parkour') => {
    engineRef.current?.sandboxWorld.loadPreset(preset);
  };

  const handleClearSandbox = () => {
    engineRef.current?.sandboxWorld.clearAll();
    setFirstConstraintBlock(null);
  };

  // Party Royale handlers
  const handlePartyDive = () => {
    engineRef.current?.dive();
  };

  const handlePartyRestart = () => {
    engineRef.current?.restartPartyTournament();
  };

  const handlePartyNextRound = () => {
    engineRef.current?.partyWorld.advanceToNextRound();
  };

  // Smart TV / TV Box Home Menu Handlers
  const handleSelectModeAndPlay = (mode: GameMode) => {
    handleChangeMode(mode);
    soundEngine.playCoin();
  };

  const handleReturnToHome = () => {
    setIsInGame(false);
    setIsStudioOpen(false);
    setIsEscMenuOpen(false);
    if (engineRef.current) {
      engineRef.current.pauseGameplayForHome();
    }
    soundEngine.playCoin();
  };

  // Camera View Mode Handlers
  const handleToggleCameraMode = () => {
    if (engineRef.current) {
      const next = engineRef.current.toggleCameraMode();
      setCameraMode(next);
      soundEngine.playCoin();
    }
  };

  const handleSetCameraMode = (mode: CameraViewMode) => {
    if (engineRef.current) {
      engineRef.current.setCameraMode(mode);
      setCameraMode(mode);
      soundEngine.playCoin();
    }
  };

  // Score value for leaderboard
  const getLeaderboardScore = () => {
    if (currentMode === 'obby') return stage;
    if (currentMode === 'arena') return kills;
    if (currentMode === 'tycoon') return coins;
    if (currentMode === 'party') return partyRaceState ? Math.round(partyRaceState.timeElapsed) : 0;
    if (currentMode === 'splash') return splashMatchState ? Math.round(splashMatchState.teamA.territoryPercent) : 0;
    if (currentMode === 'zombie') return zombieMatchState ? Math.round(zombieMatchState.progressToDawn * 100) : 0;
    return engineRef.current?.sandboxWorld.blocks.length || 0;
  };

  // Claim quest reward handler
  const handleClaimQuestReward = (earnedCoins: number, title: string) => {
    const current = engineRef.current?.coins ?? coins;
    const nextCoins = current + earnedCoins;
    if (engineRef.current) {
      engineRef.current.coins = nextCoins;
    }
    setCoins(nextCoins);
    soundEngine.playCashRegister();
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setMessages((prev) => [
      ...prev,
      {
        id: `msg_claim_${Date.now()}`,
        sender: 'RECOMPENSA',
        senderRole: 'admin',
        text: `🪙 Você resgatou +${earnedCoins} BloxCoins da missão "${title}"!`,
        timestamp: timeStr,
      },
    ]);
  };

  // Friend session join and invite handlers
  const handleAcceptGameInvite = (invite: GameInvite) => {
    respondToGameInvite(invite.id, true).catch(() => {});
    handleChangeMode(invite.gameMode);
    setActiveGameInvite(null);
    soundEngine.playSpeedCoil();
    confetti({ particleCount: 70, spread: 80, origin: { y: 0.6 } });
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setMessages((prev) => [
      ...prev,
      {
        id: `msg_invite_${Date.now()}`,
        sender: 'SESSÃO',
        senderRole: 'vip',
        text: `🚀 Você aceitou o convite de ${invite.fromUsername} e entrou no modo ${invite.gameMode.toUpperCase()}!`,
        timestamp: timeStr,
      },
    ]);
  };

  const handleDeclineGameInvite = (invite: GameInvite) => {
    respondToGameInvite(invite.id, false).catch(() => {});
    setActiveGameInvite(null);
  };

  const handleJoinFriendSession = (mode: GameMode, friendName: string) => {
    handleChangeMode(mode);
    setIsFriendsOpen(false);
    soundEngine.playSpeedCoil();
    confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setMessages((prev) => [
      ...prev,
      {
        id: `msg_join_${Date.now()}`,
        sender: 'SESSÃO',
        senderRole: 'vip',
        text: `🎮 Você se juntou à sessão de ${friendName} no modo ${mode.toUpperCase()}!`,
        timestamp: timeStr,
      },
    ]);
  };

  const handleGoogleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      soundEngine.playCoin();
      confetti({ particleCount: 60, spread: 70, origin: { y: 0.6 } });
      const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setMessages((prev) => [
        ...prev,
        {
          id: `msg_login_${Date.now()}`,
          sender: 'CONTA',
          senderRole: 'admin',
          text: '🔐 Conectado com sucesso à conta Google! Seus recordes e amigos estão sincronizados.',
          timestamp: timeStr,
        },
      ]);
    } catch (err) {
      console.warn('Google sign-in error:', err);
    }
  };

  const handleGoogleLogout = async () => {
    try {
      await signOut(auth);
      setCurrentUser(null);
    } catch (err) {
      console.warn('Google logout error:', err);
    }
  };

  return (
    <div className="relative w-screen h-dvh overflow-hidden bg-slate-950 font-sans select-none">
      {/* 3D WebGL Canvas Mount Container */}
      <div ref={mountRef} className="absolute inset-0 z-0 cursor-grab active:cursor-grabbing" />

      {/* Full 3D Visual BlockBuilder Studio Workspace */}
      {isStudioOpen && (
        <BlockBuilderStudio
          authorName={currentUser?.displayName || avatarConfig.name}
          onExit={() => {
            setIsStudioOpen(false);
            setIsInGame(false);
          }}
          onPlaytest={(proj: StudioProject) => {
            setIsStudioOpen(false);
            setIsInGame(true);
            setCurrentMode('sandbox');
            if (engineRef.current) {
              engineRef.current.setSuspended(false);
              engineRef.current.loadStudioProjectIntoSandbox(proj);
            }
          }}
        />
      )}

      {/* Crosshair in center for aiming & building */}
      {isInGame && !isStudioOpen && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10 pointer-events-none flex items-center justify-center opacity-60">
          <div className="w-2.5 h-2.5 border-2 border-white rounded-full" />
        </div>
      )}

      {/* On-screen Quest Completion Toast */}
      {questToast && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-2.5 bg-gradient-to-r from-emerald-900/90 to-teal-900/90 border border-emerald-400/60 rounded-xl shadow-2xl text-white animate-bounce pointer-events-none">
          <div className="text-xl">🎯</div>
          <div>
            <div className="text-xs font-black uppercase text-amber-300 tracking-wide">
              Missão Concluída!
            </div>
            <div className="text-xs font-bold text-slate-100">
              {questToast.title} <span className="text-amber-300 font-extrabold">(+{questToast.reward} 🪙)</span>
            </div>
          </div>
          <span className="text-[10px] font-mono bg-emerald-800/80 px-2 py-0.5 rounded text-emerald-200 border border-emerald-600/40">
            Aperte Q
          </span>
        </div>
      )}

      {/* On-screen Incoming Game Invite Toast */}
      {activeGameInvite && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 p-3.5 bg-gradient-to-r from-indigo-950 via-slate-900 to-sky-950 border-2 border-indigo-400 rounded-2xl shadow-2xl text-white animate-bounce">
          <div className="text-2xl p-2 bg-indigo-600/40 rounded-xl border border-indigo-400/40">
            🎮
          </div>
          <div>
            <div className="text-[11px] font-black uppercase text-sky-300 tracking-wider">
              Convite de Sessão Recebido!
            </div>
            <div className="text-xs font-bold text-slate-100">
              <span className="text-white font-extrabold">{activeGameInvite.fromUsername}</span> te chamou para jogar <span className="text-amber-300 font-extrabold">{activeGameInvite.gameMode.toUpperCase()}</span>!
            </div>
          </div>
          <div className="flex items-center gap-2 pl-2">
            <button
              onClick={() => handleAcceptGameInvite(activeGameInvite)}
              className="px-3.5 py-1.5 bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-400 hover:to-green-500 text-white font-black text-xs rounded-xl shadow cursor-pointer active:scale-95 transition"
            >
              Aceitar e Entrar
            </button>
            <button
              onClick={() => handleDeclineGameInvite(activeGameInvite)}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition cursor-pointer"
              title="Recusar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* =========================================================================
          1. TELA INICIAL SMART TV / TV BOX (Home Menu em Tela Cheia)
          Exibida ao carregar o aplicativo antes de qualquer gameplay ou fase.
         ========================================================================= */}
      {!isInGame && !isStudioOpen && (
        <TvBoxHomeMenu
          onSelectModeAndPlay={handleSelectModeAndPlay}
          onOpenRankings={() => setIsGlobalLeaderboardOpen(true)}
          onOpenQuests={() => setIsQuestsOpen(true)}
          onOpenShop={() => setIsAvatarShopOpen(true)}
          onOpenFriends={() => setIsFriendsOpen(true)}
          coins={coins}
          obbyStage={stage}
          tycoonBanked={tycoonBanked}
          unclaimedQuestsCount={unclaimedQuestsCount}
          onlineFriendsCount={friends.filter((f) => f.isOnline).length}
          pendingFriendRequestsCount={pendingFriendRequests.length}
          user={currentUser}
          playerName={currentUser?.displayName || avatarConfig.name}
          playerLevel={Math.max(35, Math.floor(coins / 100) + stage + kills)}
          avatarConfig={avatarConfig}
          onGoogleLogin={handleGoogleLogin}
          onGoogleLogout={handleGoogleLogout}
          onOpenStudio={() => setIsStudioOpen(true)}
          onUpdateAvatarConfig={handleSaveAvatar}
        />
      )}

      {/* =========================================================================
          2. GAMEPLAY HUDS (Ativados apenas após o jogador entrar em uma experiência)
         ========================================================================= */}
      {isInGame && (
        <>
          {/* Top Bar HUD com Botão de Voltar ao Início TV Box */}
          <TopBar
            currentMode={currentMode}
            coins={coins}
            health={health}
            maxHealth={maxHealth}
            isMuted={isMuted}
            unreadChats={0}
            unclaimedQuests={unclaimedQuestsCount}
            friendsBadgeCount={pendingFriendRequests.length + (activeGameInvite ? 1 : 0)}
            onlineFriendsCount={friends.filter((f) => f.isOnline).length}
            sentRequestsCount={sentFriendRequests.length}
            receivedRequestsCount={pendingFriendRequests.length}
            user={currentUser}
            userEmail="oliviveira.carlos@gmail.com"
            playerName={currentUser?.displayName || avatarConfig.name}
            playerLevel={Math.max(1, Math.floor(coins / 100) + stage + kills)}
            avatarConfig={avatarConfig}
            weather={weather}
            isAutoWeather={isAutoWeather}
            onCycleWeather={() => engineRef.current?.cycleWeather()}
            cameraMode={cameraMode}
            onToggleCameraMode={handleToggleCameraMode}
            onToggleMenu={() => setIsEscMenuOpen(true)}
            onToggleChat={() => setIsChatOpen(!isChatOpen)}
            onToggleEmote={() => setIsEmoteWheelOpen(!isEmoteWheelOpen)}
            onToggleAvatarShop={() => setIsAvatarShopOpen(true)}
            onToggleGlobalLeaderboard={() => setIsGlobalLeaderboardOpen(true)}
            onToggleQuests={() => setIsQuestsOpen((prev) => !prev)}
            onToggleFriends={(tab) => {
              setFriendsModalTab(tab || 'friends');
              setIsFriendsOpen(true);
            }}
            onToggleMute={handleToggleMute}
            onChangeMode={handleChangeMode}
            onReturnToHome={handleReturnToHome}
            onGoogleLogin={handleGoogleLogin}
            onGoogleLogout={handleGoogleLogout}
          />

          {/* Leaderboard */}
          <Leaderboard
            currentMode={currentMode}
            playerCoins={coins}
            playerScore={getLeaderboardScore()}
            playerName={currentUser?.displayName || avatarConfig.name}
            onOpenGlobalLeaderboard={() => setIsGlobalLeaderboardOpen(true)}
          />

          {/* Sandbox Toolbar (when in sandbox mode) */}
          {currentMode === 'sandbox' && (
            <>
              {/* Floating button to re-enter BLOCKBUILDERS Studio */}
              <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2">
                <button
                  onClick={() => setIsStudioOpen(true)}
                  className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-600 via-indigo-600 to-sky-600 hover:from-purple-500 hover:to-sky-500 text-white rounded-2xl font-black text-xs shadow-lg border border-purple-400/50 cursor-pointer transition active:scale-95"
                  title="Abrir o Editor Visual 3D com Assistente IA"
                >
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  <span>Voltar ao BLOCKBUILDERS Studio (Editor & IA)</span>
                </button>
              </div>

              <SandboxToolbar
                currentAction={sandboxAction}
                onChangeAction={handleSandboxAction}
                selectedMaterial={sandboxMaterial}
                onChangeMaterial={handleSandboxMaterial}
                selectedColor={sandboxColor}
                onChangeColor={handleSandboxColor}
                isFlying={isFlying}
                onToggleFly={handleToggleFly}
                isDriving={isDriving}
                onToggleDrive={handleToggleDrive}
                onSpawnVehicle={handleSpawnVehicle}
                onSpawnCatapult={handleSpawnCatapult}
                onSpawnDoor={handleSpawnDoor}
                onSpawnRotor={handleSpawnRotor}
                onLoadPreset={handleLoadPreset}
                onClearAll={handleClearSandbox}
                firstConstraintBlock={firstConstraintBlock}
              />
            </>
          )}

          {/* Run to Finish Party Royale HUD (when in party mode) */}
          {currentMode === 'party' && partyRaceState && (
            <RunToFinishHUD
              raceState={partyRaceState}
              onDive={handlePartyDive}
              onRestartRace={handlePartyRestart}
              onNextRound={handlePartyNextRound}
              canDive={!engineRef.current?.isDiving && (engineRef.current?.diveCooldown ?? 0) <= 0}
              diveCooldownPercent={Math.min(1, Math.max(0, (engineRef.current?.diveCooldown ?? 0) / 1.1))}
            />
          )}

          {/* Battle Arena 4-Team HUD (when in arena mode) */}
          {currentMode === 'arena' && arenaMatchState && (
            <ArenaHUD
              matchState={arenaMatchState}
              onRestartMatch={() => engineRef.current?.restartArenaMatch()}
              onExitToHome={handleReturnToHome}
            />
          )}

          {/* Splash Arena Paint Battle HUD (when in splash mode) */}
          {currentMode === 'splash' && splashMatchState && (
            <SplashHUD
              matchState={splashMatchState}
              onRestartMatch={() => engineRef.current?.restartSplashMatch()}
              onExitToHome={handleReturnToHome}
            />
          )}

          {/* Zombie Zone Night Survival HUD (when in zombie mode) */}
          {currentMode === 'zombie' && zombieMatchState && (
            <ZombieHUD
              matchState={zombieMatchState}
              onToggleDoor={() => engineRef.current?.interactClosest()}
              onRestartMatch={() => engineRef.current?.restartZombieMatch()}
              onExitToHome={handleReturnToHome}
            />
          )}

          {/* Chat Window */}
          <ChatBox
            isOpen={isChatOpen}
            onClose={() => setIsChatOpen(false)}
            messages={messages}
            onSendMessage={handleSendMessage}
          />

          {/* Unified Bottom Control Dock / Hotbar (hidden in specialized modes) */}
          {currentMode !== 'party' && currentMode !== 'splash' && currentMode !== 'zombie' && (
            <Hotbar
              equippedToolId={equippedToolId}
              onSelectTool={handleSelectTool}
              isCollapsed={isHotbarCollapsed}
              onToggleCollapse={() => setIsHotbarCollapsed(!isHotbarCollapsed)}
            />
          )}
        </>
      )}

      {/* Esc Menu Modal */}
      <EscMenu
        isOpen={isEscMenuOpen}
        onClose={() => setIsEscMenuOpen(false)}
        onResetCharacter={handleResetCharacter}
        currentMode={currentMode}
        onChangeMode={handleChangeMode}
        onReturnToHome={handleReturnToHome}
        cameraMode={cameraMode}
        onSetCameraMode={handleSetCameraMode}
        currentWeather={weather}
        isAutoWeather={isAutoWeather}
        onSetWeather={(w) => engineRef.current?.setWeather(w)}
        onToggleAutoWeather={() => engineRef.current?.toggleWeatherAutoCycle()}
      />

      {/* Emote Wheel Modal */}
      <EmoteWheel
        isOpen={isEmoteWheelOpen}
        onClose={() => setIsEmoteWheelOpen(false)}
        activeEmote={activeEmote}
        onSelectEmote={handleSelectEmote}
      />

      {/* Builder Store - Complete Cosmetic Marketplace */}
      <BuilderStoreModal
        isOpen={isAvatarShopOpen}
        onClose={() => setIsAvatarShopOpen(false)}
        playerCoins={coins}
        onUpdateCoins={(newCoins) => {
          setCoins(newCoins);
          if (engineRef.current) engineRef.current.coins = newCoins;
        }}
        avatarConfig={avatarConfig}
        onSaveAvatarConfig={handleSaveAvatar}
        userId={currentUser?.uid}
        creatorName={currentUser?.displayName || avatarConfig.name}
      />

      {/* Global Leaderboard Modal (Firebase Cloud) */}
      <GlobalLeaderboardModal
        isOpen={isGlobalLeaderboardOpen}
        onClose={() => setIsGlobalLeaderboardOpen(false)}
        currentMode={currentMode}
        playerScore={getLeaderboardScore()}
        playerCoins={coins}
        playerName={currentUser?.displayName || avatarConfig.name}
        avatarHat={avatarConfig.hat}
        avatarColor={avatarConfig.headColor}
      />

      {/* Daily Quests Modal */}
      <DailyQuestsModal
        isOpen={isQuestsOpen}
        onClose={() => setIsQuestsOpen(false)}
        onClaimReward={handleClaimQuestReward}
      />

      {/* Friends & Session Invites Modal */}
      <FriendsModal
        isOpen={isFriendsOpen}
        onClose={() => setIsFriendsOpen(false)}
        friends={friends}
        pendingRequests={pendingFriendRequests}
        sentRequests={sentFriendRequests}
        initialTab={friendsModalTab}
        currentMode={currentMode}
        myUsername={currentUser?.displayName || avatarConfig.name}
        myAvatarConfig={avatarConfig}
        onJoinSession={handleJoinFriendSession}
      />

      {/* Touch Joystick & Buttons for Mobile (portrait & landscape) */}
      {isInGame && !isStudioOpen && (
        <TouchControls
          onJoystickMove={(vec) => {
            if (engineRef.current) engineRef.current.joystickVector = vec;
          }}
          onJumpPress={() => {
            if (engineRef.current && engineRef.current.isGrounded) {
              engineRef.current.keys['Space'] = true;
              setTimeout(() => {
                if (engineRef.current) engineRef.current.keys['Space'] = false;
              }, 100);
            }
          }}
          onActionPress={() => {
            engineRef.current?.usePrimaryTool();
          }}
          onActionStart={() => {
            engineRef.current?.setPrimaryFireHeld(true);
          }}
          onActionEnd={() => {
            engineRef.current?.setPrimaryFireHeld(false);
          }}
          onToggleCamera={handleToggleCameraMode}
          onInteractPress={() => {
            engineRef.current?.interactClosest();
          }}
          interactLabel={
            currentMode === 'zombie' && zombieMatchState?.nearbyDoorName
              ? zombieMatchState.nearbyDoorIsOpen
                ? 'Fechar Porta'
                : 'Abrir Porta'
              : currentMode === 'sandbox'
              ? 'Usar'
              : null
          }
          actionMode={currentMode === 'splash' ? 'spray' : 'attack'}
        />
      )}
    </div>
  );
}
