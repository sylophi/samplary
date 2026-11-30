export function Button({
  title,
  disabled,
  onClick,
  children,
}: {
  title?: string;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      title={title}
      disabled={disabled}
      onClick={onClick}
      className="flex h-7 shrink-0 items-center gap-1.5 rounded-md border px-2.5 text-[13px] hover:bg-accent disabled:opacity-50 disabled:hover:bg-transparent"
    >
      {children}
    </button>
  );
}
