import { useId, type ReactNode, type ButtonHTMLAttributes } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  X,
  ArrowUpRight,
  Inbox,
  RefreshCw,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Search,
} from "lucide-react";
import { APP_NAME, label, initials } from "@/lib/api";
import { LoadingSkeleton, type LoadingVariant } from "./LoadingSkeleton";

export function Button({
  children,
  variant = "secondary",
  className = "",
  loading,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  loading?: boolean;
}) {
  return (
    <button
      className={`btn btn-${variant} ${className}`}
      {...props}
      disabled={loading || props.disabled}
      aria-busy={loading || undefined}
    >
      {loading ? (
        <Loader2 size={16} className="spin" aria-hidden="true" />
      ) : null}
      {children}
      {loading && (
        <span className="sr-only" role="status">
          Working…
        </span>
      )}
    </button>
  );
}
export function IconButton({
  children,
  label: name,
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      className={`icon-btn ${className}`}
      aria-label={name}
      title={name}
      {...props}
    >
      {children}
    </button>
  );
}
export function Badge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: string;
}) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}
export function Status({ status }: { status: string }) {
  const tones: Record<string, string> = {
    following_up: "blue",
    replied: "orange",
    visit_booked: "blue",
    won: "green",
    lost: "red",
    expired: "neutral",
    active: "green",
    done: "green",
    completed: "green",
    needs_human: "orange",
    opted_out: "red",
  };
  return (
    <Badge tone={tones[status] || "neutral"}>
      <i />
      {label(status)}
    </Badge>
  );
}
export function Avatar({
  name,
  className = "",
}: {
  name: string;
  className?: string;
}) {
  const colors = ["peach", "blue", "sage", "lavender", "sand"];
  return (
    <span
      className={`avatar avatar-${colors[(name || "A").charCodeAt(0) % colors.length]} ${className}`}
    >
      {initials(name)}
    </span>
  );
}
export function PageHeader({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {children && <div className="heading-actions">{children}</div>}
    </div>
  );
}
export function Panel({
  title,
  subtitle,
  action,
  children,
  className = "",
}: {
  title?: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel ${className}`}>
      {title && (
        <div className="panel-heading">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  wide?: boolean;
}) {
  const descriptionId = useId();
  return (
    <Dialog.Root open={open} onOpenChange={v => !v && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="modal-overlay" />
        <Dialog.Content
          className={`modal-content ${wide ? "modal-wide" : ""}`}
          aria-describedby={description ? descriptionId : undefined}
        >
          <div className="modal-header">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close asChild>
              <IconButton label="Close dialog">
                <X size={19} />
              </IconButton>
            </Dialog.Close>
          </div>
          {description && (
            <Dialog.Description id={descriptionId}>
              {description}
            </Dialog.Description>
          )}
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function EmptyState({
  title = "Nothing here yet",
  description = "New activity will appear here.",
  action,
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Inbox size={25} />
      </span>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}
export function Loading(
  props: { variant?: LoadingVariant; label?: string; className?: string } = {}
) {
  return <LoadingSkeleton {...props} />;
}
export function ErrorState({
  retry,
  loading = false,
  title = "We couldn’t load this view",
  description = "Your changes are safe. Please try again.",
}: {
  retry: () => void;
  loading?: boolean;
  title?: string;
  description?: string;
}) {
  return (
    <div role="alert">
      <EmptyState
        title={title}
        description={description}
        action={
          <Button onClick={retry} loading={loading}>
            <RefreshCw size={15} />
            Try again
          </Button>
        }
      />
    </div>
  );
}
export function SearchInput({
  value,
  onChange,
  placeholder = "Search…",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="search-input">
      <Search size={16} />
      <input
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={e => onChange(e.target.value)}
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => onChange("")}
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}
export function Pagination({
  page,
  total,
  pageSize = 12,
  onChange,
}: {
  page: number;
  total: number;
  pageSize?: number;
  onChange: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className="pagination">
      <span>
        {total
          ? `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} of ${total} records`
          : "0 records"}
      </span>
      <div>
        <IconButton
          label="Previous page"
          disabled={page === 1}
          onClick={() => onChange(page - 1)}
        >
          <ChevronLeft size={16} />
        </IconButton>
        <span>
          Page {page} of {pages}
        </span>
        <IconButton
          label="Next page"
          disabled={page >= pages}
          onClick={() => onChange(page + 1)}
        >
          <ChevronRight size={16} />
        </IconButton>
      </div>
    </div>
  );
}
export function TextLink({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button type="button" className="text-link" onClick={onClick}>
      {children}
      <ArrowUpRight size={14} />
    </button>
  );
}
export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="brand">
      <span className="brand-mark">
        <svg
          width="29"
          height="28"
          viewBox="0 0 29 28"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M3 22V15M10 22V10M17 22V5M16 6L23 3L26 10"
            stroke="currentColor"
            strokeWidth="3.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M18 16L25 9"
            stroke="currentColor"
            strokeWidth="3.4"
            strokeLinecap="round"
          />
        </svg>
      </span>
      {!compact && (
        <span className="brand-text">
          {APP_NAME.split(" ")[0].toLowerCase()}{" "}
          <span>{APP_NAME.split(" ").slice(1).join(" ").toLowerCase()}</span>
        </span>
      )}
    </span>
  );
}
