import { useSyncExternalStore } from "react";
import {
  Box,
  Boxes,
  Eye,
  EyeOff,
  Grid3x3,
  Map as MapIcon,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import {
  addVolume,
  getCourseState,
  removeVolume,
  resetTransform,
  resetVolumes,
  selectVolume,
  setDebug,
  setTransform,
  subscribeCourseState,
  updateVolume,
} from "../scene/course/courseStore";
import { VOLUME_COLORS, VOLUME_LABELS } from "../scene/course/volumes";
import type { VolumeKind } from "../scene/course/traversalMath";

const KINDS: VolumeKind[] = ["vault", "crawl", "hoop", "deadlift", "monkeybars"];

// Each traversal move + how it is triggered, for the in-HUD legend.
const MOVE_LEGEND: { kind: VolumeKind; how: string }[] = [
  { kind: "vault", how: "Run/jump into it" },
  { kind: "crawl", how: "Walk into it (auto)" },
  { kind: "hoop", how: "Jump into it · Space climb · C drop" },
  { kind: "deadlift", how: "Stand in it · press E" },
  { kind: "monkeybars", how: "Jump up · W/S traverse · C drop" },
];

export function CourseTuner() {
  const { transform, volumes, debug, selectedId } = useSyncExternalStore(
    subscribeCourseState,
    getCourseState,
    getCourseState,
  );

  const selected = volumes.find((v) => v.id === selectedId) ?? null;

  return (
    <div style={panel}>
      <div style={headerRow}>
        <Boxes size={14} color="#f97316" />
        <span style={{ flex: 1 }}>Obstacle Course</span>
        <Toggle
          on={transform.enabled}
          onClick={() => setTransform({ enabled: !transform.enabled })}
        />
      </div>

      {transform.enabled && (
        <>
          {/* ── Course transform ─────────────────────────────────────── */}
          <Section label="Transform">
            <Slider
              label="Scale"
              value={transform.scale}
              min={0.005}
              max={0.2}
              step={0.005}
              fmt={(v) => v.toFixed(3)}
              onChange={(scale) => setTransform({ scale })}
            />
            <Slider
              label="Pos X"
              value={transform.posX}
              min={-30}
              max={30}
              step={0.5}
              onChange={(posX) => setTransform({ posX })}
            />
            <Slider
              label="Pos Y"
              value={transform.posY}
              min={-10}
              max={10}
              step={0.25}
              onChange={(posY) => setTransform({ posY })}
            />
            <Slider
              label="Pos Z"
              value={transform.posZ}
              min={-30}
              max={30}
              step={0.5}
              onChange={(posZ) => setTransform({ posZ })}
            />
            <Slider
              label="Yaw°"
              value={transform.yawDeg}
              min={-180}
              max={180}
              step={5}
              fmt={(v) => v.toFixed(0)}
              onChange={(yawDeg) => setTransform({ yawDeg })}
            />
            <button style={ghostBtn} onClick={resetTransform}>
              <RotateCcw size={12} /> Reset transform
            </button>
          </Section>

          {/* ── Debug overlays ───────────────────────────────────────── */}
          <Section label="Debug">
            <CheckRow
              icon={<Box size={12} />}
              label="Volume boxes"
              on={debug.showVolumes}
              onClick={() => setDebug({ showVolumes: !debug.showVolumes })}
            />
            <CheckRow
              icon={<Grid3x3 size={12} />}
              label="Navmesh grid"
              on={debug.showNavmesh}
              onClick={() => setDebug({ showNavmesh: !debug.showNavmesh })}
            />
            <CheckRow
              icon={<MapIcon size={12} />}
              label="Collision wireframe"
              on={debug.showCollision}
              onClick={() => setDebug({ showCollision: !debug.showCollision })}
            />
          </Section>

          {/* ── Volume placement ─────────────────────────────────────── */}
          <Section label={`Volumes (${volumes.length})`}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
              {KINDS.map((k) => (
                <button
                  key={k}
                  style={addBtn(VOLUME_COLORS[k])}
                  onClick={() => addVolume(k)}
                  title={`Add ${VOLUME_LABELS[k]}`}
                >
                  <Plus size={10} /> {VOLUME_LABELS[k]}
                </button>
              ))}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 3, marginTop: 6 }}>
              {volumes.map((v) => (
                <button
                  key={v.id}
                  style={volRow(v.id === selectedId, VOLUME_COLORS[v.kind])}
                  onClick={() => selectVolume(v.id === selectedId ? null : v.id)}
                >
                  <span style={{ ...dot, background: VOLUME_COLORS[v.kind] }} />
                  <span style={{ flex: 1, textAlign: "left" }}>{v.id}</span>
                  <span style={{ fontSize: 9, color: "#64748b" }}>
                    {VOLUME_LABELS[v.kind]}
                  </span>
                </button>
              ))}
            </div>
            <button style={ghostBtn} onClick={resetVolumes}>
              <RotateCcw size={12} /> Reset to defaults
            </button>
          </Section>

          {/* ── Selected volume editor ───────────────────────────────── */}
          {selected && (
            <Section label={`Edit · ${selected.id}`}>
              {(["pos", "size"] as const).map((field) =>
                (["X", "Y", "Z"] as const).map((axis, i) => (
                  <Slider
                    key={field + axis}
                    label={`${field === "pos" ? "Pos" : "Size"} ${axis}`}
                    value={selected[field][i]}
                    min={field === "pos" ? -20 : 0.2}
                    max={field === "pos" ? 20 : 8}
                    step={0.1}
                    onChange={(val) => {
                      const next = [...selected[field]] as [number, number, number];
                      next[i] = val;
                      updateVolume(selected.id, { [field]: next });
                    }}
                  />
                )),
              )}
              <Slider
                label="Yaw°"
                value={selected.yawDeg}
                min={-180}
                max={180}
                step={5}
                fmt={(v) => v.toFixed(0)}
                onChange={(yawDeg) => updateVolume(selected.id, { yawDeg })}
              />
              <button
                style={{ ...ghostBtn, color: "#fca5a5", borderColor: "#5b2b2b" }}
                onClick={() => removeVolume(selected.id)}
              >
                <Trash2 size={12} /> Delete volume
              </button>
            </Section>
          )}

          {/* ── Move legend ──────────────────────────────────────────── */}
          <Section label="Moves">
            {MOVE_LEGEND.map((m) => (
              <div key={m.kind} style={legendRow}>
                <span style={{ ...dot, background: VOLUME_COLORS[m.kind] }} />
                <span style={{ color: "#cbd2dc", width: 78 }}>
                  {VOLUME_LABELS[m.kind]}
                </span>
                <span style={{ color: "#7d8694", flex: 1 }}>{m.how}</span>
              </div>
            ))}
          </Section>
        </>
      )}
    </div>
  );
}

// ── Small controls ────────────────────────────────────────────────────────────

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ marginTop: 10 }}>
      <div style={sectionLabel}>{label}</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>{children}</div>
    </div>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  fmt,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  fmt?: (v: number) => string;
  onChange: (v: number) => void;
}) {
  return (
    <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11 }}>
      <span style={{ width: 46, color: "#8b94a3" }}>{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        style={{ flex: 1, accentColor: "#f97316" }}
      />
      <span style={{ width: 42, textAlign: "right", color: "#cbd2dc", fontVariantNumeric: "tabular-nums" }}>
        {(fmt ?? ((v: number) => v.toFixed(1)))(value)}
      </span>
    </label>
  );
}

function Toggle({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} style={toggleBtn(on)}>
      {on ? <Eye size={12} /> : <EyeOff size={12} />}
      {on ? "On" : "Off"}
    </button>
  );
}

function CheckRow({
  icon,
  label,
  on,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  on: boolean;
  onClick: () => void;
}) {
  return (
    <button onClick={onClick} style={checkRow(on)}>
      <span style={{ color: on ? "#f97316" : "#64748b", display: "flex" }}>{icon}</span>
      <span style={{ flex: 1, textAlign: "left" }}>{label}</span>
      {on ? <Eye size={12} /> : <EyeOff size={12} />}
    </button>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const panel: React.CSSProperties = {
  position: "absolute",
  top: 16,
  left: 200,
  width: 244,
  maxHeight: "calc(100vh - 32px)",
  overflowY: "auto",
  background: "rgba(12,15,20,0.86)",
  padding: 12,
  borderRadius: 12,
  border: "1px solid #1e242c",
  backdropFilter: "blur(8px)",
  color: "#e6e9ef",
  fontSize: 12,
};

const headerRow: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  fontSize: 12,
  fontWeight: 700,
  letterSpacing: 0.5,
  textTransform: "uppercase",
  color: "#cbd2dc",
};

const sectionLabel: React.CSSProperties = {
  fontSize: 10,
  fontWeight: 700,
  letterSpacing: 0.8,
  textTransform: "uppercase",
  color: "#6b7480",
  marginBottom: 6,
};

const dot: React.CSSProperties = {
  width: 9,
  height: 9,
  borderRadius: 2,
  flex: "0 0 auto",
};

const legendRow: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 7,
  fontSize: 10.5,
};

const ghostBtn: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 5,
  marginTop: 6,
  padding: "6px 8px",
  fontSize: 11,
  color: "#9aa4b2",
  background: "transparent",
  border: "1px solid #2a323c",
  borderRadius: 6,
  cursor: "pointer",
};

function toggleBtn(on: boolean): React.CSSProperties {
  return {
    display: "flex",
    alignItems: "center",
    gap: 4,
    padding: "3px 8px",
    fontSize: 10,
    fontWeight: 600,
    color: on ? "#0c0f14" : "#9aa4b2",
    background: on ? "#f97316" : "transparent",
    border: "1px solid " + (on ? "#f97316" : "#2a323c"),
    borderRadius: 6,
    cursor: "pointer",
  };
}

function checkRow(on: boolean): React.CSSProperties {
  return {
    display: "flex",
    alignItems: "center",
    gap: 7,
    padding: "5px 7px",
    fontSize: 11,
    color: on ? "#e6e9ef" : "#9aa4b2",
    background: on ? "rgba(249,115,22,0.1)" : "rgba(255,255,255,0.02)",
    border: "1px solid " + (on ? "#3a3026" : "#1c222a"),
    borderRadius: 6,
    cursor: "pointer",
  };
}

function addBtn(color: string): React.CSSProperties {
  return {
    display: "flex",
    alignItems: "center",
    gap: 3,
    padding: "4px 6px",
    fontSize: 10,
    color: "#cbd2dc",
    background: "rgba(255,255,255,0.03)",
    border: `1px solid ${color}55`,
    borderRadius: 5,
    cursor: "pointer",
  };
}

function volRow(active: boolean, color: string): React.CSSProperties {
  return {
    display: "flex",
    alignItems: "center",
    gap: 7,
    padding: "5px 7px",
    fontSize: 11,
    color: active ? "#fff" : "#c2c9d4",
    background: active ? `${color}22` : "rgba(255,255,255,0.02)",
    border: "1px solid " + (active ? color : "#1c222a"),
    borderRadius: 6,
    cursor: "pointer",
  };
}
