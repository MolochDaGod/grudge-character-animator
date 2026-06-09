import React from "react";

/* ============================================================================
 * CraftPix RPG/MMO UI kit primitives.
 * Textures live in public/assets/ui (served under the artifact base path).
 * We apply nine-slice frames via inline `border-image` so the base path is
 * always correct (grudge-game is served from /game/, not root).
 * ========================================================================== */

export const UI_BASE = `${import.meta.env.BASE_URL}assets/ui`;
export const tex = (p: string) => `${UI_BASE}/${p}`;

/** Nine-slice border-image style for square 128px frame sprites. */
export function frame(
  src: string,
  opts?: { slice?: number; width?: number },
): React.CSSProperties {
  const slice = opts?.slice ?? 40;
  const width = opts?.width ?? 28;
  return {
    borderStyle: "solid",
    borderWidth: width,
    borderImageSource: `url("${src}")`,
    borderImageSlice: `${slice} fill`,
    borderImageRepeat: "stretch",
  };
}

/* --- Generic nine-slice frame box ----------------------------------------- */
export function KitFrame({
  src,
  slice,
  width,
  className = "",
  style,
  children,
}: {
  src: string;
  slice?: number;
  width?: number;
  className?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}) {
  return (
    <div className={className} style={{ ...frame(src, { slice, width }), ...style }}>
      {children}
    </div>
  );
}

/* --- Window / Modal panel with header + optional close -------------------- */
export function ModalPanel({
  title,
  onClose,
  className = "",
  style,
  bodyClassName = "",
  headerRight,
  children,
}: {
  title?: React.ReactNode;
  onClose?: () => void;
  className?: string;
  style?: React.CSSProperties;
  bodyClassName?: string;
  headerRight?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div
      className={`relative ${className}`}
      style={{ ...frame(tex("Window/Window_Background.png"), { slice: 26, width: 22 }), ...style }}
    >
      {title !== undefined && (
        <div className="relative -mt-1 mb-3 flex items-center justify-center">
          <div
            className="flex h-9 min-w-[60%] items-center justify-center px-8"
            style={{
              backgroundImage: `url("${tex("Window/Window_Header_Background.png")}")`,
              backgroundSize: "100% 100%",
              backgroundRepeat: "no-repeat",
            }}
          >
            <span className="font-serif text-sm font-bold uppercase tracking-[0.25em] text-amber-200/90 drop-shadow">
              {title}
            </span>
          </div>
        </div>
      )}
      {headerRight}
      {onClose && (
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute right-1.5 top-1.5 h-7 w-7 bg-contain bg-center bg-no-repeat opacity-80 transition hover:opacity-100"
          style={{ backgroundImage: `url("${tex("Window/Window_CloseBtn_Background.png")}")` }}
        />
      )}
      <div className={bodyClassName}>{children}</div>
    </div>
  );
}

/* --- Slot (square sprite background; icon + overlays) ---------------------- */
export type SlotVariant = "action" | "inventory" | "spell" | "talent" | "equip";

const SLOT_BG: Record<SlotVariant, string> = {
  action: "Action_Bar/Slots/ActionBar_Slot_Background.png",
  inventory: "Inventory/Inventory_Slot_Background.png",
  spell: "Spell_Book/Slots/Spells/SpellBook_Spell_Slot_Background.png",
  talent: "Spell_Book/Slots/Talents/SpellBook_Talent_Slot_Background.png",
  equip: "Character_Window/Slots/CharacterWindow_Slot_Head.png",
};

export const RARITY = {
  common: "#9aa0a6",
  uncommon: "#4ade80",
  rare: "#60a5fa",
  epic: "#c084fc",
  legendary: "#fb923c",
} as const;
export type Rarity = keyof typeof RARITY;

export function Slot({
  variant = "action",
  size = 56,
  icon,
  bgSrc,
  rarity,
  label,
  cooldown,
  cornerText,
  glow,
  selected,
  onClick,
  title,
  className = "",
  children,
}: {
  variant?: SlotVariant;
  size?: number;
  icon?: string;
  bgSrc?: string;
  rarity?: Rarity;
  label?: React.ReactNode;
  cooldown?: number; // 0..1 fraction remaining (covers from top)
  cornerText?: React.ReactNode;
  glow?: boolean;
  selected?: boolean;
  onClick?: () => void;
  title?: string;
  className?: string;
  children?: React.ReactNode;
}) {
  const bg = bgSrc ?? SLOT_BG[variant];
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={`group relative flex items-center justify-center ${className}`}
      style={{
        width: size,
        height: size,
        backgroundImage: `url("${tex(bg)}")`,
        backgroundSize: "100% 100%",
        backgroundRepeat: "no-repeat",
        filter: glow ? "drop-shadow(0 0 8px rgba(251,146,60,0.65))" : undefined,
      }}
    >
      {icon ? (
        <img
          src={icon}
          alt=""
          className="pointer-events-none select-none"
          style={{ width: "74%", height: "74%", objectFit: "contain" }}
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
        />
      ) : (
        children
      )}
      {rarity && (
        <span
          className="pointer-events-none absolute inset-[12%] rounded-sm"
          style={{ boxShadow: `inset 0 0 0 2px ${RARITY[rarity]}, 0 0 8px ${RARITY[rarity]}66` }}
        />
      )}
      {typeof cooldown === "number" && cooldown > 0 && (
        <span
          className="pointer-events-none absolute inset-[10%] overflow-hidden rounded-sm"
          aria-hidden
        >
          <span
            className="absolute left-0 top-0 w-full bg-black/65"
            style={{ height: `${Math.min(1, Math.max(0, cooldown)) * 100}%` }}
          />
        </span>
      )}
      {selected && (
        <span
          className="pointer-events-none absolute inset-[8%] rounded-sm bg-contain bg-center bg-no-repeat"
          style={{ backgroundImage: `url("${tex("Action_Bar/Slots/ActionBar_Slot_Hover.png")}")` }}
        />
      )}
      <span
        className="pointer-events-none absolute inset-[8%] rounded-sm bg-contain bg-center bg-no-repeat opacity-0 transition group-hover:opacity-100"
        style={{ backgroundImage: `url("${tex("Action_Bar/Slots/ActionBar_Slot_Hover.png")}")` }}
      />
      {cornerText !== undefined && (
        <span className="pointer-events-none absolute bottom-0.5 right-1 text-[10px] font-bold text-amber-100 drop-shadow">
          {cornerText}
        </span>
      )}
      {label !== undefined && (
        <span className="pointer-events-none absolute -bottom-0.5 left-1/2 -translate-x-1/2 text-[9px] uppercase tracking-wide text-muted-foreground">
          {label}
        </span>
      )}
    </button>
  );
}

/* --- Equipment slot (uses the specific slot art per gear type) ------------- */
export const EQUIP_SLOT_TEX: Record<string, string> = {
  Head: "CharacterWindow_Slot_Head.png",
  Shoulders: "CharacterWindow_Slot_Shoulders.png",
  Chest: "CharacterWindow_Slot_Chest.png",
  Shirt: "CharacterWindow_Slot_Shirt.png",
  Gloves: "CharacterWindow_Slot_Gloves.png",
  Bracers: "CharacterWindow_Slot_Bracers.png",
  Belt: "CharacterWindow_Slot_Belt.png",
  Pants: "CharacterWindow_Slot_Pants.png",
  Boots: "CharacterWindow_Slot_Boots.png",
  Necklace: "CharacterWindow_Slot_Necklace.png",
  Finger: "CharacterWindow_Slot_Finger.png",
  Trinket: "CharacterWindow_Slot_Trinket.png",
  Weapon: "CharacterWindow_Slot_Weapon.png",
  Shield: "CharacterWindow_Slot_Shield.png",
};

export function EquipSlot({
  type,
  size = 52,
  icon,
  rarity,
  onClick,
}: {
  type: keyof typeof EQUIP_SLOT_TEX;
  size?: number;
  icon?: string;
  rarity?: Rarity;
  onClick?: () => void;
}) {
  return (
    <Slot
      variant="equip"
      bgSrc={`Character_Window/Slots/${EQUIP_SLOT_TEX[type]}`}
      size={size}
      icon={icon}
      rarity={rarity}
      title={type}
      onClick={onClick}
    />
  );
}

/* --- Orb / globe (hp / mana) ---------------------------------------------- */
export function Globe({
  kind = "red",
  value,
  size = 96,
  text,
}: {
  kind?: "red" | "blue";
  value: number; // 0..1
  size?: number;
  text?: React.ReactNode;
}) {
  const h = size * (308 / 324);
  const pct = Math.min(1, Math.max(0, value)) * 100;
  const fill = kind === "red" ? "ActionBar_Globe_Fill_Red.png" : "ActionBar_Globe_Fill_Blue.png";
  return (
    <div className="relative" style={{ width: size, height: h }}>
      <img
        src={tex("Action_Bar/Globes/ActionBar_Globe_Background.png")}
        alt=""
        className="absolute inset-0 h-full w-full"
      />
      <div className="absolute overflow-hidden rounded-full" style={{ inset: "8%" }}>
        <img
          src={tex(`Action_Bar/Globes/${fill}`)}
          alt=""
          className="absolute bottom-0 left-0 w-full"
          style={{ height: `${pct}%`, objectFit: "cover", objectPosition: "bottom" }}
        />
      </div>
      {text !== undefined && (
        <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
          {text}
        </span>
      )}
    </div>
  );
}

/* --- Horizontal resource bar (hp/mana/cast) ------------------------------- */
export function ResourceBar({
  value,
  color = "linear-gradient(180deg,#ef5350,#b71c1c)",
  height = 16,
  className = "",
  label,
}: {
  value: number; // 0..1
  color?: string;
  height?: number;
  className?: string;
  label?: React.ReactNode;
}) {
  const pct = Math.min(1, Math.max(0, value)) * 100;
  return (
    <div
      className={`relative overflow-hidden rounded-sm ring-1 ring-black/60 ${className}`}
      style={{ height, background: "rgba(0,0,0,0.55)" }}
    >
      <div className="h-full" style={{ width: `${pct}%`, background: color }} />
      <div
        className="pointer-events-none absolute inset-0"
        style={{ boxShadow: "inset 0 1px 0 rgba(255,255,255,0.15), inset 0 -2px 4px rgba(0,0,0,0.5)" }}
      />
      {label !== undefined && (
        <span className="absolute inset-0 flex items-center justify-center text-[10px] font-semibold text-white/90 drop-shadow">
          {label}
        </span>
      )}
    </div>
  );
}

/* --- Textured rectangular button ------------------------------------------ */
export function KitButton({
  children,
  onClick,
  size = "md",
  tone = "yellow",
  disabled,
  className = "",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  size?: "md" | "lg";
  tone?: "yellow" | "green" | "red";
  disabled?: boolean;
  className?: string;
}) {
  const bg =
    size === "lg"
      ? tone === "green"
        ? "Buttons/Rectangular/Large/Button_RL_Background_Green.png"
        : "Buttons/Rectangular/Large/Button_RL_Background_Yellow.png"
      : "Buttons/Rectangular/Medium/Button_RM_Background.png";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`font-serif font-bold uppercase tracking-wider text-amber-50 transition active:translate-y-px disabled:opacity-40 ${
        size === "lg" ? "px-8 py-2.5 text-sm" : "px-5 py-1.5 text-xs"
      } ${className}`}
      style={{
        ...frame(tex(bg), { slice: 34, width: size === "lg" ? 18 : 14 }),
        textShadow: "0 1px 2px rgba(0,0,0,0.8)",
      }}
    >
      {children}
    </button>
  );
}

/* --- Tabs ----------------------------------------------------------------- */
export function KitTabs<T extends string>({
  tabs,
  active,
  onChange,
  className = "",
}: {
  tabs: { id: T; label: string }[];
  active: T;
  onChange: (id: T) => void;
  className?: string;
}) {
  return (
    <div className={`flex items-center justify-center gap-1 ${className}`}>
      {tabs.map((t) => (
        <button
          key={t.id}
          onClick={() => onChange(t.id)}
          className={`px-4 py-1 text-xs font-semibold uppercase tracking-wider transition ${
            active === t.id
              ? "text-amber-200"
              : "text-muted-foreground hover:text-amber-100/80"
          }`}
          style={{
            backgroundImage: `url("${tex(
              active === t.id
                ? "Spell_Book/Tabs/SpellBook_Tab_Background_Active.png"
                : "Spell_Book/Tabs/SpellBook_Tab_Background.png",
            )}")`,
            backgroundSize: "100% 100%",
            backgroundRepeat: "no-repeat",
          }}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

/* --- Tooltip surface ------------------------------------------------------ */
export function KitTooltip({
  className = "",
  style,
  children,
}: {
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`p-3 text-xs ${className}`}
      style={{ ...frame(tex("Tooltip/Tooltip_Background.png"), { slice: 36, width: 20 }), ...style }}
    >
      {children}
    </div>
  );
}

/* --- Shared class skill-icon resolver ------------------------------------- */
export const KIT_ICONS = {
  fireball: tex("Icons_128x128/Icon_Fireball_128.png"),
  sword: tex("Icons_128x128/Icon_Sword_128.png"),
  shield: tex("Icons_128x128/Icon_Shield_128.png"),
  arrows: tex("Icons_128x128/Icon_Arrows_128.png"),
  leafs: tex("Icons_128x128/Icon_Leafs_128.png"),
  deathkiss: tex("Icons_128x128/Icon_Deathkiss_128.png"),
} as const;
export const KIT_ICON_LIST = Object.values(KIT_ICONS);
export function iconForIndex(i: number) {
  return KIT_ICON_LIST[i % KIT_ICON_LIST.length];
}
