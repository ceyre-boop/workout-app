export default function PlayerLayout({ children }: { children: React.ReactNode }) {
  // Immersive: no bottom nav. Exactly one screen tall, so the action bar
  // stays under his thumb and only the middle scrolls.
  return (
    <div className="mx-auto flex h-dvh w-full max-w-lg flex-col overflow-hidden border-x border-border bg-bg">
      {children}
    </div>
  );
}
