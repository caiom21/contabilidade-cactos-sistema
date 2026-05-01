'use client';

/**
 * @since v11.0 — RecoveryBadge
 * Visual indicator for fiscal credit recovery opportunities.
 *
 * Displays a purple badge when ICMS_XML > ICMS_Engine (client paid more
 * than legally required → opportunity to recover overpaid tax).
 * Displays a red badge when ICMS_Engine > ICMS_XML (divergência contra o cliente).
 */

interface RecoveryBadgeProps {
  opportunity: boolean;
  /** When true: icmsCalculado > icmsXml (divergência — engine found higher value) */
  divergent?:  boolean;
  /** Compact mode for table cells */
  compact?:    boolean;
}

export function RecoveryBadge({ opportunity, divergent, compact }: RecoveryBadgeProps) {
  if (!opportunity && !divergent) return null;

  // Recovery: XML > Engine — client paid too much
  if (opportunity) {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full font-semibold
          bg-purple-500/15 text-purple-300 border border-purple-500/30
          shadow-[inset_0_0_12px_rgba(168,85,247,0.08)]
          ${compact ? 'px-2 py-0.5 text-xs' : 'px-3 py-1 text-sm'}`}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-pulse" />
        {compact ? 'Recuperação' : 'Tese de Recuperação'}
      </span>
    );
  }

  // Divergência: Engine > XML — engine found client should have paid more
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-semibold
        bg-red-500/15 text-red-300 border border-red-500/30
        ${compact ? 'px-2 py-0.5 text-xs' : 'px-3 py-1 text-sm'}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
      Divergência
    </span>
  );
}
