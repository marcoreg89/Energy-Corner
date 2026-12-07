import { useId } from 'react';

/**
 * Icona ufficiale Gemini 4-colori (stile Google / EPLAN Dashboard).
 */
export default function GeminiSparkleIcon({ size = 20 }) {
  const uid = useId().replace(/:/g, '');
  const gradId = `gemini-grad-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id={gradId} x1="2" y1="2" x2="26" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#EA4335" />
          <stop offset="33%" stopColor="#FBBC05" />
          <stop offset="66%" stopColor="#34A853" />
          <stop offset="100%" stopColor="#4285F4" />
        </linearGradient>
      </defs>
      <path
        d="M14 1.5C14.7 8.4 19.6 13.3 26.5 14C19.6 14.7 14.7 19.6 14 26.5C13.3 19.6 8.4 14.7 1.5 14C8.4 13.3 13.3 8.4 14 1.5Z"
        fill={`url(#${gradId})`}
      />
    </svg>
  );
}

