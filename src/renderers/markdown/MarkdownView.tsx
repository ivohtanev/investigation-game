import { createContext, useContext, type ComponentPropsWithoutRef, type ReactNode } from 'react'
import { clsx } from 'clsx'
import Markdown, { type Components } from 'react-markdown'
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize'
import remarkDirective from 'remark-directive'
import remarkGfm from 'remark-gfm'
import { useCaseContent } from '@/domain/content/CaseContentProvider'
import { evaluateCondition } from '@/domain/content/conditions'
import { useGameStore } from '@/domain/game/store'
import styles from './MarkdownView.module.css'

type MarkdownViewProps = {
  children: string
  className?: string
  onOpenUrl?: (url: string) => void
}

type DirectiveNode = {
  type: string
  name?: string
  attributes?: Record<string, unknown> | null
  data?: Record<string, unknown>
  children?: DirectiveNode[]
}

const DIRECTIVE_TAGS: Record<string, 'aside' | 'div' | 'figure'> = {
  evidence: 'aside',
  note: 'aside',
  redact: 'div',
  figure: 'figure',
}

function walk(node: DirectiveNode, visit: (node: DirectiveNode) => void): void {
  visit(node)
  node.children?.forEach((child) => walk(child, visit))
}

/**
 * Turns `remark-directive` nodes into safe HTML elements that the custom
 * components below can render. Directives never produce raw HTML.
 */
function remarkDirectiveElements() {
  return (tree: unknown) => {
    walk(tree as DirectiveNode, (node) => {
      if (node.type !== 'containerDirective' && node.type !== 'leafDirective') {
        return
      }

      const name = node.name
      if (!name || !(name in DIRECTIVE_TAGS)) {
        return
      }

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
    })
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
      'data-title',
      'data-until',
    ],
    aside: [
      ...(defaultSchema.attributes?.aside ?? []),
      'className',
      'data-directive',
      'data-title',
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

function MarkdownLink({ href, children, node: _node, ...props }: AnchorProps) {
  const onOpenUrl = useContext(LinkHandlerContext)
  const isWebLink = typeof href === 'string' && /^https?:\/\//i.test(href)

  if (isWebLink && onOpenUrl) {
    return (
      <button
        type="button"
        className={styles.linkButton}
        onClick={() => onOpenUrl(href)}
        {...props}
      >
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

function MarkdownEvidence({
  children,
  className,
  node: _node,
  ...props
}: AsideProps) {
  const title = dataAttribute(props, 'title')

  return (
    <aside className={clsx(styles.evidence, className)} {...props}>
      {title && <p className={styles.directiveTitle}>{title}</p>}
      {children}
    </aside>
  )
}

function MarkdownFigure({
  children,
  className,
  node: _node,
  ...props
}: FigureProps) {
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

function MarkdownDiv({
  children,
  className,
  node: _node,
  ...props
}: DivProps) {
  const directive = dataAttribute(props, 'directive')

  if (directive === 'redact') {
    return (
      <RedactedBlock className={className} {...props}>
        {children}
      </RedactedBlock>
    )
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
  const condition = until?.startsWith('flag:') ? { flag: until.slice(5) } : undefined
  const revealed = evaluateCondition(condition, game)

  if (revealed) {
    return (
      <div className={clsx(styles.redacted, styles.revealed, className)} {...props}>
        {children}
      </div>
    )
  }

  return (
    <div
      className={clsx(styles.redacted, className)}
      aria-label="Скрито до отключване"
      {...props}
    >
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
