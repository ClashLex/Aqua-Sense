import { useEffect, useState, type CSSProperties } from "react";
import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import { GlassScene } from "liquidui/react";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Sidebar } from "./components/Sidebar";
import { TopBar } from "./components/TopBar";
import { Dashboard } from "./pages/Dashboard";
import { Analytics } from "./pages/Analytics";
import { Alerts } from "./pages/Alerts";
import { Assistant } from "./pages/Assistant";
import { Guide } from "./pages/Guide";
import NotFound from "@/pages/not-found";
import { useSensorData, SensorDataProvider } from "./hooks/useSensorData";
import { CopilotChat } from "./components/CopilotChat";
import { ThemeProvider, useTheme } from "./contexts/ThemeContext";
import Dither from "@/components/reactbits/Dither";
import { Sounds } from "tonette";

function getPageTitle(location: string): string {
  if (location === "/" || location === "") return "Overview";
  if (location.startsWith("/analytics")) return "Analytics";
  if (location.startsWith("/alerts")) return "Alerts";
  if (location.startsWith("/assistant")) return "Assistant";
  if (location.startsWith("/guide")) return "Guide";
  return "AquaSense";
}

function AmbientDither() {
  const { theme } = useTheme();
  const [motionOK, setMotionOK] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setMotionOK(!mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const isLight = theme === "light";

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 opacity-[0.14] dark:opacity-[0.18]"
    >
      <Dither
        ditherMode="bayer4"
        pixelSize={3}
        colorNum={4}
        waveSpeed={0.015}
        waveFrequency={2.2}
        waveAmplitude={0.24}
        backgroundColor={isLight ? "#f6f9fb" : "#000000"}
        waveColor={isLight ? "#94b8c6" : "#1f5a60"}
        disableAnimation={!motionOK}
        enableMouseInteraction={false}
        clickRipple={false}
        intro={false}
        dpr={1}
      />
    </div>
  );
}

function AppShell() {
  const { lastUpdated, anomalies } = useSensorData();
  const { theme } = useTheme();
  const activeAlerts = anomalies.filter((a) => !a.resolved).length;
  const [location] = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location]);

  const title = getPageTitle(location);
  const isLive = Date.now() - lastUpdated.getTime() < 30_000;
  const isAssistant = location.startsWith("/assistant");

  return (
    <GlassScene
      appearance={theme}
      material="regular"
      backdrop={theme === "dark" ? "#000000" : "#f6f9fb"}
      className="relative min-h-screen overflow-x-clip text-[var(--fg)]"
      style={
        {
          "--lg-accent": theme === "dark" ? "#27b5bc" : "#0e7490",
        } as CSSProperties
      }
    >
      <AmbientDither />

      <div className="relative z-10 min-h-screen">
        <Sidebar alertCount={activeAlerts} isLive={isLive} lastUpdated={lastUpdated} />

        <div className="md:pl-[228px] flex flex-col min-h-screen min-w-0">
          <TopBar title={title} alertCount={activeAlerts} />

          <main
            className={`flex-1 w-full min-w-0 max-w-[1200px] mx-auto px-4 sm:px-6 ${
              isAssistant ? "py-4 pb-24 md:py-5 md:pb-5" : "py-5 pb-24 md:py-6 md:pb-16"
            }`}
          >
            <Switch>
              <Route path="/" component={Dashboard} />
              <Route path="/analytics" component={Analytics} />
              <Route path="/alerts" component={Alerts} />
              <Route path="/assistant" component={Assistant} />
              <Route path="/guide" component={Guide} />
              <Route component={NotFound} />
            </Switch>
          </main>
        </div>

        <CopilotChat />
      </div>
    </GlassScene>
  );
}

const isStandaloneHtml =
  typeof window !== "undefined" &&
  (window.location.protocol === "file:" ||
    window.location.protocol === "about:" ||
    window.location.protocol === "blob:" ||
    window.location.pathname.endsWith(".html") ||
    window.location.pathname === "srcdoc");

function App() {
  return (
    <TooltipProvider delayDuration={200}>
      <ThemeProvider>
        <SensorDataProvider>
          <WouterRouter
            base={isStandaloneHtml ? "" : import.meta.env.BASE_URL.replace(/\/$/, "")}
            hook={isStandaloneHtml ? useHashLocation : undefined}
          >
            <AppShell />
          </WouterRouter>
        </SensorDataProvider>
      </ThemeProvider>
      <Toaster />
      <Sounds />
    </TooltipProvider>
  );
}

export default App;
