import { useSyncExternalStore } from "react";
import {
  Camera,
  Crosshair,
  Hand,
  Pause,
  PersonStanding,
  Play,
  RotateCcw,
  Target,
} from "lucide-react";
import { WEAPONS } from "@workspace/character-kit";
import {
  getWeaponState,
  subscribeWeaponState,
  setEnabled,
  setWeaponId,
  setGripIk,
  toggleEditMode,
  patchOverride,
  resetOverride,
  patchCamera,
  resetCamera,
  type WeaponOverride,
} from "../scene/weaponState";
import {
  getCharacterState,
  subscribeCharacterState,
  setCharacterOffset,
  resetCharacterOffset,
} from "../scene/characterTuner";

// Live, persisted weapon attach + grip-IK tuner. Seating a weapon in a hand is
// only verifiable on a real GPU (none in the sandbox), so the artist nudges these
// sliders until the rifle sits right; overrides persist and drive the frame loop.

export function WeaponTuner() {
  const s = useSyncExternalStore(subscribeWeaponState, getWeaponState, getWeaponState);
  const cs = useSyncExternalStore(
    subscribeCharacterState,
    getCharacterState,
    getCharacterState,
  );
  const def = s.weaponId ? WEAPONS.find((w) => w.id === s.weaponId) : null;
  const ov: WeaponOverride | null = def ? s.overrides[def.id] ?? null : null;

  return (
    <div style={panelBox}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
        <Crosshair size={16} color="#f97316" />
        <span style={{ fontWeight: 700, letterSpacing: 0.6, fontSize: 13 }}>
          Weapon Tuner
        </span>
      </div>

      {/* Pause / edit mode — freezes the sim and holds the stance aim pose so the
          weapon transform + camera below can be tuned against the real hold. */}
      <button onClick={toggleEditMode} style={editBtn(s.editMode)}>
        {s.editMode ? <Play size={13} /> : <Pause size={13} />}
        {s.editMode ? "Resume play (Shift+Tab)" : "Pause & edit pose (Shift+Tab)"}
      </button>

      {/* Character offset — nudge the body so it sits centered on its ground ring.
          Always visible (independent of any equipped weapon). */}
      <Section
        icon={<PersonStanding size={12} />}
        label="Character vs. circle (m)"
      >
        <Axis3
          values={cs.offset}
          min={-1}
          max={1}
          step={0.01}
          onChange={setCharacterOffset}
        />
      </Section>
      <button onClick={resetCharacterOffset} style={resetBtn}>
        <RotateCcw size={12} /> Reset character
      </button>

      <div style={{ height: 1, background: "#1e242c", margin: "14px 0 4px" }} />

      {/* Master toggle + weapon select */}
      <label style={toggleRow}>
        <input
          type="checkbox"
          checked={s.enabled}
          onChange={(e) => setEnabled(e.target.checked)}
        />
        Attach weapon
      </label>

      <div style={{ display: "flex", gap: 6, margin: "8px 0 4px" }}>
        {WEAPONS.map((w) => (
          <button
            key={w.id}
            onClick={() => setWeaponId(w.id)}
            disabled={!s.enabled}
            style={chip(s.weaponId === w.id && s.enabled)}
          >
            {w.label}
          </button>
        ))}
      </div>

      {def && ov && s.enabled && (
        <>
          {def.twoHanded && (
            <label style={toggleRow}>
              <input
                type="checkbox"
                checked={s.gripIk}
                onChange={(e) => setGripIk(e.target.checked)}
              />
              <Hand size={13} color="#94a3b8" /> Two-hand grip IK
            </label>
          )}

          <Section icon={<Target size={12} />} label="Attach position">
            <Axis3
              values={ov.attachPos}
              min={-0.5}
              max={0.5}
              step={0.005}
              onChange={(v) => patchOverride(def.id, { attachPos: v })}
            />
          </Section>

          <Section icon={<RotateCcw size={12} />} label="Attach rotation (°)">
            <Axis3
              values={ov.attachRotDeg}
              min={-180}
              max={180}
              step={1}
              onChange={(v) => patchOverride(def.id, { attachRotDeg: v })}
            />
          </Section>

          <SliderRow
            label="Scale"
            value={ov.attachScale}
            min={0.2}
            max={3}
            step={0.01}
            onChange={(v) => patchOverride(def.id, { attachScale: v })}
          />

          {def.twoHanded && (
            <Section icon={<Hand size={12} />} label="Foregrip point">
              <Axis3
                values={ov.foregrip}
                min={-0.8}
                max={0.8}
                step={0.005}
                onChange={(v) => patchOverride(def.id, { foregrip: v })}
              />
            </Section>
          )}

          <button onClick={() => resetOverride(def.id)} style={resetBtn}>
            <RotateCcw size={12} /> Reset {def.label}
          </button>
        </>
      )}

      <div style={{ height: 1, background: "#1e242c", margin: "14px 0 4px" }} />

      {/* Over-the-shoulder camera — hip carry vs. aiming down sights. */}
      <div style={{ ...sectionLabel, marginTop: 10, marginBottom: 8 }}>
        <span style={{ color: "#f97316", display: "flex" }}>
          <Camera size={12} />
        </span>
        Over-shoulder camera
      </div>

      <Section icon={<PersonStanding size={12} />} label="Hip carry">
        <SliderRow
          label="Sh"
          value={s.camera.hipShoulder}
          min={-1.5}
          max={1.5}
          step={0.01}
          onChange={(v) => patchCamera({ hipShoulder: v })}
        />
        <SliderRow
          label="Ht"
          value={s.camera.hipHeight}
          min={-1}
          max={1}
          step={0.01}
          onChange={(v) => patchCamera({ hipHeight: v })}
        />
      </Section>

      <Section icon={<Crosshair size={12} />} label="Aiming (ADS)">
        <SliderRow
          label="Sh"
          value={s.camera.adsShoulder}
          min={-1.5}
          max={1.5}
          step={0.01}
          onChange={(v) => patchCamera({ adsShoulder: v })}
        />
        <SliderRow
          label="Ht"
          value={s.camera.adsHeight}
          min={-1}
          max={1}
          step={0.01}
          onChange={(v) => patchCamera({ adsHeight: v })}
        />
        <SliderRow
          label="Zm"
          value={s.camera.adsDistanceScale}
          min={0.2}
          max={1}
          step={0.01}
          onChange={(v) => patchCamera({ adsDistanceScale: v })}
        />
        <SliderRow
          label="Mn"
          value={s.camera.adsMinDistance}
          min={1}
          max={5}
          step={0.05}
          onChange={(v) => patchCamera({ adsMinDistance: v })}
        />
      </Section>

      <button onClick={resetCamera} style={resetBtn}>
        <RotateCcw size={12} /> Reset camera
      </button>
    </div>
  );
}

function Section({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div style={{ marginTop: 10 }}>
      <div style={sectionLabel}>
        <span style={{ color: "#f97316", display: "flex" }}>{icon}</span>
        {label}
      </div>
      {children}
    </div>
  );
}

const AXIS_LABELS = ["X", "Y", "Z"] as const;

function Axis3({
  values,
  min,
  max,
  step,
  onChange,
}: {
  values: [number, number, number];
  min: number;
  max: number;
  step: number;
  onChange: (v: [number, number, number]) => void;
}) {
  return (
    <>
      {AXIS_LABELS.map((axis, i) => (
        <SliderRow
          key={axis}
          label={axis}
          value={values[i]}
          min={min}
          max={max}
          step={step}
          onChange={(nv) => {
            const next: [number, number, number] = [...values];
            next[i] = nv;
            onChange(next);
          }}
        />
      ))}
    </>
  );
}

function SliderRow({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 3 }}>
      <span style={{ width: 14, fontSize: 11, color: "#7d8694" }}>{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        style={{ flex: 1, accentColor: "#f97316" }}
      />
      <span style={{ width: 44, fontSize: 10, color: "#9aa4b2", textAlign: "right" }}>
        {value.toFixed(step < 0.1 ? 3 : step < 1 ? 2 : 0)}
      </span>
    </div>
  );
}

const panelBox: React.CSSProperties = {
  position: "absolute",
  top: 16,
  left: 18,
  marginTop: 60,
  width: 268,
  background: "rgba(12,15,20,0.86)",
  padding: 14,
  borderRadius: 12,
  border: "1px solid #1e242c",
  backdropFilter: "blur(8px)",
  fontFamily: "'Inter', system-ui, sans-serif",
  maxHeight: "calc(100vh - 96px)",
  overflowY: "auto",
};

const toggleRow: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  fontSize: 12,
  color: "#c2c9d4",
  marginTop: 6,
  cursor: "pointer",
};

const sectionLabel: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 6,
  fontSize: 11,
  fontWeight: 600,
  letterSpacing: 0.4,
  color: "#9aa4b2",
  marginBottom: 5,
};

function chip(active: boolean): React.CSSProperties {
  return {
    flex: 1,
    padding: "5px 4px",
    fontSize: 11,
    fontWeight: 600,
    color: active ? "#0c0f14" : "#9aa4b2",
    background: active ? "#f97316" : "transparent",
    border: "1px solid " + (active ? "#f97316" : "#2a323c"),
    borderRadius: 6,
    cursor: "pointer",
  };
}

function editBtn(active: boolean): React.CSSProperties {
  return {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    width: "100%",
    marginBottom: 4,
    padding: "8px 10px",
    fontSize: 12,
    fontWeight: 700,
    letterSpacing: 0.3,
    color: active ? "#0c0f14" : "#f8b27a",
    background: active ? "#f97316" : "rgba(249,115,22,0.12)",
    border: "1px solid " + (active ? "#f97316" : "#7a4a22"),
    borderRadius: 8,
    cursor: "pointer",
  };
}

const resetBtn: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 6,
  width: "100%",
  marginTop: 12,
  padding: "7px 9px",
  fontSize: 11,
  fontWeight: 600,
  color: "#c2c9d4",
  background: "rgba(255,255,255,0.03)",
  border: "1px solid #2a323c",
  borderRadius: 7,
  cursor: "pointer",
};
