import { Link } from "react-router-dom";

// Centered auth layout: a brand mark over a card, on the mesh background.
export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="mx-auto max-w-md pt-6 sm:pt-12">
      <div className="mb-6 text-center">
        <Link to="/" className="inline-flex items-center gap-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-gradient text-lg font-black text-white shadow-sm">
            W
          </span>
          <span className="text-2xl font-extrabold tracking-tight text-gradient">Winora</span>
        </Link>
      </div>
      <div className="overflow-hidden rounded-2xl bg-white shadow-card ring-1 ring-slate-200/80 animate-fade-in">
        <div className="h-1.5 w-full bg-brand-gradient" />
        <div className="p-6 sm:p-7">
          <h1 className="text-xl font-bold text-slate-900">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
          <div className="mt-5">{children}</div>
        </div>
      </div>
      {footer && <div className="mt-4 text-center text-sm text-slate-500">{footer}</div>}
    </div>
  );
}
