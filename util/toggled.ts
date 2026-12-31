// The set with the item added, or removed if it was there
export function toggled<T>(set: Set<T>, item: T): Set<T> {
  const next = new Set(set)
  if (!next.delete(item)) next.add(item)
  return next
}
