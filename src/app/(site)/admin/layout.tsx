import ExcludeFromTracking from "./ExcludeFromTracking";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ExcludeFromTracking />
      {children}
    </>
  );
}
