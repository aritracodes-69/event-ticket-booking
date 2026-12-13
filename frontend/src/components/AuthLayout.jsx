/** Centered card shared by the login and registration pages. */
export default function AuthLayout({ title, subtitle, footer, children }) {
  return (
    <div className="mx-auto grid min-h-[65vh] max-w-md place-items-center">
      <div className="animate-rise w-full rounded-2xl border border-line bg-panel p-6 shadow-2xl sm:p-8">
        <h1 className="text-2xl font-bold">{title}</h1>
        <p className="mb-6 mt-1 text-sm text-muted">{subtitle}</p>
        {children}
        <p className="mt-6 text-center text-sm text-muted">{footer}</p>
      </div>
    </div>
  );
}
