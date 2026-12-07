import type { WebPage } from '@/domain/content/schemas'
import { useCaseContent } from '@/domain/content/useCaseContent'
import { useGameStore } from '@/domain/game/store'
import { GateForm } from '@/renderers/gate/GateForm'
import { MarkdownView } from '@/renderers/markdown/MarkdownView'
import styles from './WebPageView.module.css'

type WebPageViewProps = {
  page: WebPage
  className?: string
  onOpenUrl?: (url: string) => void
}

/** Markdown-only fake website renderer (no HTML, no scripts). */
export function WebPageView({ page, className, onOpenUrl }: WebPageViewProps) {
  const { gatesById, pagesById } = useCaseContent()
  const solvedGates = useGameStore((state) => state.game.gates.solved)
  const gate = page.gateId ? gatesById?.get(page.gateId) : undefined
  const locked = Boolean(gate && !solvedGates.includes(gate.id))

  const handleGateSolved = () => {
    if (!gate?.successPageId || !onOpenUrl) {
      return
    }
    const target = pagesById.get(gate.successPageId)
    if (target) {
      onOpenUrl(target.url)
    }
  }

  return (
    <article className={className}>
      <header className={styles.siteHeader}>
        <span className={styles.siteName}>{page.site.name}</span>
        <span className={styles.siteUrl}>{page.url}</span>
      </header>

      <div className={styles.page}>
        <p className={styles.eyebrow}>{page.site.name}</p>
        <h1 className={styles.title}>{page.title}</h1>

        {locked && gate ? (
          <GateForm gate={gate} onSolved={handleGateSolved} />
        ) : (
          <>
            <MarkdownView onOpenUrl={onOpenUrl}>{page.body}</MarkdownView>

            {page.links && page.links.length > 0 && (
              <footer className={styles.links}>
                <p className={styles.linksTitle}>Връзки</p>
                <ul>
                  {page.links.map((link) => (
                    <li key={`${link.label}-${link.url}`}>
                      {onOpenUrl ? (
                        <button
                          type="button"
                          className={styles.linkButton}
                          onClick={() => onOpenUrl(link.url)}
                        >
                          {link.label}
                        </button>
                      ) : (
                        link.label
                      )}
                    </li>
                  ))}
                </ul>
              </footer>
            )}
          </>
        )}
      </div>
    </article>
  )
}
