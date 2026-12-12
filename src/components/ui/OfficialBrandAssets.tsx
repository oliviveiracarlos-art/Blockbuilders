/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

/**
 * Official BLOCKBUILDERS verbatim visual assets.
 * Rendered strictly as proportional <img> elements without color filters,
 * distortion, cropping, or AI alteration.
 */
export const OFFICIAL_BRAND_ASSETS = {
  logo: '/assets/aistudio/file_00000000ca44820e807ba71bbc7e00d6_62878f8f.png',
  logoCutout: '/assets/home/blockbuilders_logo_cutout.png',
  creatorSeal: '/assets/aistudio/file_0000000086a8820ea8f98eea3c788ae5_0011ea73.png',
  calendar: '/assets/aistudio/file_0000000036ac820e877ca9ee5666aab0_68b4c459.png',
  clock: '/assets/aistudio/file_000000008448820ea1b745339decb727_beb202ef.png',
} as const;

const OFFICIAL_VERIFIED_CREATORS = new Set([
  'blockbuilders studios',
  'climbies studios',
  'gladiator_dev',
  'tycoonmaster br',
  'blockbuilders oficial',
]);

/**
 * Checks whether a creator or user genuinely holds Official Verified Creator status.
 * Unverified guests or standard players strictly return false.
 */
export function isVerifiedOfficialCreator(
  creatorName?: string | null,
  explicitVerified?: boolean
): boolean {
  if (explicitVerified === true) return true;
  if (explicitVerified === false) return false;
  if (!creatorName) return false;
  return OFFICIAL_VERIFIED_CREATORS.has(creatorName.trim().toLowerCase());
}

interface OfficialBrandLogoProps {
  className?: string;
  onClick?: () => void;
}

export const OfficialBrandLogo: React.FC<OfficialBrandLogoProps> = ({
  className = '',
  onClick,
}) => {
  return (
    <img
      src={OFFICIAL_BRAND_ASSETS.logoCutout}
      alt="BLOCKBUILDERS"
      onClick={onClick}
      draggable={false}
      className={`object-contain select-none ${className}`}
    />
  );
};

interface OfficialCreatorSealProps {
  verified?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  onClick?: (e: React.MouseEvent) => void;
  title?: string;
}

export const OfficialCreatorSeal: React.FC<OfficialCreatorSealProps> = ({
  verified = false,
  size = 'sm',
  className = '',
  onClick,
  title = 'Criador Oficial BLOCKBUILDERS',
}) => {
  if (!verified) return null;

  const sizeClass = {
    xs: 'w-5 h-5',
    sm: 'w-6 h-6',
    md: 'w-8 h-8',
    lg: 'w-12 h-12',
    xl: 'w-24 h-24',
  }[size];

  return (
    <img
      src={OFFICIAL_BRAND_ASSETS.creatorSeal}
      alt="Selo Criador Oficial BLOCK BUILDERS"
      title={title}
      onClick={onClick}
      draggable={false}
      className={`${sizeClass} object-contain shrink-0 select-none ${
        onClick ? 'cursor-pointer transition-transform duration-150 hover:scale-105 active:scale-95' : ''
      } ${className}`}
    />
  );
};
