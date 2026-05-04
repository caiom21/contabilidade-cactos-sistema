'use client';

import React, {
  useRef, useState, useEffect, useCallback
} from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { middleEllipsis } from '@/lib/text-utils';

export type TextVariant = 'end' | 'middle';

interface AdaptiveTextProps {
  text:         string;
  variant?:     TextVariant;
  tailChars?:   number;
  metadata?:    string;
  onRemove?:    () => void;
  icon?:        React.ReactNode;
  className?:   string;
  removeLabel?: string;
  as?:          'div' | 'span' | 'li';
  /** When true, removes decorative background/border/padding — use inside table cells or list items */
  bare?:        boolean;
}

export function AdaptiveText({
  text,
  variant      = 'end',
  tailChars    = 12,
  metadata,
  onRemove,
  icon,
  className,
  removeLabel  = 'Remover',
  as: Tag      = 'div',
  bare         = false,
}: AdaptiveTextProps) {

  const containerRef = useRef<HTMLDivElement>(null);
  const textRef      = useRef<HTMLSpanElement>(null);
  const [displayed, setDisplayed] = useState(text);

  // Resolve a fonte CSS ativa do elemento de texto
  const getFont = useCallback((): string => {
    if (!textRef.current) return '14px Inter, sans-serif';
    const s = window.getComputedStyle(textRef.current);
    return `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
  }, []);

  const recalculate = useCallback(() => {
    if (variant !== 'middle' || !containerRef.current) return;

    // Largura disponível = contêiner - ícone - metadado - controle - gaps
    const containerW = containerRef.current.offsetWidth;
    const iconW      = icon     ? 28  : 0;  // 20px icon + 8px gap
    const metaW      = metadata ? (metadata.length * 7.5 + 16) : 0;
    const removeW    = onRemove ? 40  : 0;  // 24px icon + 16px safe zone
    const gaps       = 16;

    const available = Math.max(60, containerW - iconW - metaW - removeW - gaps);
    setDisplayed(middleEllipsis(text, available, getFont(), tailChars));
  }, [text, variant, tailChars, metadata, onRemove, icon, getFont]);

  useEffect(() => {
    if (variant === 'end') { setDisplayed(text); return; }
    recalculate();

    // Re-calcular ao redimensionar o contêiner
    const ro = new ResizeObserver(recalculate);
    if (containerRef.current) ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, [variant, text, recalculate]);

  return (
    <Tag
      ref={containerRef as any}
      className={cn(
        'flex items-center gap-2 min-w-0 w-full',
        !bare && 'rounded-md px-3 py-2',
        !bare && 'bg-[#1e1e2e]/50 border border-[#313244]',
        className,
      )}
    >
      {/* Ícone de tipo (opcional) */}
      {icon && (
        <span className="shrink-0 text-muted-foreground" aria-hidden>
          {icon}
        </span>
      )}

      {/* Texto principal */}
      <span
        ref={textRef}
        title={text}           /* tooltip nativo para mouse */
        aria-label={text}      /* acessibilidade */
        className={cn(
          'flex-1 min-w-0 font-mono text-sm',
          'text-foreground',
          variant === 'end'    && 'truncate',
          variant === 'middle' && 'block whitespace-nowrap overflow-hidden',
        )}
      >
        {displayed}
      </span>

      {/* Metadado (tamanho, data, etc.) */}
      {metadata && (
        <span
          className="shrink-0 text-xs text-muted-foreground font-mono pl-2"
          aria-hidden  /* lido junto com aria-label do texto */
        >
          {metadata}
        </span>
      )}

      {/* Botão de remoção — sempre no extremo direito */}
      {onRemove && (
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onRemove(); }}
          aria-label={`${removeLabel}: ${text}`}
          className={cn(
            'shrink-0 ml-2',
            'flex items-center justify-center',
            'w-6 h-6 rounded-full',
            'text-muted-foreground',
            'hover:bg-destructive/15',
            'hover:text-destructive',
            'focus-visible:outline-none',
            'focus-visible:ring-2 focus-visible:ring-accent',
            'transition-colors duration-150',
          )}
        >
          <X size={14} strokeWidth={2.5} />
        </button>
      )}
    </Tag>
  );
}
