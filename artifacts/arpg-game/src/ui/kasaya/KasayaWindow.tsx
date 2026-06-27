import type { ReactNode } from "react";
import { kasayaAsset } from "../inventoryStore";
import "./kasaya.css";

interface KasayaWindowProps {
  title: string;
  gold: number;
  onClose: () => void;
  children: ReactNode;
  frameSrc?: string;
}

export function KasayaWindow({
  title,
  gold,
  onClose,
  children,
  frameSrc = kasayaAsset("inventory-frame.png"),
}: KasayaWindowProps) {
  const slotBg = `url(${kasayaAsset("slot-brown.png")})`;

  return (
    <div className="kasaya-overlay" onClick={onClose}>
      <div
        className="kasaya-window"
        style={{ ["--kasaya-slot-bg" as string]: slotBg }}
        onClick={(e) => e.stopPropagation()}
      >
        <img className="kasaya-window-bg" src={frameSrc} alt="" aria-hidden />
        <div className="kasaya-window-inner">
          <div className="kasaya-titlebar">
            <span className="kasaya-title">{title}</span>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div className="kasaya-gold">
                <img src={kasayaAsset("money-bar.png")} alt="" width={18} height={18} />
                {gold} G
              </div>
              <button type="button" className="kasaya-close" onClick={onClose} aria-label="Close">
                <img src={kasayaAsset("close.png")} alt="" />
              </button>
            </div>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}