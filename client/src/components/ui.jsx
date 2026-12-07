// Reusable, styled UI primitives. Backward-compatible with earlier props while
// adding richer variants, sizes, and a few new building blocks.

export function Button({ variant = "primary", size = "md", className = "", ...props }) {
  const variants = {
    primary:
      "bg-brand-gradient text-white shadow-sm hover:shadow-card-hover hover:brightness-105 focus-visible:ring-brand-300",
    secondary:
      "bg-white text-slate-700 ring-1 ring-inset ring-slate-200 hover:bg-slate-50 focus-visible:ring-slate-300",
    danger:
      "bg-red-600 text-white shadow-sm hover:bg-red-700 focus-visible:ring-red-300",
    ghost: "bg-transparent text-slate-600 hover:bg-slate-100 focus-visible:ring-slate-300",
  };
  const sizes = {
    sm: "px-3 py-1.5 text-xs",
    md: "px-4 py-2 text-sm",
    lg: "px-5 py-2.5 text-base",
  };
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    />
  );
}

const fieldClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 shadow-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100 placeholder:text-slate-400";

export function Input({ label, error, className = "", ...props }) {
  return (
    <label className="block">
      {label && <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span>}
      <input className={`${fieldClass} ${className}`} {...props} />
      {error && <span className="mt-1 block text-xs text-red-600">{error}</span>}
    </label>
  );
}

export function Textarea({ label, error, className = "", ...props }) {
  return (
    <label className="block">
      {label && <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span>}
      <textarea className={`${fieldClass} ${className}`} {...props} />
      {error && <span className="mt-1 block text-xs text-red-600">{error}</span>}
    </label>
  );
}

export function Select({ label, children, className = "", ...props }) {
  return (
    <label className="block">
      {label && <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span>}
      <select className={`${fieldClass} ${className}`} {...props}>
        {children}
      </select>
    </label>
  );
}

export function SuccessText({ children }) {
  if (!children) return null;
  return (
    <p className="flex items-center gap-2 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700 ring-1 ring-inset ring-green-100">
      <span>✓</span>
      {children}
    </p>
  );
}

export function ErrorText({ children }) {
  if (!children) return null;
  return (
    <p className="flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-inset ring-red-100">
      <span>!</span>
      {children}
    </p>
  );
}

// Card: a surface with optional title/actions. New opt-in flags:
//  - hover: lift + brand ring on hover (use for clickable cards)
//  - gradient: soft brand gradient background
//  - padded=false for flush content
export function Card({
  title,
  actions,
  children,
  className = "",
  hover = false,
  gradient = false,
  padded = true,
}) {
  return (
    <div
      className={`rounded-2xl ring-1 ring-slate-200/80 shadow-card transition-all duration-200 ${gradient ? "bg-brand-gradient-soft" : "bg-white"
        } ${hover ? "hover:-translate-y-0.5 hover:shadow-card-hover hover:ring-brand-200" : ""} ${padded ? "p-5" : ""
        } ${className}`}
    >
      {(title || actions) && (
        <div className={`flex items-center justify-between ${padded ? "mb-4" : "p-5 pb-0"}`}>
          {title && <h2 className="text-lg font-semibold text-slate-800">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </div>
  );
}

const badgeColors = {
  slate: "bg-slate-100 text-slate-700 ring-slate-200",
  green: "bg-green-100 text-green-700 ring-green-200",
  amber: "bg-amber-100 text-amber-700 ring-amber-200",
  indigo: "bg-brand-100 text-brand-700 ring-brand-200",
  brand: "bg-brand-100 text-brand-700 ring-brand-200",
  red: "bg-red-100 text-red-700 ring-red-200",
  purple: "bg-purple-100 text-purple-700 ring-purple-200",
  cyan: "bg-cyan-100 text-cyan-700 ring-cyan-200",
};

export function Badge({ children, color = "slate", dot = false, pulse = false }) {
  const dotColor = {
    slate: "bg-slate-400",
    green: "bg-green-500",
    amber: "bg-amber-500",
    indigo: "bg-brand-500",
    brand: "bg-brand-500",
    red: "bg-red-500",
    purple: "bg-purple-500",
    cyan: "bg-cyan-500",
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${badgeColors[color] || badgeColors.slate}`}
    >
      {dot && (
        <span
          className={`h-1.5 w-1.5 rounded-full ${dotColor[color] || dotColor.slate} ${pulse ? "animate-pulse-dot" : ""
            }`}
        />
      )}
      {children}
    </span>
  );
}

const statusMeta = {
  scheduled: { color: "slate", label: "Scheduled" },
  live: { color: "amber", label: "Live", pulse: true },
  completed: { color: "green", label: "Completed" },
  draft: { color: "slate", label: "Draft" },
  registration: { color: "indigo", label: "Registration" },
  ongoing: { color: "amber", label: "Ongoing", pulse: true },
};

export function StatusBadge({ status }) {
  const meta = statusMeta[status] || { color: "slate", label: status };
  return (
    <Badge color={meta.color} dot pulse={meta.pulse}>
      {meta.label}
    </Badge>
  );
}

// A circular icon chip, e.g. for stat cards and list rows.
export function IconBadge({ children, color = "indigo", className = "" }) {
  const colors = {
    indigo: "bg-brand-100 text-brand-600",
    green: "bg-green-100 text-green-600",
    amber: "bg-amber-100 text-amber-600",
    red: "bg-red-100 text-red-600",
    purple: "bg-purple-100 text-purple-600",
    cyan: "bg-cyan-100 text-cyan-600",
    slate: "bg-slate-100 text-slate-600",
  };
  return (
    <span
      className={`inline-flex h-10 w-10 items-center justify-center rounded-xl text-lg ${colors[color] || colors.indigo} ${className}`}
    >
      {children}
    </span>
  );
}

// A headline stat tile with an icon, big number, and label.
export function StatCard({ icon, label, value, color = "indigo", hint }) {
  return (
    <div className="group relative overflow-hidden rounded-2xl bg-white p-5 shadow-card ring-1 ring-slate-200/80 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-card-hover">
      <div className="flex items-center gap-4">
        {icon && <IconBadge color={color}>{icon}</IconBadge>}
        <div>
          <div className="text-3xl font-extrabold tracking-tight text-slate-900">{value}</div>
          <div className="text-sm text-slate-500">{label}</div>
        </div>
      </div>
      {hint && <div className="mt-2 text-xs text-slate-400">{hint}</div>}
    </div>
  );
}

// A section heading with an optional eyebrow label and trailing actions.
export function SectionHeading({ eyebrow, title, subtitle, children }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        {eyebrow && (
          <div className="text-xs font-semibold uppercase tracking-wider text-brand-500">
            {eyebrow}
          </div>
        )}
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

// A thin horizontal progress/meter bar.
export function ProgressBar({ value = 0, max = 100, color = "brand", className = "" }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  const colors = {
    brand: "bg-brand-gradient",
    green: "bg-green-500",
    amber: "bg-amber-500",
    red: "bg-red-500",
  };
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full bg-slate-200 ${className}`}>
      <div
        className={`h-full origin-left rounded-full animate-grow-x ${colors[color] || colors.brand}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

// An initials/image avatar.
export function Avatar({ name = "?", src, size = "md" }) {
  const sizes = {
    sm: "h-8 w-8 text-sm",
    md: "h-10 w-10 text-base",
    lg: "h-16 w-16 text-2xl",
  };
  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className={`${sizes[size]} rounded-full object-cover ring-2 ring-white shadow-sm`}
      />
    );
  }
  return (
    <span
      className={`inline-flex items-center justify-center rounded-full bg-brand-gradient font-bold text-white shadow-sm ${sizes[size]}`}
    >
      {name?.[0]?.toUpperCase() || "?"}
    </span>
  );
}

// Skeleton primitives for loading states.
export function Skeleton({ className = "" }) {
  return <div className={`skeleton ${className}`} />;
}

export function SkeletonCard() {
  return (
    <div className="rounded-2xl bg-white p-5 shadow-card ring-1 ring-slate-200/80">
      <div className="flex items-center justify-between">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-5 w-16 rounded-full" />
      </div>
      <div className="mt-4 flex gap-2">
        <Skeleton className="h-5 w-16 rounded-full" />
        <Skeleton className="h-5 w-20 rounded-full" />
      </div>
      <Skeleton className="mt-4 h-4 w-40" />
    </div>
  );
}

// Spinner: kept for compatibility, now brand-colored. Accepts an optional label.
export function Spinner({ label }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-12">
      <div className="h-9 w-9 animate-spin rounded-full border-[3px] border-slate-200 border-t-brand-600" />
      {label && <span className="text-sm text-slate-400">{label}</span>}
    </div>
  );
}

// Empty state: richer, with optional icon and action.
export function Empty({ children, icon = "📭", action }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-slate-200 bg-white/50 py-12 text-center animate-fade-in">
      <div className="text-4xl opacity-70">{icon}</div>
      <p className="max-w-sm text-sm text-slate-500">{children}</p>
      {action}
    </div>
  );
}
