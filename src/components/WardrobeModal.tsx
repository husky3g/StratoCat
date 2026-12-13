import { useState } from 'react';
import {
  Cat,
  Check,
  Coins,
  Crown,
  Globe,
  Lock,
  Sparkles,
  X,
} from 'lucide-react';
import { CAT_ACCESSORIES, CAT_SKINS, WORLD_THEMES } from '../data/skins';
import type {
  AccessoryId,
  SkinId,
  UserProfile,
  WorldThemeId,
} from '../types/game';

type WardrobeTab = 'skins' | 'accessories' | 'worlds';

interface WardrobeModalProps {
  profile: UserProfile;
  previewSkinId: SkinId;
  previewAccessoryId: AccessoryId;
  previewWorldId: WorldThemeId;
  onPreviewSkin: (skinId: SkinId) => void;
  onUnlockSkin: (skinId: SkinId, price: number) => void;
  onEquipSkin: (skinId: SkinId) => void;
  onPreviewAccessory: (accessoryId: AccessoryId) => void;
  onUnlockAccessory: (accessoryId: AccessoryId, price: number) => void;
  onEquipAccessory: (accessoryId: AccessoryId) => void;
  onPreviewWorld: (worldId: WorldThemeId) => void;
  onUnlockWorld: (worldId: WorldThemeId, price: number) => void;
  onEquipWorld: (worldId: WorldThemeId) => void;
  onClose: () => void;
}

export function WardrobeModal({
  profile,
  previewSkinId,
  previewAccessoryId,
  previewWorldId,
  onPreviewSkin,
  onUnlockSkin,
  onEquipSkin,
  onPreviewAccessory,
  onUnlockAccessory,
  onEquipAccessory,
  onPreviewWorld,
  onUnlockWorld,
  onEquipWorld,
  onClose,
}: WardrobeModalProps) {
  const [activeTab, setActiveTab] = useState<WardrobeTab>('skins');

  const selectedSkin =
    CAT_SKINS.find((s) => s.id === previewSkinId) ?? CAT_SKINS[0];
  const selectedAccessory =
    CAT_ACCESSORIES.find((a) => a.id === previewAccessoryId) ??
    CAT_ACCESSORIES[0];
  const selectedWorld =
    WORLD_THEMES.find((w) => w.id === previewWorldId) ?? WORLD_THEMES[0];

  const isSkinUnlocked = profile.unlockedSkins.includes(selectedSkin.id);
  const isSkinEquipped = profile.selectedSkinId === selectedSkin.id;

  const isAccUnlocked = profile.unlockedAccessories.includes(
    selectedAccessory.id,
  );
  const isAccEquipped = profile.selectedAccessoryId === selectedAccessory.id;

  const isWorldUnlocked = profile.unlockedWorlds.includes(selectedWorld.id);
  const isWorldEquipped = profile.selectedWorldId === selectedWorld.id;

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between">
      {/* Top Header */}
      <div className="pointer-events-auto safe-top px-4 pt-2">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          <div className="cute-card flex items-center gap-2.5 rounded-full px-4 py-2">
            <Sparkles className="h-5 w-5 text-pink-300 shrink-0" />
            <div>
              <h2 className="font-display text-base font-bold text-white leading-tight">
                Kitty Dress-Up & Worlds
              </h2>
              <p className="text-[11px] font-medium text-pink-100/80">
                Preview live on your 3D cat
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="cute-card flex h-11 items-center gap-1.5 rounded-full px-3.5">
              <Coins className="h-4 w-4 text-amber-300" />
              <span className="font-mono-tabular text-sm font-bold text-amber-200">
                {profile.coins.toLocaleString()}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close customization studio"
              className="cute-card flex h-11 w-11 items-center justify-center rounded-full text-white transition-transform active:scale-95"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Sheet: Round borderless tabs, buttons, and swatch chips */}
      <div className="pointer-events-auto safe-bottom px-4 pb-4">
        <div className="cute-card mx-auto max-w-2xl rounded-[2rem] p-4">
          {/* 3-Tab Pill Switcher */}
          <div className="mb-3 grid grid-cols-3 gap-2 rounded-full bg-black/25 p-1">
            <button
              type="button"
              onClick={() => setActiveTab('skins')}
              className={`flex h-10 items-center justify-center gap-1.5 rounded-full text-xs font-bold transition-colors ${
                activeTab === 'skins'
                  ? 'bg-pink-400 text-slate-950 shadow-md'
                  : 'text-pink-100/85'
              }`}
            >
              <Cat className="h-4 w-4" />
              <span>Fur ({profile.unlockedSkins.length}/{CAT_SKINS.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('accessories')}
              className={`flex h-10 items-center justify-center gap-1.5 rounded-full text-xs font-bold transition-colors ${
                activeTab === 'accessories'
                  ? 'bg-amber-400 text-slate-950 shadow-md'
                  : 'text-pink-100/85'
              }`}
            >
              <Crown className="h-4 w-4" />
              <span>
                Gear ({profile.unlockedAccessories.length}/{CAT_ACCESSORIES.length})
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('worlds')}
              className={`flex h-10 items-center justify-center gap-1.5 rounded-full text-xs font-bold transition-colors ${
                activeTab === 'worlds'
                  ? 'bg-sky-400 text-slate-950 shadow-md'
                  : 'text-pink-100/85'
              }`}
            >
              <Globe className="h-4 w-4" />
              <span>Worlds ({profile.unlockedWorlds.length}/{WORLD_THEMES.length})</span>
            </button>
          </div>

          {/* Active Item Details + Round Unlock / Equip Button */}
          {activeTab === 'skins' && (
            <>
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/10">
                <div className="min-w-0">
                  <h3 className="font-display text-base font-bold text-white truncate">
                    {selectedSkin.name}
                  </h3>
                  <p className="text-xs text-pink-100/80 truncate">
                    {!isSkinUnlocked && selectedSkin.secretUnlockHint
                      ? selectedSkin.secretUnlockHint
                      : selectedSkin.tagline}
                  </p>
                </div>

                {isSkinEquipped ? (
                  <span className="flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-emerald-400/20 px-4 text-xs font-bold text-emerald-200">
                    <Check className="h-4 w-4" />
                    <span>Equipped</span>
                  </span>
                ) : isSkinUnlocked ? (
                  <button
                    type="button"
                    onClick={() => onEquipSkin(selectedSkin.id)}
                    className="h-11 shrink-0 rounded-full bg-amber-400 px-5 text-xs font-bold text-slate-950 shadow-md transition-transform active:scale-95"
                  >
                    Equip Cat
                  </button>
                ) : selectedSkin.secretUnlockOnly ? (
                  <span className="flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-emerald-400/20 px-4 text-xs font-bold text-emerald-200">
                    <Lock className="h-3.5 w-3.5" />
                    <span>Past Pluto Secret</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={profile.coins < selectedSkin.price}
                    onClick={() =>
                      onUnlockSkin(selectedSkin.id, selectedSkin.price)
                    }
                    className={`flex h-11 shrink-0 items-center gap-1.5 rounded-full px-5 text-xs font-bold transition-transform active:scale-95 ${
                      profile.coins >= selectedSkin.price
                        ? 'bg-amber-400 text-slate-950 shadow-md'
                        : 'bg-white/10 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    <Coins className="h-3.5 w-3.5" />
                    <span>Unlock · {selectedSkin.price}</span>
                  </button>
                )}
              </div>

              <div className="mt-3 flex gap-2.5 overflow-x-auto pb-1">
                {CAT_SKINS.map((skin) => {
                  const owned = profile.unlockedSkins.includes(skin.id);
                  const equipped = profile.selectedSkinId === skin.id;
                  const previewing = previewSkinId === skin.id;

                  return (
                    <button
                      key={skin.id}
                      type="button"
                      onClick={() => onPreviewSkin(skin.id)}
                      className={`flex min-w-[114px] shrink-0 flex-col items-center rounded-3xl p-3 text-center transition-colors ${
                        previewing
                          ? 'bg-pink-400/25 shadow-inner'
                          : 'bg-white/8 hover:bg-white/14'
                      }`}
                    >
                      <div className="relative flex items-center justify-center">
                        <span
                          className="h-9 w-9 rounded-full shadow-md"
                          style={{
                            background: `linear-gradient(135deg, ${skin.furPrimary}, ${skin.furSecondary})`,
                          }}
                        />
                        {equipped ? (
                          <span className="absolute -right-1.5 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-400 text-slate-950">
                            <Check className="h-2.5 w-2.5 stroke-[3]" />
                          </span>
                        ) : !owned ? (
                          <span className="absolute -right-1.5 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-slate-900/90 text-pink-200">
                            <Lock className="h-2.5 w-2.5" />
                          </span>
                        ) : null}
                      </div>
                      <span className="mt-2 w-full truncate text-xs font-bold text-white">
                        {skin.name}
                      </span>
                      <span className="mt-0.5 font-mono-tabular text-[11px] text-pink-200/75">
                        {owned
                          ? equipped
                            ? 'Active'
                            : 'Owned'
                          : skin.secretUnlockOnly
                            ? 'Secret!'
                            : `${skin.price} coins`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {activeTab === 'accessories' && (
            <>
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/10">
                <div className="min-w-0">
                  <h3 className="font-display text-base font-bold text-white truncate">
                    {selectedAccessory.name}
                  </h3>
                  <p className="text-xs text-pink-100/80 truncate">
                    {selectedAccessory.tagline}
                  </p>
                </div>

                {isAccEquipped ? (
                  <span className="flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-emerald-400/20 px-4 text-xs font-bold text-emerald-200">
                    <Check className="h-4 w-4" />
                    <span>Wearing</span>
                  </span>
                ) : isAccUnlocked ? (
                  <button
                    type="button"
                    onClick={() => onEquipAccessory(selectedAccessory.id)}
                    className="h-11 shrink-0 rounded-full bg-amber-400 px-5 text-xs font-bold text-slate-950 shadow-md transition-transform active:scale-95"
                  >
                    Put On!
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={profile.coins < selectedAccessory.price}
                    onClick={() =>
                      onUnlockAccessory(
                        selectedAccessory.id,
                        selectedAccessory.price,
                      )
                    }
                    className={`flex h-11 shrink-0 items-center gap-1.5 rounded-full px-5 text-xs font-bold transition-transform active:scale-95 ${
                      profile.coins >= selectedAccessory.price
                        ? 'bg-amber-400 text-slate-950 shadow-md'
                        : 'bg-white/10 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    <Coins className="h-3.5 w-3.5" />
                    <span>Unlock · {selectedAccessory.price}</span>
                  </button>
                )}
              </div>

              <div className="mt-3 flex gap-2.5 overflow-x-auto pb-1">
                {CAT_ACCESSORIES.map((acc) => {
                  const owned = profile.unlockedAccessories.includes(acc.id);
                  const equipped = profile.selectedAccessoryId === acc.id;
                  const previewing = previewAccessoryId === acc.id;

                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => onPreviewAccessory(acc.id)}
                      className={`flex min-w-[118px] shrink-0 flex-col items-center rounded-3xl p-3 text-center transition-colors ${
                        previewing
                          ? 'bg-amber-400/25 shadow-inner'
                          : 'bg-white/8 hover:bg-white/14'
                      }`}
                    >
                      <div className="relative flex items-center justify-center">
                        <span
                          className="h-9 w-9 rounded-full shadow-md"
                          style={{ backgroundColor: acc.swatchColor }}
                        />
                        {equipped ? (
                          <span className="absolute -right-1.5 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-400 text-slate-950">
                            <Check className="h-2.5 w-2.5 stroke-[3]" />
                          </span>
                        ) : !owned ? (
                          <span className="absolute -right-1.5 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-slate-900/90 text-pink-200">
                            <Lock className="h-2.5 w-2.5" />
                          </span>
                        ) : null}
                      </div>
                      <span className="mt-2 w-full truncate text-xs font-bold text-white">
                        {acc.name}
                      </span>
                      <span className="mt-0.5 font-mono-tabular text-[11px] text-pink-200/75">
                        {owned
                          ? equipped
                            ? 'Wearing'
                            : 'Owned'
                          : `${acc.price} coins`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {activeTab === 'worlds' && (
            <>
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/10">
                <div className="min-w-0">
                  <h3 className="font-display text-base font-bold text-white truncate">
                    {selectedWorld.name}
                  </h3>
                  <p className="text-xs text-pink-100/80 truncate">
                    {selectedWorld.tagline}
                  </p>
                </div>

                {isWorldEquipped ? (
                  <span className="flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-emerald-400/20 px-4 text-xs font-bold text-emerald-200">
                    <Check className="h-4 w-4" />
                    <span>Active World</span>
                  </span>
                ) : isWorldUnlocked ? (
                  <button
                    type="button"
                    onClick={() => onEquipWorld(selectedWorld.id)}
                    className="h-11 shrink-0 rounded-full bg-sky-400 px-5 text-xs font-bold text-slate-950 shadow-md transition-transform active:scale-95"
                  >
                    Visit World
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={profile.coins < selectedWorld.price}
                    onClick={() =>
                      onUnlockWorld(selectedWorld.id, selectedWorld.price)
                    }
                    className={`flex h-11 shrink-0 items-center gap-1.5 rounded-full px-5 text-xs font-bold transition-transform active:scale-95 ${
                      profile.coins >= selectedWorld.price
                        ? 'bg-amber-400 text-slate-950 shadow-md'
                        : 'bg-white/10 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    <Coins className="h-3.5 w-3.5" />
                    <span>Unlock · {selectedWorld.price}</span>
                  </button>
                )}
              </div>

              <div className="mt-3 flex gap-2.5 overflow-x-auto pb-1">
                {WORLD_THEMES.map((world) => {
                  const owned = profile.unlockedWorlds.includes(world.id);
                  const equipped = profile.selectedWorldId === world.id;
                  const previewing = previewWorldId === world.id;

                  return (
                    <button
                      key={world.id}
                      type="button"
                      onClick={() => onPreviewWorld(world.id)}
                      className={`flex min-w-[126px] shrink-0 flex-col items-center rounded-3xl p-3 text-center transition-colors ${
                        previewing
                          ? 'bg-sky-400/25 shadow-inner'
                          : 'bg-white/8 hover:bg-white/14'
                      }`}
                    >
                      <div className="relative flex items-center justify-center">
                        <span
                          className="h-9 w-12 rounded-full shadow-md"
                          style={{
                            background: `linear-gradient(180deg, ${world.skyTop}, ${world.groundColor})`,
                          }}
                        />
                        {equipped ? (
                          <span className="absolute -right-1.5 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-400 text-slate-950">
                            <Check className="h-2.5 w-2.5 stroke-[3]" />
                          </span>
                        ) : !owned ? (
                          <span className="absolute -right-1.5 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-slate-900/90 text-pink-200">
                            <Lock className="h-2.5 w-2.5" />
                          </span>
                        ) : null}
                      </div>
                      <span className="mt-2 w-full truncate text-xs font-bold text-white">
                        {world.name}
                      </span>
                      <span className="mt-0.5 font-mono-tabular text-[11px] text-pink-200/75">
                        {owned
                          ? equipped
                            ? 'Active'
                            : 'Owned'
                          : `${world.price} coins`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
