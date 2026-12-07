export default function BrandLogo({ darkText = false, size = "md" }) {
  const iconSize = size === "lg" ? "h-10 w-10" : "h-8 w-8";
  const textSize = size === "lg" ? "text-2xl" : "text-xl";

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 40 40"
        fill="none"
        className={`${iconSize} shrink-0`}
        aria-hidden="true"
      >
        <rect
          width="40"
          height="40"
          rx="12"
          fill={darkText ? "#18181B" : "#27272A"}
        />
        <rect x="9" y="10" width="14" height="5" rx="2.5" fill="#D7F46E" />
        <rect x="13" y="17.5" width="18" height="5" rx="2.5" fill="#FFFFFF" />
        <rect x="9" y="25" width="12" height="5" rx="2.5" fill="#C6BDF2" />
        <circle cx="27.5" cy="27.5" r="2.75" fill="#D7F46E" />
      </svg>
      <span
        className={`font-display ${textSize} font-bold tracking-tight lowercase ${
          darkText ? "text-zinc-900" : "text-white"
        }`}
      >
        sorted
      </span>
    </div>
  );
}
