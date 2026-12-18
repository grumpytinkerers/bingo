import { useEffect, useState } from "react";
import { Route, Routes } from "react-router-dom";
import { PasswordGate } from "@/components/PasswordGate";
import { AdminPage } from "@/pages/AdminPage";
import { GamePage } from "@/pages/GamePage";
import { RoomLinkPage } from "@/pages/RoomLinkPage";
import type { EnterResponse } from "@/types";
import { Loader2 } from "lucide-react";

function Home() {
  const [data, setData] = useState<EnterResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/session", { credentials: "include" });
        if (res.ok) {
          const json = (await res.json()) as EnterResponse;
          if (!cancelled) setData(json);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex h-dvh items-center justify-center overflow-hidden bg-[#000000] text-white">
        <Loader2 className="animate-spin" />
      </div>
    );
  }

  if (!data) {
    return <PasswordGate onEntered={setData} />;
  }

  return <GamePage data={data} onLeave={() => setData(null)} />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/r/:code" element={<RoomLinkPage />} />
      <Route path="/join/:code" element={<RoomLinkPage />} />
      <Route path="/admin" element={<AdminPage />} />
    </Routes>
  );
}
