import type { Document } from './schemas'

export const DOCUMENT_TYPE_LABELS: Record<Document['type'], string> = {
  memo: 'Служебна бележка',
  report: 'Доклад',
  'email-print': 'Разпечатан имейл',
  transcript: 'Транскрипт',
  article: 'Статия',
  photo: 'Снимка',
  note: 'Бележка',
  webpage: 'Страница',
}

export const DOCUMENT_TYPE_ORDER: readonly Document['type'][] = [
  'memo',
  'report',
  'transcript',
  'email-print',
  'article',
  'note',
  'webpage',
  'photo',
]
