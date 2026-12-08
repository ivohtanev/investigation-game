import {
  createContext,
  useContext,
  useEffect,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from 'react'
import { clsx } from 'clsx'
import Markdown, { type Components } from 'react-markdown'
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize'
import remarkDirective from 'remark-directive'
import remarkGfm from 'remark-gfm'
import { useCaseContent } from '@/domain/content/useCaseContent'
import { evaluateCondition } from '@/domain/content/conditions'
import { findWebPageInList } from '@/domain/discovery/url'
import { useGameStore } from '@/domain/game/store'
import { AudioPlayer } from '@/renderers/audio/AudioPlayer'
import { GateForm } from '@/renderers/gate/GateForm'
import { PinButton } from '@/ui/PinButton'
import styles from './MarkdownView.module.css'

type MarkdownViewProps = {
  children: string
  className?: string
  onOpenUrl?: (url: string) => void
}

type DirectiveNode = {
  type: string
  name?: string
  value?: string
  attributes?: Record<string, unknown> | null
  data?: Record<string, unknown>
  children?: DirectiveNode[]
}

const DIRECTIVE_TAGS: Record<string, 'aside' | 'div' | 'figure'> = {
  evidence: 'aside',
  note: 'aside',
  redact: 'div',
  figure: 'figure',
  'photo-grid': 'div',
  audio: 'div',
  gate: 'div',
}

function directiveText(children: DirectiveNode[] | undefined): string {
  return children?.map((child) => child.value ?? '').join('') ?? ''
}

/**
 * Turns supported `remark-directive` nodes into safe HTML elements and turns
 * unsupported text directives back into plain text. Without the second part,
 * ordinary text such as `20:54` is parsed as a text directive and rendered as
 * an element, which can produce invalid nesting like `<p><div>`.
 */
function transformDirectives(node: DirectiveNode): void {
  if (node.type === 'containerDirective' || node.type === 'leafDirective') {
    const name = node.name
    if (name && name in DIRECTIVE_TAGS) {
      const properties: Record<string, unknown> = {
        className: ['md-directive', `md-${name}`],
        'data-directive': name,
      }

      for (const [key, value] of Object.entries(node.attributes ?? {})) {
        if (value !== null && value !== undefined) {
          properties[`data-${key}`] = String(value)
        }
      }

      node.data = {
        ...(node.data ?? {}),
        hName: DIRECTIVE_TAGS[name],
        hProperties: properties,
      }
    }
  }

  if (!node.children) {
    return
  }

  node.children = node.children.flatMap((child) => {
    if (child.type === 'textDirective') {
      return [{ type: 'text', value: `:${child.name ?? ''}${directiveText(child.children)}` }]
    }

    transformDirectives(child)
    return [child]
  })
}

function remarkDirectiveElements() {
  return (tree: unknown) => {
    transformDirectives(tree as DirectiveNode)
  }
}

const sanitizeSchema = {
  ...defaultSchema,
  tagNames: [...(defaultSchema.tagNames ?? []), 'aside', 'figure', 'figcaption'],
  attributes: {
    ...defaultSchema.attributes,
    a: [...(defaultSchema.attributes?.a ?? []), 'target', 'rel'],
    div: [
      ...(defaultSchema.attributes?.div ?? []),
      'className',
      'data-directive',
      'data-id',
      'data-title',
      'data-until',
      'data-caption',
    ],
    aside: [
      ...(defaultSchema.attributes?.aside ?? []),
      'className',
      'data-directive',
      'data-id',
      'data-title',
      'data-kind',
    ],
    figure: [
      ...(defaultSchema.attributes?.figure ?? []),
      'className',
      'data-directive',
      'data-src',
      'data-caption',
    ],
    img: [...(defaultSchema.attributes?.img ?? []), 'loading'],
  },
}

const LinkHandlerContext = createContext<((url: string) => void) | undefined>(undefined)

function dataAttribute(props: unknown, name: string): string | undefined {
  const value = (props as Record<string, unknown>)[`data-${name}`]
  return typeof value === 'string' ? value : undefined
}

type AnchorProps = ComponentPropsWithoutRef<'a'> & { node?: unknown }
type ImageProps = ComponentPropsWithoutRef<'img'> & { node?: unknown }
type AsideProps = ComponentPropsWithoutRef<'aside'> & { node?: unknown }
type FigureProps = ComponentPropsWithoutRef<'figure'> & { node?: unknown }
type DivProps = ComponentPropsWithoutRef<'div'> & { node?: unknown }

function plainText(children: ReactNode): string {
  if (typeof children === 'string' || typeof children === 'number') {
    return String(children)
  }
  if (Array.isArray(children)) {
    return children.map(plainText).join('')
  }
  if (children && typeof children === 'object' && 'props' in children) {
    return plainText((children as { props?: { children?: ReactNode } }).props?.children)
  }
  return ''
}

function MarkdownLink({ href, children, node: _node, ...props }: AnchorProps) {
  const onOpenUrl = useContext(LinkHandlerContext)
  const content = useCaseContent()
  const dispatch = useGameStore((state) => state.dispatch)
  const isWebLink = typeof href === 'string' && /^https?:\/\//i.test(href)
  const label = plainText(children).trim()

  // A rendered link is a discovered link: record it in the browser bookmarks.
  useEffect(() => {
    if (!isWebLink || typeof href !== 'string') {
      return
    }

    const target = findWebPageInList(content.pages ?? [], href)
    dispatch({
      type: 'BOOKMARK_URL',
      url: href,
      ...(label ? { label } : {}),
      ...(target ? { siteName: target.site.name } : {}),
      source: 'system',
    })
  }, [content.pages, dispatch, href, isWebLink, label])

  if (isWebLink && onOpenUrl) {
    return (
      <button type="button" className={styles.linkButton} onClick={() => onOpenUrl(href)}>
        {children}
      </button>
    )
  }

  return (
    <a {...props} href={href} target={isWebLink ? '_blank' : undefined} rel="noreferrer">
      {children}
    </a>
  )
}

function MarkdownImage({ src, alt, node: _node, ...props }: ImageProps) {
  const { assetUrl } = useCaseContent()
  const resolved = typeof src === 'string' ? assetUrl(src) : undefined

  return <img {...props} src={resolved} alt={alt ?? ''} loading="lazy" />
}

function MarkdownEvidence({ children, className, node: _node, ...props }: AsideProps) {
  const title = dataAttribute(props, 'title')
  const evidenceId = dataAttribute(props, 'id')
  const { evidenceById } = useCaseContent()
  const evidenceIds = useGameStore((state) => state.game.investigation.evidenceIds)
  const dispatch = useGameStore((state) => state.dispatch)
  const catalogued = evidenceId ? evidenceById?.has(evidenceId) : false
  const onBoard = evidenceId ? evidenceIds.includes(evidenceId) : false

  return (
    <aside className={clsx(styles.evidence, className)} {...props}>
      {title && <p className={styles.directiveTitle}>{title}</p>}
      {children}
      {evidenceId && catalogued && (
        <div className={styles.evidenceAction}>
          {onBoard ? (
            <p className={styles.evidenceStatus}>
              <span aria-hidden="true">✓</span> Закачено на дъската
            </p>
          ) : (
            <PinButton
              onClick={() => dispatch({ type: 'ADD_EVIDENCE', evidenceId, source: 'player' })}
            >
              Закачи на дъската
            </PinButton>
          )}
        </div>
      )}
    </aside>
  )
}

function MarkdownFigure({ children, className, node: _node, ...props }: FigureProps) {
  const { assetUrl } = useCaseContent()
  const src = dataAttribute(props, 'src')
  const caption = dataAttribute(props, 'caption')

  return (
    <figure className={clsx(styles.figure, className)} {...props}>
      {src && <img src={assetUrl(src)} alt={caption ?? ''} loading="lazy" />}
      {(caption || children) && (
        <figcaption>
          {caption}
          {children}
        </figcaption>
      )}
    </figure>
  )
}

function MarkdownDiv({ children, className, node: _node, ...props }: DivProps) {
  const directive = dataAttribute(props, 'directive')
  const { gatesById } = useCaseContent()
  const solvedGates = useGameStore((state) => state.game.gates.solved)

  if (directive === 'audio') {
    const clipId = dataAttribute(props, 'id')
    const caption = dataAttribute(props, 'caption')
    if (clipId) {
      return <AudioPlayer clipId={clipId} caption={caption} />
    }
  }

  if (directive === 'gate') {
    const gateId = dataAttribute(props, 'id')
    const gate = gateId ? gatesById?.get(gateId) : undefined
    if (gate && !solvedGates.includes(gate.id)) {
      return <GateForm gate={gate} />
    }
    return <div className={className}>{children}</div>
  }

  if (directive === 'redact') {
    return (
      <RedactedBlock className={className} {...props}>
        {children}
      </RedactedBlock>
    )
  }

  if (directive === 'photo-grid') {
    return <div className={styles.photoGrid}>{children}</div>
  }

  return (
    <div className={className} {...props}>
      {children}
    </div>
  )
}

function RedactedBlock({ children, className, ...props }: DivProps & { children?: ReactNode }) {
  const { game } = useGameStore()
  const until = dataAttribute(props, 'until')
  const condition = until?.startsWith('flag:')
    ? { flag: until.slice(5) }
    : until?.startsWith('gate:')
      ? { gateSolved: until.slice(5) }
      : undefined
  const revealed = evaluateCondition(condition, game)

  if (revealed) {
    return (
      <div className={clsx(styles.redacted, styles.revealed, className)} {...props}>
        {children}
      </div>
    )
  }

  return (
    <div className={clsx(styles.redacted, className)} aria-label="Скрито до отключване" {...props}>
      <span aria-hidden="true">{children}</span>
    </div>
  )
}

const components: Components = {
  a: MarkdownLink,
  img: MarkdownImage,
  aside: MarkdownEvidence,
  figure: MarkdownFigure,
  div: MarkdownDiv,
}

export function MarkdownView({ children, className, onOpenUrl }: MarkdownViewProps) {
  return (
    <LinkHandlerContext.Provider value={onOpenUrl}>
      <div className={clsx(styles.markdown, className)}>
        <Markdown
          remarkPlugins={[remarkGfm, remarkDirective, remarkDirectiveElements]}
          rehypePlugins={[[rehypeSanitize, sanitizeSchema]]}
          components={components}
        >
          {children}
        </Markdown>
      </div>
    </LinkHandlerContext.Provider>
  )
}
