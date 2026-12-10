import React from 'react';

/**
 * A dashed ring that marks a competency subsection as available. Paragon ships no
 * dashed-ring icon. It draws in `currentColor`.
 */
const AvailableIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    {...props}
  >
    <circle
      cx="12"
      cy="12"
      r="9"
      stroke="currentColor"
      strokeWidth="2"
      strokeDasharray="4 3"
    />
  </svg>
);

export default AvailableIcon;
