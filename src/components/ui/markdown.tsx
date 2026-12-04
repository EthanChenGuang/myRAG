import { cn } from "@/lib/utils"
import { marked } from "marked"
import { memo, useId, useMemo } from "react"
import ReactMarkdown, { Components, type Options } from "react-markdown"
import remarkGfm from "remark-gfm"
import { CodeBlock, CodeBlockCode } from "./code-block"
import { useTextSize } from "@/components/providers/text-size-provider"
import { useFont } from "@/components/providers/font-provider"
import { imageLinkHref, isAllowedImageUrl } from "@/lib/safe-image-hosts"
import { partLabelOf, soleText } from "@/lib/chat/part-labels"
import { PART_LABEL_ICONS } from "./part-label-icon"

export type MarkdownProps = {
  children: string
  id?: string
  className?: string
  components?: Partial<Components>
  rehypePlugins?: Options["rehypePlugins"]
}

function parseMarkdownIntoBlocks(markdown: string): string[] {
  const tokens = marked.lexer(markdown)
  return tokens.map((token) => token.raw)
}

function extractLanguage(className?: string): string {
  if (!className) return "plaintext"
  const match = className.match(/language-(\w+)/)
  return match ? match[1] : "plaintext"
}

const IMAGE_ALLOWLIST = process.env.NEXT_PUBLIC_RAG_IMAGE_ALLOWLIST === "true"

const ImageComponent: Components["img"] = function ImageComponent({ src, alt, title }) {
  if (typeof src === "string" && isAllowedImageUrl(src)) {
    return (
      <img
        src={src}
        alt={alt ?? ""}
        title={title}
        referrerPolicy="no-referrer"
        loading="lazy"
      />
    )
  }
  const href = imageLinkHref(src)
  const label = alt || href || ""
  if (!href) return <span>{label}</span>
  return (
    <a
      href={href}
      title={title}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className="underline underline-offset-2 hover:decoration-2 break-all"
    >
      {label}
    </a>
  )
}

const INITIAL_COMPONENTS: Partial<Components> = {
  ...(IMAGE_ALLOWLIST ? { img: ImageComponent } : {}),
  code: function CodeComponent({ className, children, ...props }) {
    const isInline =
      !props.node?.position?.start.line ||
      props.node?.position?.start.line === props.node?.position?.end.line

    if (isInline) {
      return (
        <span
          className={cn(
            "bg-primary-foreground rounded-sm px-1 font-mono text-sm",
            className
          )}
          {...props}
        >
          {children}
        </span>
      )
    }

    const language = extractLanguage(className)

    return (
      <CodeBlock className={className}>
        <CodeBlockCode code={children as string} language={language} />
      </CodeBlock>
    )
  },
  pre: function PreComponent({ children }) {
    return <>{children}</>
  },
  strong: function StrongComponent({ children }) {
    const label = partLabelOf(soleText(children))
    if (!label) return <strong>{children}</strong>
    const Icon = PART_LABEL_ICONS[label.key]
    return (
      <strong>
        <span data-part-label={label.key} className="inline-flex items-center gap-1">
          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
          {children}
        </span>
      </strong>
    )
  },
}

const MemoizedMarkdownBlock = memo(
  function MarkdownBlock({
    content,
    components = INITIAL_COMPONENTS,
    className,
    rehypePlugins,
  }: {
    content: string
    components?: Partial<Components>
    className?: string
    rehypePlugins?: Options["rehypePlugins"]
  }) {
    const { textSize } = useTextSize()
    const { fontFamily } = useFont()

    return (
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={rehypePlugins}
        components={components}
        className={cn(
          className,
          `text-size-${textSize}`,
          `font-${fontFamily}`
        )}
      >
        {content}
      </ReactMarkdown>
    )
  },
  function propsAreEqual(prevProps, nextProps) {
    return prevProps.content === nextProps.content && prevProps.rehypePlugins === nextProps.rehypePlugins
  }
)

MemoizedMarkdownBlock.displayName = "MemoizedMarkdownBlock"

function MarkdownComponent({
  children,
  id,
  className,
  components = INITIAL_COMPONENTS,
  rehypePlugins,
}: MarkdownProps) {
  const generatedId = useId()
  const blockId = id ?? generatedId
  const blocks = useMemo(() => parseMarkdownIntoBlocks(children), [children])

  return (
    <>
      {blocks.map((block, index) => (
        <MemoizedMarkdownBlock
          key={`${blockId}-block-${index}`}
          content={block}
          components={components}
          className={className}
          rehypePlugins={rehypePlugins}
        />
      ))}
    </>
  )
}

const Markdown = memo(MarkdownComponent)
Markdown.displayName = "Markdown"

export { Markdown }
