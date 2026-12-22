import ReactMarkdown from 'react-markdown'
import gfm from 'remark-gfm'
import highlight from 'rehype-highlight'
import 'highlight.js/styles/github-dark.css'
export function Markdown({ body }: { body: string }) {
  return (
    <div className="markdown">
      <ReactMarkdown
        skipHtml
        remarkPlugins={[gfm]}
        rehypePlugins={[highlight]}
        components={{
          img: () => null,
          a: ({ href, children }) =>
            href?.startsWith('https://') ? (
              <a className="link" href={href} rel="nofollow noreferrer ugc">
                {children}
              </a>
            ) : (
              <>{children}</>
            ),
        }}
      >
        {body}
      </ReactMarkdown>
    </div>
  )
}
