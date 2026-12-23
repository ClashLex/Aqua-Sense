import { useEffect } from "react";
import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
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
import { ThemeProvider } from "./contexts/ThemeContext";

function getPageTitle(location: string): string {
  if (location === "/" || location === "") return "Overview";
  if (location.startsWith("/analytics")) return "Analytics";
  if (location.startsWith("/alerts")) return "Alerts";
  if (location.startsWith("/assistant")) return "Assistant";
  if (location.startsWith("/guide")) return "Guide";
  return "AquaSense";
}

function AppShell() {
  const { lastUpdated, anomalies } = useSensorData();
  const activeAlerts = anomalies.filter((a) => !a.resolved).length;
  const [location] = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location]);

  const title = getPageTitle(location);
  const isLive = Date.now() - lastUpdated.getTime() < 30_000;

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--fg)]">
      <Sidebar
        alertCount={activeAlerts}
        isLive={isLive}
        lastUpdated={lastUpdated}
      />

      <div className="md:pl-[220px] flex flex-col min-h-screen">
        <TopBar title={title} alertCount={activeAlerts} />

        <main className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-6 py-6 pb-24 md:pb-16">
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
    </TooltipProvider>
  );
}

export default App;
