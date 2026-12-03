import { useEffect } from "react";
import { BrowserRouter, Routes, Route, useSearchParams } from "react-router-dom";
import { Navbar } from "./components/Navbar";
import { TryOn } from "./pages/TryOn";
import { About } from "./pages/About";
import { Landing } from "./pages/Landing";
import { Studio } from "./pages/Studio";
import { Garments } from "./pages/Garments";
import { Explore } from "./pages/Explore";
import { Projects } from "./pages/Projects";
import { Mirror } from "./pages/Mirror";
import { Remote } from "./pages/Remote";
import { Embed } from "./pages/Embed";
import { Settings } from "./pages/Settings";
import { Auth } from "./pages/Auth";
import { fetchCurrentUser, fetchServerStatus } from "./services/api";
import { useStudioStore } from "./store/studio";

function AppShell() {
  const [searchParams] = useSearchParams();
  const isChromeless =
    searchParams.get("embed") === "1" || searchParams.get("widget") === "1";

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#111111]">
      {!isChromeless && <Navbar />}
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<TryOn />} />
          <Route path="/tryon" element={<TryOn />} />
          <Route path="/about" element={<About />} />
          <Route path="/garments" element={<Garments />} />
          <Route path="/embed" element={<Embed />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/auth" element={<Auth />} />
          {/* Advanced studio & secondary tools kept cleanly accessible */}
          <Route path="/landing" element={<Landing />} />
          <Route path="/studio" element={<Studio />} />
          <Route path="/explore" element={<Explore />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/mirror" element={<Mirror />} />
          <Route path="/remote" element={<Remote />} />
        </Routes>
      </main>
    </div>
  );
}

export function App() {
  const { setUser, setServerStatus, setProviderId } = useStudioStore();

  useEffect(() => {
    fetchServerStatus()
      .then((res) => {
        setServerStatus(res);
        if (!res.decartConfigured) {
          setProviderId("mediapipe-fit");
        }
      })
      .catch(() => setServerStatus(null));

    fetchCurrentUser()
      .then((res) => setUser(res.user))
      .catch(() => setUser(null));
  }, [setProviderId, setServerStatus, setUser]);

  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  );
}

export default App;
