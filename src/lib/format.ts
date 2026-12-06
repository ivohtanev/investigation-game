const dateFormatter = new Intl.DateTimeFormat('bg-BG', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

const dateTimeFormatter = new Intl.DateTimeFormat('bg-BG', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

function toDate(value: string): Date | undefined {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? undefined : date
}

export function formatDate(value: string): string {
  const date = toDate(value)
  return date ? dateFormatter.format(date) : value
}

export function formatDateTime(value: string): string {
  const date = toDate(value)
  return date ? dateTimeFormatter.format(date) : value
}
