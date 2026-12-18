// Sizy Lift sliding-tab-bar layout. Compress gaps and icons before truncating
// a label. The widest active tab determines the capsule width for all tabs.
const tabBarHeight = 60;
const tabBarItemSize = 48;
const iconSize = 22;
const labelGap = 8;
const itemGap = 4;
const capsulePadding = (tabBarHeight - tabBarItemSize) / 2;
const labelRoom = 2;
const compactItemSize = 40;
function density(t) {
  const item = tabBarItemSize - (tabBarItemSize - compactItemSize) * t;
  return {
    gap: itemGap * (1 - t),
    inset: (item - iconSize) / 2,
    item,
  };
}
function layoutTabs({ active, labels, limit, trailing }) {
  const count = labels.length;
  const longest = Math.max(0, ...labels);
  const needs = (t) => {
    const { gap, inset, item } = density(t);
    return (
      Math.max(
        item,
        Math.ceil(inset * 2 + iconSize + labelGap + longest + labelRoom),
      ) +
      Math.max(0, count - 1) * (item + gap)
    );
  };
  let t = 0;
  if (limit !== undefined && limit > 0 && needs(0) > limit) {
    if (needs(1) >= limit) t = 1;
    else {
      let low = 0;
      let high = 1;
      for (let step = 0; step < 16; step++) {
        const middle = (low + high) / 2;
        if (needs(middle) > limit) low = middle;
        else high = middle;
      }
      t = high;
    }
  }
  const { gap, inset, item } = density(t);
  const start = inset + iconSize + labelGap;
  const others = Math.max(0, count - 1) * (item + gap);
  const natural = labels.map((label) =>
    Math.max(item, Math.ceil(start + label + labelRoom + inset)),
  );
  let widest = Math.max(item, ...natural);
  if (limit !== undefined && limit > 0 && widest + others > limit)
    widest = Math.max(item, Math.floor(limit - others));
  const widths = natural.map((width) => Math.min(width, widest));
  const own = active >= 0 && active < count ? widths[active] : item;
  const gaps = count - 1 + (trailing ? 1 : 0);
  const extra = gaps > 0 ? (widest - own) / gaps : 0;
  let x = gaps > 0 ? 0 : (widest - own) / 2;
  const slots = widths.map((full, index) => {
    const width = index === active ? full : item;
    const slot = {
      label: Math.max(0, full - start - inset),
      truncated: full < natural[index],
      width,
      x,
    };
    x += width + gap + extra;
    return slot;
  });
  return {
    area: count ? widest + others : 0,
    inset,
    pill:
      active >= 0 && active < count
        ? {
            width: slots[active].width,
            x: slots[active].x,
          }
        : null,
    slots,
  };
}

module.exports = {
  layoutTabs,
  tabBarHeight,
  tabBarItemSize,
  iconSize,
  labelGap,
  itemGap,
  capsulePadding,
};
