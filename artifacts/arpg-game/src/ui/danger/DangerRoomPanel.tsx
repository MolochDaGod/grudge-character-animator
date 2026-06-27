import { useEffect, useState, useSyncExternalStore } from "react";
import { Disc3, ExternalLink, Music2, Sparkles } from "lucide-react";
import {
  fetchGrudgeItems,
  grudgeIconUrl,
  ITEM_DB_URL,
  type GrudgeItemRow,
} from "../../lib/grudgeItems";
import {
  getDangerRoomState,
  setLabMode,
  setMusicEnabled,
  setMusicVolume,
  setRoomPreset,
  subscribeDangerRoom,
} from "../../scene/danger/dangerRoomStore";
import { ROOM_PRESET_LIST, type RoomPresetId } from "../../scene/danger/roomPresets";
import { setCharacterId } from "../../scene/characterState";

export function DangerRoomPanel() {
  const state = useSyncExternalStore(subscribeDangerRoom, getDangerRoomState, getDangerRoomState);
  const [items, setItems] = useState<GrudgeItemRow[]>([]);
  const [itemFilter, setItemFilter] = useState("all");

  useEffect(() => {
    void fetchGrudgeItems()
      .then(setItems)
      .catch(() => setItems([]));
  }, []);

  const filtered =
    itemFilter === "all"
      ? items.slice(0, 24)
      : items.filter((i) => (i.type ?? "").toLowerCase().includes(itemFilter)).slice(0, 24);

  return (
    <div>
      <p style={{ margin: "0 0 12px", fontSize: 11, color: "var(--hud-dim)", lineHeight: 1.5 }}>
        Multi-room training chamber with Racalvin the Pirate King on the DJ booth. Music drives his
        dance bursts. Gear catalog from the live ObjectStore.
      </p>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
        <button
          type="button"
          className={`arpg-btn arpg-btn-sm ${state.mode === "danger" ? "arpg-btn-active" : "arpg-btn-accent"}`}
          onClick={() => setLabMode(state.mode === "danger" ? "range" : "danger")}
        >
          <Sparkles size={12} />
          {state.mode === "danger" ? "Exit Danger Room" : "Enter Danger Room"}
        </button>
        <button
          type="button"
          className="arpg-btn arpg-btn-sm"
          onClick={() => {
            setLabMode("danger");
            setCharacterId("racalvin");
          }}
        >
          Play as Racalvin
        </button>
        <a
          className="arpg-btn arpg-btn-sm"
          href={ITEM_DB_URL}
          target="_blank"
          rel="noreferrer"
          style={{ textDecoration: "none" }}
        >
          <ExternalLink size={12} /> Item Database
        </a>
      </div>

      <div className="arpg-char-group-title">Room preset</div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 6, marginBottom: 14 }}>
        {ROOM_PRESET_LIST.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`arpg-char-btn ${state.presetId === p.id ? "arpg-char-btn-active" : ""}`}
            onClick={() => {
              setRoomPreset(p.id as RoomPresetId);
              if (state.mode !== "danger") setLabMode("danger");
            }}
          >
            <Disc3 size={13} />
            <span style={{ flex: 1, textAlign: "left" }}>
              <strong>{p.name}</strong>
              <span style={{ display: "block", fontSize: 10, color: "var(--hud-dim)" }}>{p.blurb}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="arpg-char-group-title">
        <Music2 size={11} style={{ marginRight: 4 }} /> DJ music
      </div>
      <label className="arpg-setting-row" style={{ cursor: "pointer" }}>
        <span>Generative club bed</span>
        <input
          type="checkbox"
          checked={state.musicEnabled}
          onChange={(e) => setMusicEnabled(e.target.checked)}
        />
      </label>
      <label className="arpg-setting-row" style={{ gap: 10 }}>
        <span>Volume</span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={state.musicVolume}
          onChange={(e) => setMusicVolume(Number(e.target.value))}
          style={{ flex: 1 }}
        />
        <span style={{ fontFamily: "var(--hud-font-mono)", fontSize: 11 }}>
          {Math.round(state.musicVolume * 100)}%
        </span>
      </label>

      <div className="arpg-char-group-title" style={{ marginTop: 14 }}>
        ObjectStore gear preview
      </div>
      <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginBottom: 8 }}>
        {["all", "helm", "chest", "ring", "relic"].map((f) => (
          <button
            key={f}
            type="button"
            className={`arpg-btn arpg-btn-sm ${itemFilter === f ? "arpg-btn-active" : ""}`}
            onClick={() => setItemFilter(f)}
          >
            {f}
          </button>
        ))}
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, 1fr)",
          gap: 6,
          maxHeight: 200,
          overflowY: "auto",
        }}
      >
        {filtered.map((item) => (
          <div
            key={item.id}
            className="arpg-control-card"
            title={item.description ?? item.name}
            style={{ padding: 6, textAlign: "center" }}
          >
            {item.iconUrl ? (
              <img
                src={grudgeIconUrl(item.iconUrl)}
                alt=""
                width={36}
                height={36}
                style={{ objectFit: "contain", margin: "0 auto 4px" }}
              />
            ) : (
              <div style={{ height: 36 }} />
            )}
            <div style={{ fontSize: 8, lineHeight: 1.2 }}>{item.name}</div>
          </div>
        ))}
      </div>
      <p style={{ marginTop: 8, fontSize: 10, color: "var(--hud-dim)" }}>
        Full catalog:{" "}
        <a href={ITEM_DB_URL} target="_blank" rel="noreferrer" style={{ color: "var(--hud-gold)" }}>
          GRUDGE Item Database
        </a>
      </p>
    </div>
  );
}