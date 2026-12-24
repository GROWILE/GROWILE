// Renders a document icon with an optional label.
type DocumentIconProps = {
  label?: string;
  image?: boolean;
};

// Renders the document icon interface.
export default function DocumentIcon({ label, image = false }: DocumentIconProps) {
  if (label) {
    return <span className="product-document-label">{label}</span>;
  }

  return (
    <svg
      className="product-icon"
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      {image ? (
        <>
          <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
          <circle cx="9" cy="10" r="1.5" />
          <path d="m4 17 5-5 3 3 2-2 6 5" />
        </>
      ) : (
        <>
          <path d="M7 3.5h7l3 3V20.5H7a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2Z" />
          <path d="M14 3.5v4h3M8.5 12h5M8.5 15.5h5" />
        </>
      )}
    </svg>
  );
}
