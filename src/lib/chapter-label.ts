export function chapterLabel(title: string) {
  const match = title.match(/(?:^|\s)(\d{2,3}[a-z]?)\s*[：:]\s*(.+)$/i) ?? title.match(/(附录)\s*[：:]\s*(.+)$/)
  return match ? { number: match[1], title: match[2] } : { number: '', title }
}

// ICS chapter numbers are part of the published titles, independent of reading order.
export function seriesChapterName(seriesId: string, title: string) {
  if (seriesId !== 'ics-8086') return
  const { number } = chapterLabel(title)
  if (number === '00') return '导读'
  if (number === '附录') return number
  if (/^\d+$/.test(number)) return `第 ${Number(number)} 章`
}
