function inUTC(date: string) {
  return new Date(`${date}T00:00:00Z`)
}

function format(date: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' }).format(inUTC(date)).replace(',', '')
}

// "19 December 2026", of a YYYY-MM-DD
export function longDate(date: string): string {
  return format(date, { day: 'numeric', month: 'long', year: 'numeric' })
}

export function monthAndYear(date: string): string {
  return format(date, { month: 'long', year: 'numeric' })
}

// "Monday 21"
export function weekdayAndDay(date: string): string {
  return `${format(date, { weekday: 'long' })} ${format(date, { day: 'numeric' })}`
}

export function shortWeekday(date: string): string {
  return format(date, { weekday: 'short' })
}

export function dayOfMonth(date: string): string {
  return format(date, { day: 'numeric' })
}

// "Monday 21 December, 10:30", of a YYYY-MM-DDTHH:MM
export function slotDisplay(slot: string): string {
  const [date, time] = slot.split('T')
  return `${format(date, { weekday: 'long', day: 'numeric', month: 'long' })}, ${time}`
}

// The first weekdays after a YYYY-MM-DD
export function weekdaysAfter(date: string, count: number): string[] {
  const weekdays: string[] = []
  const day = inUTC(date)
  while (weekdays.length < count) {
    day.setUTCDate(day.getUTCDate() + 1)
    const is_weekend = [0, 6].includes(day.getUTCDay())
    if (!is_weekend) weekdays.push(day.toISOString().slice(0, 10))
  }
  return weekdays
}
