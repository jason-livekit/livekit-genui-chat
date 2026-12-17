'use client';

import type { ReactNode } from 'react';
import { Highlight, type Language } from 'prism-react-renderer';

import { prismTheme } from '../lib/prism-theme';
import { cn } from '../lib/utils';

export interface CodeSnippetProps {
  /** The code to render. Lines separated by `\n`. */
  content: string;
  /** Prism language. Defaults to `markup` (HTML/XML), which ships in prism-react-renderer. */
  language?: Language;
  className?: string;
  /** Rendered absolutely in the top-right corner, typically a CopyToClipboard. */
  actions?: ReactNode;
  /** Render a left gutter with 1-based line numbers. Off by default. */
  showLineNumbers?: boolean;
}

export function CodeSnippet({
  content,
  language = 'markup',
  className,
  actions,
  showLineNumbers = false,
}: CodeSnippetProps) {
  return (
    <Highlight code={content.trim()} language={language} theme={prismTheme}>
      {({ className: prismClassName, style, tokens, getLineProps, getTokenProps }) => (
        <div
          data-component="code-snippet"
          className={cn(
            'border-separator1 bg-bg2 relative w-full max-w-full overflow-hidden rounded-md border',
            className,
          )}
        >
          <pre
            tabIndex={0}
            style={style}
            className={cn(prismClassName, 'relative overflow-x-auto py-3 font-mono text-xs')}
          >
            {tokens.map((line, index) => {
              const { className: lineClassName, style: lineStyle } = getLineProps({ line });
              const code = line.map((token, tokenIndex) => (
                <span key={tokenIndex} {...getTokenProps({ token })} />
              ));
              if (showLineNumbers) {
                return (
                  <div
                    key={index}
                    className={cn(lineClassName, 'flex gap-3 px-3')}
                    style={lineStyle}
                  >
                    <span
                      aria-hidden="true"
                      className="text-fg4 shrink-0 text-right tabular-nums select-none"
                      style={{ minWidth: `${String(tokens.length).length}ch` }}
                    >
                      {index + 1}
                    </span>
                    <span className="flex-1">{code}</span>
                  </div>
                );
              }
              return (
                <div key={index} className={cn(lineClassName, 'px-3')} style={lineStyle}>
                  {code}
                </div>
              );
            })}
          </pre>
          {actions && <div className="absolute top-1 right-1 flex gap-1">{actions}</div>}
        </div>
      )}
    </Highlight>
  );
}
