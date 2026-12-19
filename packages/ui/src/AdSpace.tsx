type AdSpaceProps = {
  label?: string;
  compact?: boolean;
  className?: string;
  variant?: "banner" | "vertical";
};

// Kept as a compatibility component for pages that still pass the old prop.
// Advertisements are no longer part of the Growile layout.
export default function AdSpace(_props: AdSpaceProps) {
  return null;
}
