import { useState } from 'react';
import type { IconCmp } from '@/lib/itemIcons';
import { useGrudgeItems, itemIconUrl } from '@/lib/grudge-api';

/**
 * Render the real item-browser art (master-items.json `iconUrl`) for an item by
 * name, falling back to the supplied lucide glyph when the item isn't in the
 * database or its image 404s. Keeps the foundry/crafting UI on real game art
 * while never showing a broken image.
 */
export function CraftIcon({
  name,
  fallback: Fallback,
  size = 18,
  className,
  color,
}: {
  name: string;
  fallback: IconCmp;
  size?: number;
  className?: string;
  color?: string;
}) {
  const { data } = useGrudgeItems();
  const [failed, setFailed] = useState(false);
  const url = itemIconUrl(data, name);

  if (url && !failed) {
    return (
      <img
        src={url}
        alt=""
        aria-hidden
        draggable={false}
        loading="lazy"
        onError={() => setFailed(true)}
        className={className}
        style={{ width: size, height: size, objectFit: 'contain' }}
      />
    );
  }
  return <Fallback size={size} className={className} color={color} />;
}
