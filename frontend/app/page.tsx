"use client";

import dynamic from "next/dynamic";

const ApexDashboard = dynamic(
  () => import("@/components/dashboard/ApexDashboard").then((m) => m.ApexDashboard),
  {
    ssr: false,
    loading: () => (
      <div className="min-h-screen bg-[#0b0d11] text-[#f3f5f8] flex items-center justify-center">
        <div className="text-xs font-mono uppercase tracking-widest text-[#98a3b3]">
          Initializing APEX LIVE...
        </div>
      </div>
    ),
  }
);

export default function HomePage() {
  return <ApexDashboard />;
}
