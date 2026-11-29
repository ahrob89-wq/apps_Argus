export default function ArgusMark({ size = 22, className = '' }) {
  return (
    <svg
      className={`argus-mark-art ${className}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Sharp raven silhouette: prominent beak, sleek head, angled wing & pointed tail */}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M14.2 3.2C12.3 3.2 10.9 4.5 10.4 6.2L4.2 9.4C6.1 10.2 7.4 11 8.3 12.1L2.2 18.6L6.8 17.2L4.6 21L11.4 16.2C14.3 15.6 16.2 13.3 16.4 10.1L16.5 9.1L22.2 7.2L17.1 5.2C16.5 3.9 15.5 3.2 14.2 3.2ZM14.6 5.5C15.1 5.5 15.5 5.9 15.5 6.4C15.5 6.9 15.1 7.3 14.6 7.3C14.1 7.3 13.7 6.9 13.7 6.4C13.7 5.9 14.1 5.5 14.6 5.5Z"
      />
    </svg>
  );
}
