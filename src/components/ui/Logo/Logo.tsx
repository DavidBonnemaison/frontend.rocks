import React from 'react';
import './Logo.css';

export interface LogoProps {
  variant?: 'wordmark' | 'mark';
  height?: number;
  className?: string;
}

const WORDMARK_VIEWBOX = { width: 662, height: 86 } as const;
const MARK_VIEWBOX = { width: 128, height: 128 } as const;

const WORDMARK_PATH =
  'M28 40v33l7 2v3h-28v-3l6-2v-31l-9-3v-2l9-4q0-7 2-11 2-6 6-9t10-5 11-2q4 0 6 1t4 1 2 2 1 3q0 2-2 4t-4 2q-2 0-3-1t-3-3-3-2-4-1q-2 0-4 1t-3 4-1 6v10h14l-1 7h-13zm51-8q3 0 4 2t2 5q0 3-2 5t-5 2q-2 0-4-1t-3 0q-1-1-3-1-1 0-2 1-1 0-2 0v28l7 2v3h-28v-3l7-2v-28q-1-1-2-2t-2-2-3-1v-2l17-6h2l2 8q1-1 2-1 2-3 4-4t5-2 4-1zm31 41q3 0 5-1t3-5 1-9q0-7-1-11t-3-7-6-2q-2 0-4 1t-3 5-2 10q0 6 1 10t4 7 5 2zm-1 6q-7 0-13-3t-8-8-3-12q0-7 3-13t9-8 13-3q7 0 13 3t8 8 3 12q0 7-3 13t-9 8-13 3zm60-1v-3l5-2v-24q0-2 0-3t-3-3q-2 0-4 0-3 0-6 0-1 1-2 2v28l5 2v3h-26v-3l6-2v-28q-1-2-3-3t-4-2v-2l17-6h2l2 8q2-1 4-3 2-2 5-3t4-2 4 0q7 0 11 4t3 12v25l6 2v3h-26zm48-38v24q0 3 2 4t6 2q2 0 4-1t5-1v4q-4 2-7 4t-5 2-5 1q-4 0-8-1t-5-5-2-7v-23l-7-6v-2q2-1 3-2t4-2 4-3 4-2q2-2 3-3h4v10h16l-1 7h-15zm41-8q6 0 11 2t6 8q3 5 3 12h-29q0 4 2 7 1 4 5 6t8 2q3 0 5 0t4-2q2 0 4-2l1 4q-3 3-6 5t-7 4-7 1q-7 0-12-3t-8-8-3-12q0-7 3-12t8-9 12-3zm-9 17l15-1q0-3-1-5-1-3-2-4t-4-2q-2 0-4 2t-3 4q-1 2-1 6zm64 29v-3l5-2v-24q0-2 0-3t-3-3q-1 0-4 0-3 0-5 0-2 1-3 2v28l5 2v3h-26v-3l6-2v-28q-1-2-3-3t-4-2v-2l17-6h2l2 8q2-1 4-3 2-2 5-3t4-2 4 0q7 0 11 4t3 12v25l6 2v3h-26zm64 1l-1-6q-2 2-4 3-2 1-4 2t-4 1-3 0q-6 0-11-3t-6-7-2-11q0-7 2-11t6-8 8-5 10-2q3 0 5 0 1 0 2 1v-14q0-1-2-2t-2-1q-2-1-3-2v-3l21-5h2l-1 11v51q0 1 1 2t2 1 2 1 2 1v2l-18 4h-2zm-2-10v-22q0-4-2-7t-6-2q-3 0-5 2t-4 5-1 10q0 5 1 9t4 5 6 2q2 0 5-1 1 0 2-1zM459 32q4 0 5 2t2 5q0 3-2 5t-5 2q-2 0-4-1t-3 0q-1-1-3-1-1 0-2 1-1 0-2 0v28l7 2v3h-28v-3l7-2v-28q-1-1-2-2t-3-2-2-1v-2l17-6h2l2 8q1-1 2-1 2-3 4-4t5-2 3-1zm32 41q2 0 4-1t4-5 1-9q0-7-1-11t-4-7-5-2q-2 0-4 1t-4 5-1 10q0 6 1 10t4 7 5 2zm-1 6q-7 0-13-3t-8-8-3-12q0-7 3-13t9-8 13-3q7 0 13 3t8 8 3 12q0 7-3 13t-9 8-13 3zm57-47q5 0 8 1t5 3 1 4q0 1-1 3t-2 2-3 1q-2 0-3-1t-3-2-3-2-2-3q-1 0-3 0-2 0-4 1t-3 4-1 8q0 6 2 10t5 6 8 2q3 0 6-1t6-3l1 4q-3 3-7 6t-6 3-7 1q-6 0-11-3t-8-8-3-11q0-6 2-10t5-8 9-5 12-2zm37 24v17l6 2v3h-27v-3l6-2v-53q-1-1-2-2t-2-2-4-2v-3l22-5h2l-1 11v33h6l13-12-6-2v-3h21v3l-7 2-12 10 18 25 5 2v3h-25v-3l3-1-12-18h-4zm57-24q4 0 7 0t6 2l1 13h-4l-5-9q0 0-1-1-2 0-4 0-4 0-6 1t-2 4q0 2 1 3t4 2 6 2q4 1 6 3t4 3 3 4 0 5q0 5-2 8t-7 5-11 2q-4 0-7 0t-7-2l-1-13h3l6 10q1 0 1 0 2 0 3 0 5 0 8-1t2-5q0-2 0-3t-3-2q-1-1-3-1t-6-2q-4-1-6-3t-4-5-1-6q0-4 3-8t6-4q5-2 10-2z';

const MARK_PATH =
  'M40 63v29l6 3v2h-26v-2l6-3v-28l-8-3v-2l8-3q0-6 2-11 2-5 6-8t8-4 11-2q3 0 5 0t4 2 2 2 1 2q0 3-2 4t-4 2q-1 0-3-1t-2-2q-2-2-3-2t-4-1q-2 0-4 1t-2 3-1 5v10h13l-1 7h-12zm45-8q3 0 5 2t1 4q0 3-2 5t-4 2q-2 0-3-1t-3 0q-1-1-3-1-1 0-2 0-1 1-2 1v25l7 3v2h-26v-2l6-3v-25q-1-1-2-2t-2-1-2-2v-2l16-5h2l1 8q1-1 2-2 2-2 4-3t4-2 3-1z';

export function Logo({ variant = 'wordmark', height = 28, className }: LogoProps) {
  const isMark = variant === 'mark';
  const box = isMark ? MARK_VIEWBOX : WORDMARK_VIEWBOX;
  const width = Math.round((height * box.width) / box.height);
  const classes = className ? `logo ${className}` : 'logo';

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${box.width} ${box.height}`}
      width={width}
      height={height}
      style={{ height: `${height}px` }}
      role="img"
      aria-label="frontend.rocks"
      className={classes}
      data-variant={variant}
    >
      <path fill="currentColor" d={isMark ? MARK_PATH : WORDMARK_PATH} />
      {isMark ? (
        <rect x="96" y="83" width="14" height="14" fill="var(--color-accent)" />
      ) : (
        <rect x="404" y="65" width="14" height="14" fill="var(--color-accent)" />
      )}
    </svg>
  );
}
