/**
 * Badge ufficiale Firebase (nuovo logo fiamma 2024+ e wordmark geometrico)
 * adattivo sia in Light che in Dark mode.
 */
export default function FirebaseBadge({ prefix = 'Powered by', size = 'sm' }) {
  const iconClass = size === 'md' ? 'h-[22px] w-[22px]' : 'h-4 w-4';
  const prefixClass = size === 'md' ? 'text-[14px]' : 'text-[12px]';
  const textClass = size === 'md' ? 'text-[16px]' : 'text-[13px]';
  const outerGap = size === 'md' ? 'gap-[7px]' : 'gap-1.5';
  const innerGap = size === 'md' ? 'gap-[5px]' : 'gap-1';

  return (
    <span className={`font-display inline-flex items-center leading-none ${outerGap}`}>
      {prefix && (
        <span
          className={`${prefixClass} font-medium leading-none`}
          style={{ color: 'var(--md-on-surface-variant)' }}
        >
          {prefix}
        </span>
      )}
      <span className={`inline-flex items-center ${innerGap}`}>
        {/* Nuovo logo fiamma Firebase */}
        <svg
          viewBox="0 0 32 32"
          className={`${iconClass} block shrink-0`}
          aria-hidden="true"
        >
          {/* Fiamma posteriore rosso-arancio */}
          <path
            d="M16.6 2.2c-.3-.3-.9-.2-1.1.2-2.2 4.1-4.9 8.7-5.9 12.6-.9 3.6.2 7.6 3.1 10.3 2.5 2.4 6.1 3.3 9.5 2.2 4.3-1.4 7-5.8 6.4-10.5-.5-4.3-3.4-8.4-6.7-11.2-1.7-1.4-3.7-2.6-5.3-3.6z"
            fill="#DD2C00"
          />
          {/* Fiamma anteriore giallo-oro */}
          <path
            d="M11.6 11.4c-.3-.2-.7-.1-.9.2-2.9 3.6-4.2 7.5-3.2 11.4 1.1 4.2 4.9 6.9 9.1 6.7 1.7-.1 3.3-.6 4.6-1.5-2.7-1.4-4.7-4-5.2-7.1-.6-3.4.3-6.6 1.9-9.1-1.9-.9-4.1-1.1-6.3-.6z"
            fill="#FFC400"
          />
          {/* Zona di sovrapposizione arancione caldo */}
          <path
            d="M15.6 12.2c-1.8 2.8-2.6 6.2-1.8 9.6.7 2.8 2.6 5.1 5.1 6.3 1.1-.5 2.1-1.3 2.8-2.3-2.9-1.9-4.6-5.3-4.3-8.9.2-1.7.7-3.3 1.4-4.7-1.1-.3-2.2-.3-3.2 0z"
            fill="#FF9100"
          />
        </svg>
        <span
          className={`font-display ${textClass} font-medium leading-none tracking-[-0.02em]`}
          style={{ color: 'var(--md-on-surface)' }}
        >
          Firebase
        </span>
      </span>
    </span>
  );
}

