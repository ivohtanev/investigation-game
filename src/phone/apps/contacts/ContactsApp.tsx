import { Navigate, Route, Routes, useParams } from 'react-router-dom'
import { paths } from '@/app/routes'
import { useCaseContent } from '@/domain/content/useCaseContent'
import { usePhoneNavigation } from '@/phone/navigation/usePhoneNavigation'
import { MarkdownView } from '@/renderers/markdown/MarkdownView'
import { AppFrame, ScreenBack } from '../AppFrame'
import styles from './ContactsApp.module.css'

/**
 * Minimal contacts app (M2): every character from the case content with their
 * role, bio and contact details.
 */
export default function ContactsApp() {
  return (
    <AppFrame title="Контакти">
      <Routes>
        <Route index element={<Navigate to="all" replace />} />
        <Route path="all" element={<ContactsScreen />} />
        <Route path="contact/:characterId" element={<ContactScreen />} />
        <Route path="*" element={<MissingScreen />} />
      </Routes>
    </AppFrame>
  )
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

function ContactsScreen() {
  const { characters, assetUrl } = useCaseContent()
  const { caseId } = useParams()
  const { openAppRoute } = usePhoneNavigation(caseId ?? '')
  const sorted = [...characters].sort((left, right) => left.name.localeCompare(right.name, 'bg'))

  if (sorted.length === 0) {
    return <p className={styles.empty}>В случая още няма записани хора.</p>
  }

  return (
    <div className={styles.list}>
      <p className={styles.sectionLabel}>Хора по случая</p>

      {sorted.map((character) => (
        <button
          key={character.id}
          type="button"
          className={styles.row}
          onClick={() => openAppRoute('contacts', `contact/${character.id}`)}
        >
          <span className={styles.avatar} aria-hidden="true">
            {character.portrait ? (
              <img className={styles.avatarImage} src={assetUrl(character.portrait.path)} alt="" />
            ) : (
              initials(character.name)
            )}
          </span>
          <span className={styles.rowText}>
            <span className={styles.name}>{character.name}</span>
            <span className={styles.role}>{character.role}</span>
          </span>
        </button>
      ))}
    </div>
  )
}

function ContactScreen() {
  const { characterId } = useParams()
  const { charactersById, assetUrl } = useCaseContent()
  const { caseId } = useParams()
  const { back } = usePhoneNavigation(caseId ?? '')
  const character = characterId ? charactersById.get(characterId) : undefined

  if (!character) {
    return <MissingScreen />
  }

  const contacts = character.contacts

  return (
    <div className={styles.contact}>
      <ScreenBack onClick={() => back(paths.phoneApp(caseId ?? '', 'contacts', 'all'))}>
        Контакти
      </ScreenBack>

      <header className={styles.header}>
        <span className={styles.avatarLarge} aria-hidden="true">
          {character.portrait ? (
            <img className={styles.avatarImage} src={assetUrl(character.portrait.path)} alt="" />
          ) : (
            initials(character.name)
          )}
        </span>
        <h1 className={styles.contactName}>{character.name}</h1>
        <p className={styles.contactRole}>{character.role}</p>
        {character.age !== undefined && <p className={styles.age}>{character.age} г.</p>}
      </header>

      <section className={styles.bio}>
        <MarkdownView>{character.bio}</MarkdownView>
      </section>

      {contacts && (contacts.phone || contacts.email || contacts.address) && (
        <section className={styles.details} aria-label="Данни за контакт">
          <h2 className={styles.detailsTitle}>Контакти</h2>
          <dl>
            {contacts.phone && (
              <>
                <dt>Телефон</dt>
                <dd>{contacts.phone}</dd>
              </>
            )}
            {contacts.email && (
              <>
                <dt>Имейл</dt>
                <dd>{contacts.email}</dd>
              </>
            )}
            {contacts.address && (
              <>
                <dt>Адрес</dt>
                <dd>{contacts.address}</dd>
              </>
            )}
          </dl>
        </section>
      )}

      {character.tags && character.tags.length > 0 && (
        <ul className={styles.tags} aria-label="Етикети">
          {character.tags.map((tag) => (
            <li key={tag}>{tag}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

function MissingScreen() {
  const { caseId } = useParams()
  const { back } = usePhoneNavigation(caseId ?? '')

  return (
    <div className={styles.contact}>
      <p className={styles.empty}>Този човек не е наличен.</p>
      <ScreenBack onClick={() => back(paths.phoneApp(caseId ?? '', 'contacts', 'all'))}>
        Контакти
      </ScreenBack>
    </div>
  )
}
