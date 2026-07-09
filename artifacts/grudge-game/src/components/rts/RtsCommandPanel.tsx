import {
  Hammer,
  Shield,
  Users,
  TreePine,
  FlaskConical,
  Footprints,
  Swords,
  Package,
} from "lucide-react";
import {
  DEMO_RTS_ENTITIES,
  useRtsStore,
  type RtsEntity,
  type RtsOrder,
} from "@/state/rtsStore";
import "@/styles/rtsHud.css";

const ORDERS: { id: RtsOrder; label: string; Icon: typeof Shield }[] = [
  { id: "move", label: "Move", Icon: Footprints },
  { id: "attack", label: "Attack", Icon: Swords },
  { id: "defend", label: "Defend", Icon: Shield },
  { id: "follow", label: "Follow", Icon: Users },
  { id: "harvest", label: "Harvest", Icon: TreePine },
  { id: "craft", label: "Craft", Icon: Hammer },
  { id: "refine", label: "Refine", Icon: FlaskConical },
  { id: "hold", label: "Hold", Icon: Package },
];

function entityChip(ent: RtsEntity, selected: boolean, onClick: () => void) {
  const kindLabel =
    ent.kind === "building" ? "Bld" : ent.kind === "node" ? "Node" : ent.kind === "team" ? "Team" : "Unit";
  return (
    <button
      key={ent.id}
      type="button"
      onClick={onClick}
      className={"rts-chip " + (selected ? "rts-chip--on " : "") + `rts-chip--${ent.kind}`}
      title={ent.label}
    >
      <span className="rts-chip-kind">{kindLabel}</span>
      <span className="rts-chip-name">{ent.label}</span>
      {ent.hpFrac != null ? (
        <span className="rts-chip-hp" style={{ width: `${Math.round(ent.hpFrac * 100)}%` }} />
      ) : null}
    </button>
  );
}

/**
 * RTS / build command HUD — select buildings, allies, nodes; issue orders and deploy teams.
 */
export function RtsCommandPanel() {
  const selectedIds = useRtsStore((s) => s.selectedIds);
  const groups = useRtsStore((s) => s.groups);
  const activeGroupId = useRtsStore((s) => s.activeGroupId);
  const pendingOrder = useRtsStore((s) => s.pendingOrder);
  const log = useRtsStore((s) => s.log);
  const select = useRtsStore((s) => s.select);
  const clearSelection = useRtsStore((s) => s.clearSelection);
  const setPendingOrder = useRtsStore((s) => s.setPendingOrder);
  const issueOrder = useRtsStore((s) => s.issueOrder);
  const createGroup = useRtsStore((s) => s.createGroup);
  const deployTeam = useRtsStore((s) => s.deployTeam);

  const toggleSelect = (id: string, additive: boolean) => {
    if (additive) {
      const next = selectedIds.includes(id)
        ? selectedIds.filter((x) => x !== id)
        : [...selectedIds, id];
      select(next);
    } else {
      select([id]);
    }
  };

  return (
    <div className="rts-panel pointer-events-auto" data-testid="rts-command-panel">
      <div className="rts-panel-head">
        <span className="rts-panel-title">Command</span>
        <span className="rts-panel-sub">
          {selectedIds.length ? `${selectedIds.length} selected` : "Click to select"}
        </span>
        {selectedIds.length > 0 && (
          <button type="button" className="rts-panel-clear" onClick={clearSelection}>
            Clear
          </button>
        )}
      </div>

      <div className="rts-chip-grid">
        {DEMO_RTS_ENTITIES.map((ent) =>
          entityChip(ent, selectedIds.includes(ent.id), () => toggleSelect(ent.id, false)),
        )}
      </div>

      <div className="rts-order-row">
        {ORDERS.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            className={"rts-order-btn " + (pendingOrder === id ? "rts-order-btn--on " : "")}
            onClick={() => {
              setPendingOrder(pendingOrder === id ? null : id);
              issueOrder(id);
            }}
            title={label}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      <div className="rts-group-row">
        <span className="rts-group-label">Teams</span>
        {groups.map((g) => (
          <button
            key={g.id}
            type="button"
            className={"rts-group-btn " + (activeGroupId === g.id ? "rts-group-btn--on " : "")}
            onClick={() => deployTeam(g.id, pendingOrder ?? "patrol")}
            title={`${g.label} (${g.memberIds.length})`}
          >
            {g.label}
          </button>
        ))}
        <button
          type="button"
          className="rts-group-btn rts-group-btn--new"
          onClick={() => createGroup(`Squad ${groups.length + 1}`)}
        >
          + Group
        </button>
      </div>

      <div className="rts-log">
        {log.slice(-4).map((line, i) => (
          <div key={i} className="rts-log-line">
            {line}
          </div>
        ))}
      </div>
    </div>
  );
}