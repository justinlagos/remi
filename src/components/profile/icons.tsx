/**
 * Line icons for the shell and Profile, drawn for Remi on the same 24 px grid and stroke as
 * `Icon` in components/ui.tsx. Kept here so the shell's icons merge cleanly with other areas.
 */
const PATHS = {
  // Remi, the conversational agent: a speech bubble with three dots.
  remi: "M4.5 5.5A1.5 1.5 0 016 4h12a1.5 1.5 0 011.5 1.5v9A1.5 1.5 0 0118 16h-6.5l-5 4v-4H6a1.5 1.5 0 01-1.5-1.5zM8.75 10.25h.01M12 10.25h.01M15.25 10.25h.01",
  profile: "M12 12a4 4 0 100-8 4 4 0 000 8zM4.5 20.5a7.5 7.5 0 0115 0",
  bell: "M6 16.5V11a6 6 0 0112 0v5.5l1.5 2h-15zM10 20.5a2 2 0 004 0",
  shield: "M12 3l7.5 3v5.5c0 4.5-3.2 8.2-7.5 9.5-4.3-1.3-7.5-5-7.5-9.5V6zM9 12l2.25 2.25L15.5 10",
  sliders: "M4 7h9M17 7h3M15 4.5v5M4 17h3M11 17h9M9 14.5v5",
  gauge: "M4.5 17.5a8 8 0 1115 0M12 13.5l3.5-4",
  help: "M12 21a9 9 0 100-18 9 9 0 000 18zM9.5 9.5a2.5 2.5 0 114 2c-.9.6-1.5 1.1-1.5 2.25M12 17v.25",
  mail: "M3.5 6.5A1.5 1.5 0 015 5h14a1.5 1.5 0 011.5 1.5v11A1.5 1.5 0 0119 19H5a1.5 1.5 0 01-1.5-1.5zM4 6.5l8 6 8-6",
  key: "M14.5 13.5a5 5 0 10-4.6-3.05L3.5 16.85V20.5h3.65l.85-.85V18h1.65l.85-.85V15.5h1.65l1.4-1.4a5 5 0 001.95.4zM16 8.25h.01",
  phone: "M8.5 3h7A1.5 1.5 0 0117 4.5v15a1.5 1.5 0 01-1.5 1.5h-7A1.5 1.5 0 017 19.5v-15A1.5 1.5 0 018.5 3zM11 18h2",
  wifiOff: "M3 3l18 18M8.5 16.5a5 5 0 017 0M5 13a10 10 0 015.5-2.85M19 13a10 10 0 00-2.4-1.75M2 9.5a15 15 0 014.4-2.6M22 9.5A15 15 0 0010.6 5.6M12 20h.01",
} as const;

export type ShellIconName = keyof typeof PATHS;

export function ShellIcon({ name, size = 20 }: { name: ShellIconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
