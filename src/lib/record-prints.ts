// The titles follow the six squares in record-covers.svg. Keep the original
// storage key so changing the artwork doesn't reshuffle an open playlist.
const prints = ['湖畔列车', '落日归帆', '暮色灯塔', '乘风远行', '山巅观星', '极光小屋']
const key = 'nisconder-record-prints:overprint,cutout,window,pixel,clay,glass'
let assigned: Map<string, number> | undefined

function restore() {
  const entries = new Map<string, number>()
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) || '[]')
    if (Array.isArray(saved)) {
      for (const pair of saved) {
        if (!Array.isArray(pair)) continue
        const [id, index] = pair
        if (typeof id === 'string' && Number.isInteger(index) && index >= 0 && index < prints.length) {
          entries.set(id, index)
        }
      }
    }
  } catch { /* A tab without storage can still keep its assignments in memory. */ }
  return entries
}

export function getRecordPrint(id: string) {
  assigned ??= restore()
  let index = assigned.get(id)
  if (index === undefined) {
    const history = [...assigned.values()]
    const round = history.slice(history.length - history.length % prints.length)
    let choices = prints.map((_, i) => i).filter(i => !round.includes(i))
    if (choices.length > 1) choices = choices.filter(i => i !== history.at(-1))
    index = choices[Math.floor(Math.random() * choices.length)]
    assigned.set(id, index)
    try { sessionStorage.setItem(key, JSON.stringify([...assigned])) } catch { /* Memory remains valid. */ }
  }
  return {
    title: prints[index],
    number: String(index + 1).padStart(2, '0'),
    position: `${100 * index / (prints.length - 1)}%`,
  }
}
