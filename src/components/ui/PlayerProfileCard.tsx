import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  Coins,
  ChevronDown,
  LogIn,
  LogOut,
  User as UserIcon,
} from 'lucide-react';
import { CommunityCreatorBadge } from './CommunityCreatorBadge';
import { isVerifiedOfficialCreator } from './OfficialBrandAssets';

interface PlayerProfileCardProps {
  user?: User | null;
  playerName: string;
  playerLevel: number;
  coins: number;
  isOfficialCreator?: boolean;
  onOpenProfileModal: () => void;
  onGoogleLogin?: () => void;
  onGoogleLogout?: () => void;
}

export const PlayerProfileCard: React.FC<PlayerProfileCardProps> = ({
  user,
  playerName,
  playerLevel = 12,
  coins = 250,
  isOfficialCreator,
  onOpenProfileModal,
  onGoogleLogin,
  onGoogleLogout,
}) => {
  const [showDropdown, setShowDropdown] = useState(false);

  const photoURL = user?.photoURL;
  const displayName = user?.displayName || playerName || 'Jogador';
  const email = user?.email || 'Visitante';
  const verified = isVerifiedOfficialCreator(displayName, isOfficialCreator);

  const xpCurrent = (coins % 100) + 15;
  const xpTotal = 100;
  const xpPercent = Math.min(100, Math.round((xpCurrent / xpTotal) * 100));

  return (
    <div className="relative select-none">
      {/* Compact Interactive Header Card — strictly Avatar, Nickname, Level, Builder Coins */}
      <div
        onClick={onOpenProfileModal}
        className="flex items-center gap-2.5 sm:gap-3 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-2xl bg-slate-900/90 border border-slate-700/80 hover:border-cyan-400/60 shadow-lg transition-all duration-200 cursor-pointer group backdrop-blur-md"
      >
        <div className="relative">
          {photoURL ? (
            <img
              src={photoURL}
              alt={displayName}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl object-cover border-2 border-cyan-400/80 shadow-md"
            />
          ) : (
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-cyan-600 to-indigo-700 border-2 border-cyan-400/80 flex items-center justify-center text-white font-black text-sm shadow-md">
              {displayName.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="absolute -bottom-1 -right-1 px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[9px] font-black leading-none border border-slate-900 shadow tabular-nums">
            {playerLevel}
          </div>
        </div>

        <div className="flex flex-col text-left">
          <div className="flex items-center gap-1.5 leading-none">
            <span className="text-xs sm:text-sm font-black text-white group-hover:text-cyan-300 transition-colors line-clamp-1 max-w-[120px] sm:max-w-[140px]">
              {displayName}
            </span>
            {verified && <CommunityCreatorBadge size="xs" verified={true} creatorName={displayName} />}
          </div>

          <div className="flex items-center gap-2 mt-1">
            <span className="text-[10px] text-amber-400 font-bold font-mono tabular-nums">
              Nv. {playerLevel}
            </span>
            <div className="w-14 sm:w-18 h-1.5 bg-slate-800 rounded-full overflow-hidden border border-slate-700/60">
              <div
                className="h-full bg-gradient-to-r from-cyan-400 to-blue-500 rounded-full transition-all duration-300"
                style={{ width: `${xpPercent}%` }}
              />
            </div>
          </div>
        </div>

        <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 font-mono text-xs font-black tabular-nums">
          <Coins className="w-3.5 h-3.5 text-amber-400" />
          <span>{coins.toLocaleString('pt-BR')}</span>
        </div>

        <div
          onClick={(e) => {
            e.stopPropagation();
            setShowDropdown(!showDropdown);
          }}
          className="p-1 text-slate-400 hover:text-white transition"
          title="Opções de conta"
        >
          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showDropdown ? 'rotate-180' : ''}`} />
        </div>
      </div>

      {showDropdown && (
        <div
          className="absolute right-0 top-full mt-2 w-56 rounded-2xl bg-slate-900 border border-slate-700/80 shadow-2xl p-2 z-50 text-white select-none"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="px-3 py-2 border-b border-slate-800 text-left">
            <div className="text-xs font-black text-white line-clamp-1">{displayName}</div>
            <div className="text-[10px] text-slate-400 line-clamp-1">{email}</div>
          </div>

          <button
            onClick={() => {
              setShowDropdown(false);
              onOpenProfileModal();
            }}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-slate-300 hover:text-white hover:bg-slate-800 rounded-xl transition cursor-pointer text-left mt-1"
          >
            <UserIcon className="w-4 h-4 text-cyan-400" />
            <span>Ver Perfil Completo</span>
          </button>

          {user ? (
            <button
              onClick={() => {
                setShowDropdown(false);
                onGoogleLogout?.();
              }}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-rose-400 hover:bg-rose-500/15 rounded-xl transition cursor-pointer text-left"
            >
              <LogOut className="w-4 h-4 text-rose-400" />
              <span>Sair da Conta Google</span>
            </button>
          ) : (
            <button
              onClick={() => {
                setShowDropdown(false);
                onGoogleLogin?.();
              }}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-amber-400 hover:bg-amber-500/15 rounded-xl transition cursor-pointer text-left"
            >
              <LogIn className="w-4 h-4 text-amber-400" />
              <span>Entrar com Google</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
