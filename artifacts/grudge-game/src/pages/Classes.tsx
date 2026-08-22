import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import {
  ArrowLeft,
  Swords,
  Lock,
  Shuffle,
  RotateCcw,
  Circle,
  Gamepad2,
  X,
} from "lucide-react";
import type { RaceId } from "@workspace/character-kit";
import { usePanelStore } from "@/state/panelStore";
import { useCharacterTruthStore } from "@/state/characterTruthStore";
import { classEmblem } from "@/lib/emblems";
import {
  CLASSES,
  RACES,
  PANEL_BG,
  iconFor,
  type ClassId,
  type SkillDef,
  type TierDef,
} from "./classSelectorData";
import "@/styles/classSelector.css";
import { ClassSelectIsland } from "./classSelect/ClassSelectIsland";

const KEY = "gw-selector-v3";
const CLASS_KEYS = Object.keys(CLASSES) as ClassId[];
const RACE_KEYS = Object.keys(RACES);

// The class selector uses its own short race keys; the 3D world (panelStore)
// uses the character-kit RaceId. Map them so "Play in World" loads the matching
// race model. Keys not in this map (none today) fall back to the world's
// current race rather than guessing.
const SELECTOR_RACE_TO_WORLD: Record<string, RaceId> = {
  elf: "high-elves",
  human: "western-kingdoms",
  dwarf: "dwarves",
  orc: "orcs",
  barbarian: "barbarians",
  undead: "undead",
};

const CREST: Record<ClassId, string> = {
  mage: classEmblem("mage"),
  priest: classEmblem("mage"),
  warrior: classEmblem("warrior"),
  raider: classEmblem("warrior"),
  ranger: classEmblem("ranger"),
  thief: classEmblem("ranger"),
  worge: classEmblem("worge"),
  verduror: classEmblem("mage"),
};

interface SelState {
  race: string | null;
  cls: ClassId | null;
  picks: Record<string, Record<number, string[]>>;
}

const PARTICLE_COLORS = ["#fff", "#f6c945", "#6aa9ff", "#c792ff", "#6bdc8b"];

function loadState(): SelState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SelState>;
      return {
        race: parsed.race ?? null,
        cls: (parsed.cls as ClassId) ?? null,
        picks: parsed.picks ?? {},
      };
    }
  } catch {
    /* ignore */
  }
  return { race: null, cls: null, picks: {} };
}

interface TipState {
  show: boolean;
  x: number;
  y: number;
  cls: ClassId | null;
  skill: SkillDef | null;
  tier: TierDef | null;
}

export default function Classes() {
  const [, setLocation] = useLocation();
  const setRace = usePanelStore((s) => s.setRace);
  const setRaceAndCreate = useCharacterTruthStore((s) => s.setRaceAndCreate);
  const [state, setState] = useState<SelState>(loadState);
  const [tip, setTip] = useState<TipState>({ show: false, x: 0, y: 0, cls: null, skill: null, tier: null });
  const [toast, setToast] = useState<{ show: boolean; text: string }>({ show: false, text: "Build Locked" });
  const [curtain, setCurtain] = useState(false);
  const toastTimer = useRef<number | null>(null);
  const curtainTimer = useRef<number | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* ignore */
    }
  }, [state]);

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
      if (curtainTimer.current) window.clearTimeout(curtainTimer.current);
    };
  }, []);

  const particles = useMemo(
    () =>
      Array.from({ length: 70 }, () => {
        const size = Math.random() * 2.4 + 0.8;
        const color = PARTICLE_COLORS[Math.floor(Math.random() * PARTICLE_COLORS.length)];
        return {
          left: `${Math.random() * 100}%`,
          animationDuration: `${12 + Math.random() * 22}s`,
          animationDelay: `${-Math.random() * 30}s`,
          width: `${size}px`,
          height: `${size}px`,
          background: color,
          color,
          boxShadow: `0 0 ${6 + Math.random() * 10}px currentColor`,
        } as React.CSSProperties;
      }),
    [],
  );

  const selectRace = useCallback(
    (k: string) => {
      setState((s) => {
        const nextRace = s.race === k ? null : k;
        if (nextRace) {
          const worldRace = SELECTOR_RACE_TO_WORLD[nextRace];
          if (worldRace) {
            setRace(worldRace);
            void setRaceAndCreate(worldRace);
          }
        }
        return { ...s, race: nextRace };
      });
    },
    [setRace, setRaceAndCreate],
  );

  const selectClass = useCallback((k: ClassId) => {
    setState((s) => ({
      ...s,
      cls: k,
      picks: { ...s.picks, [k]: s.picks[k] ?? {} },
    }));
  }, []);

  const isPicked = useCallback(
    (k: ClassId, lvl: number, name: string, auto?: boolean) => {
      if (auto) return true;
      return (state.picks[k]?.[lvl] ?? []).includes(name);
    },
    [state.picks],
  );

  const togglePick = useCallback((k: ClassId, lvl: number, name: string, picks: number) => {
    setState((s) => {
      const clsPicks = { ...(s.picks[k] ?? {}) };
      let arr = [...(clsPicks[lvl] ?? [])];
      if (arr.includes(name)) {
        arr = arr.filter((x) => x !== name);
      } else {
        arr.push(name);
        while (arr.length > picks) arr.shift();
      }
      clsPicks[lvl] = arr;
      return { ...s, picks: { ...s.picks, [k]: clsPicks } };
    });
  }, []);

  const randomize = useCallback(() => {
    setState((s) => {
      if (!s.cls) return s;
      const c = CLASSES[s.cls];
      const next: Record<number, string[]> = {};
      c.tiers.forEach((t) => {
        if (t.auto) {
          next[t.lvl] = [t.skills[0].n];
          return;
        }
        const picks = t.picks ?? 1;
        const pool = [...t.skills]
          .sort(() => Math.random() - 0.5)
          .slice(0, picks)
          .map((sk) => sk.n);
        next[t.lvl] = pool;
      });
      return { ...s, picks: { ...s.picks, [s.cls]: next } };
    });
  }, []);

  const reset = useCallback(() => {
    if (!window.confirm("Reset race, class, and all selections?")) return;
    setState({ race: null, cls: null, picks: {} });
  }, []);

  const lockBuild = useCallback(() => {
    if (!state.cls) return;
    setCurtain(true);
    if (curtainTimer.current) window.clearTimeout(curtainTimer.current);
    curtainTimer.current = window.setTimeout(() => setCurtain(false), 900);

    const raceName = state.race && RACES[state.race] ? `${RACES[state.race].name} ` : "";
    // Persistent confirm card (no auto-hide) so the player can choose to jump
    // straight into the 3D world with this exact build.
    setToast({ show: true, text: `${raceName}${CLASSES[state.cls].name} Build Locked` });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
  }, [state.cls, state.race]);

  const dismissToast = useCallback(() => setToast((t) => ({ ...t, show: false })), []);

  // Push the locked build into the shared world loadout (panelStore) and jump to
  // the live 3D world. Race is optional in the selector; only override the
  // world's race when one is chosen here (and maps to a real race model).
  // Jump to the 3D world with the locked race in canonical Grudge6 unarmed form.
  // Class build stays in the selector for skills — starter appearance stays unarmed
  // until the player equips gear from inventory/truth.
  const playInWorld = useCallback(() => {
    if (!state.cls) return;
    const worldRace = state.race ? SELECTOR_RACE_TO_WORLD[state.race] : undefined;
    if (worldRace) setRace(worldRace);
    setToast((t) => ({ ...t, show: false }));
    setLocation("/world");
  }, [state.cls, state.race, setRace, setLocation]);

  const showTip = useCallback(
    (e: React.MouseEvent, cls: ClassId, skill: SkillDef, tier: TierDef) => {
      const pad = 14;
      let x = e.clientX + pad;
      let y = e.clientY + pad;
      if (x + 300 > window.innerWidth) x = e.clientX - 300 - pad;
      if (y + 200 > window.innerHeight) y = e.clientY - 200 - pad;
      setTip({ show: true, x, y, cls, skill, tier });
    },
    [],
  );
  const hideTip = useCallback(() => setTip((t) => ({ ...t, show: false })), []);

  const cls = state.cls;
  const c = cls ? CLASSES[cls] : null;
  const race = state.race ? RACES[state.race] : null;

  const need = c ? c.tiers.filter((t) => !t.auto).reduce((a, t) => a + (t.picks ?? 1), 0) : 0;
  const got = c
    ? c.tiers.filter((t) => !t.auto).reduce((a, t) => a + (state.picks[cls!]?.[t.lvl]?.length ?? 0), 0)
    : 0;
  const pct = need ? Math.min(100, (got / need) * 100) : 0;

  return (
    <div className="gw-sel">
      {/* animated background */}
      <div className="stage">
        <ClassSelectIsland />
        {CLASS_KEYS.map((k) => (
          <div
            key={k}
            className={`bg${cls === k ? " active" : ""}`}
            style={{ backgroundImage: `url('${CLASSES[k].hero}')` }}
          />
        ))}
        <div className="sheen" />
        <div className="particles">
          {particles.map((p, i) => (
            <span key={i} style={{ ...p, bottom: "-10px" }} />
          ))}
        </div>
      </div>

      <div className="shell">
        <div className="topbar">
          <div className="brand">
            GRUDGE WARLORDS
            <small>RACE · CLASS · SKILL CODEX</small>
          </div>
          <Link href="/" className="backlink">
            <ArrowLeft size={14} /> Codex
          </Link>
          <div className="crumbs">
            Distribution · <b>0</b>·1·5·10·15·20
          </div>
        </div>

        {/* races */}
        <div className="racepicker">
          {RACE_KEYS.map((k) => {
            const r = RACES[k];
            return (
              <div
                key={k}
                className={`race${state.race === k ? " active" : ""}`}
                title={`${r.name} — ${r.blurb}`}
                onClick={() => selectRace(k)}
                data-testid={`race-${k}`}
              >
                <div className="portrait" style={{ backgroundImage: `url('${r.img}')` }} />
                <div className="label">{r.name}</div>
              </div>
            );
          })}
        </div>

        {/* classes */}
        <div className="classpicker">
          {CLASS_KEYS.map((k) => {
            const cc = CLASSES[k];
            const crestSrc = CREST[k];
            return (
              <div
                key={k}
                className={`cls${cls === k ? " active" : ""}`}
                data-k={k}
                onClick={() => selectClass(k)}
                data-testid={`class-${k}`}
              >
                <div className="cover" style={{ backgroundImage: `url('${crestSrc}')` }} />
                <div className="head">
                  <div className="crest">
                    <img src={crestSrc} alt={`${cc.name} emblem`} />
                  </div>
                  <div>
                    <h3>{cc.name}</h3>
                    <div className="role">{cc.role}</div>
                  </div>
                </div>
                <p>{cc.desc}</p>
              </div>
            );
          })}
        </div>

        {/* main grid */}
        <div className="main">
          <section className="board">
            <div className="board-head">
              <h2>{c ? c.name : "Choose your Class"}</h2>
              <span className="tag">{c ? c.role : "—"}</span>
            </div>

            <div className="progress">
              <div className="fill" style={{ width: `${pct}%` }} />
              <div className="ticks">
                <span>0</span>
                <span>1</span>
                <span>5</span>
                <span>10</span>
                <span>15</span>
                <span>20</span>
              </div>
            </div>

            <div className="tree" data-k={cls ?? ""}>
              {!c ? (
                <div className="empty">
                  <div className="empty-title">
                    <Swords size={18} /> Select a Class
                  </div>
                  Choose from Mage, Warrior, Ranger, or Worge above to view its skill tree.
                </div>
              ) : (
                c.tiers.map((t) => {
                  const picks = t.picks ?? 1;
                  return (
                    <div key={t.lvl} className={`tier${t.auto ? " auto" : ""}`}>
                      <div className="tier-label">
                        <b>Lv {t.lvl}</b>
                        {t.label}
                        <div className="pickhint">{t.hint}</div>
                      </div>
                      <div className="row">
                        {t.skills.map((sk) => {
                          const picked = isPicked(cls!, t.lvl, sk.n, t.auto);
                          const iconPath = iconFor(cls, sk.n);
                          return (
                            <div
                              key={sk.n}
                              className={`node${t.auto ? " auto" : ""}${picked ? " selected" : ""}`}
                              data-testid={`skill-${cls}-${sk.n}`}
                              onMouseMove={(e) => {
                                const el = e.currentTarget;
                                const r = el.getBoundingClientRect();
                                el.style.setProperty("--mx", `${((e.clientX - r.left) / r.width) * 100}%`);
                                el.style.setProperty("--my", `${((e.clientY - r.top) / r.height) * 100}%`);
                                showTip(e, cls!, sk, t);
                              }}
                              onMouseLeave={hideTip}
                              onClick={() => {
                                if (t.auto) return;
                                togglePick(cls!, t.lvl, sk.n, picks);
                              }}
                            >
                              {t.auto && <div className="badge">AUTO</div>}
                              <div className="head">
                                <div className="icon">
                                  {iconPath ? (
                                    <img src={iconPath} alt={sk.n} />
                                  ) : (
                                    <Circle className="icon-fallback" aria-hidden />
                                  )}
                                </div>
                                <div className="name">{sk.n}</div>
                              </div>
                              <div className="desc">{sk.d}</div>
                              <div className="meta">
                                {Object.entries(sk.stats)
                                  .slice(0, 4)
                                  .map(([sKey, v]) => (
                                    <span key={sKey}>
                                      {sKey}: {v}
                                    </span>
                                  ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          <aside className="side">
            <div className="hero">
              <div
                className="img"
                style={{
                  backgroundImage: `url('${race ? race.img : PANEL_BG}')`,
                  backgroundPosition: race ? "center top" : "center",
                }}
              />
              <div className="title">
                <h3>{c ? `${race ? race.name + " " : ""}${c.name}` : "—"}</h3>
                <span>
                  {c ? (race ? `${race.blurb} · ${c.role}` : c.role) : "Select a class to begin"}
                </span>
              </div>
            </div>

            <div className="build">
              {!c ? (
                <div style={{ color: "var(--mute)", fontSize: 12, padding: "6px 2px" }}>
                  No class selected.
                </div>
              ) : (
                c.tiers.map((t) => {
                  const arr = t.auto ? [t.skills[0].n] : state.picks[cls!]?.[t.lvl] ?? [];
                  const names = arr.length ? arr.join(" + ") : "—";
                  const picked = arr.length > 0;
                  return (
                    <div key={t.lvl} className={`bline${picked ? " picked" : ""}`}>
                      <div className="dot" />
                      <div className="lbl">Lv {t.lvl}</div>
                      <b>{names}</b>
                      <em>{t.auto ? "auto" : `pick ${t.picks ?? 1}`}</em>
                    </div>
                  );
                })
              )}
            </div>

            <div className="actions">
              <button className="btn primary" disabled={!c || got < need} onClick={lockBuild} data-testid="button-lock">
                <Lock size={14} /> Lock Build
              </button>
              <button className="btn ghost" onClick={randomize} data-testid="button-random">
                <Shuffle size={14} /> Randomize
              </button>
              <button className="btn danger" onClick={reset} data-testid="button-reset">
                <RotateCcw size={14} /> Reset
              </button>
            </div>
          </aside>
        </div>
      </div>

      {/* tooltip */}
      <div className={`tip${tip.show ? " show" : ""}`} style={{ left: tip.x, top: tip.y }}>
        {tip.skill && tip.tier && (
          <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
            {tip.cls && iconFor(tip.cls, tip.skill.n) && (
              <div className="thumb">
                <img src={iconFor(tip.cls, tip.skill.n)} alt={tip.skill.n} />
              </div>
            )}
            <div style={{ flex: 1 }}>
              <b>{tip.skill.n}</b>{" "}
              <span style={{ color: "var(--mute)", fontSize: 11 }}>· Lv {tip.tier.lvl}</span>
              <div style={{ marginTop: 6 }}>{tip.skill.d}</div>
              <div className="row">
                {Object.entries(tip.skill.stats).map(([k, v]) => (
                  <span key={k}>
                    {k}: {v}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className={`toast${toast.show ? " show" : ""}`} role="dialog" aria-live="polite">
        <Swords size={16} />
        <span style={{ marginRight: 4 }}>{toast.text}</span>
        <button type="button" className="toast-btn play" onClick={playInWorld} data-testid="button-play-world">
          <Gamepad2 size={15} /> Play in World
        </button>
        <button
          type="button"
          className="toast-btn dismiss"
          onClick={dismissToast}
          aria-label="Dismiss"
          title="Dismiss"
          data-testid="button-dismiss-lock"
        >
          <X size={15} />
        </button>
      </div>
      <div className={`curtain${curtain ? " show" : ""}`} />
    </div>
  );
}
