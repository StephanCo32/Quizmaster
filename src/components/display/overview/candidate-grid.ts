// A near-square grid keeps every item on one screen instead of relying on width alone to pick a column count.
export function candidateGridStyle(itemCount: number) {
    return { gridTemplateColumns: `repeat(${Math.max(1, Math.ceil(Math.sqrt(itemCount)))}, minmax(0, 1fr))` };
}
