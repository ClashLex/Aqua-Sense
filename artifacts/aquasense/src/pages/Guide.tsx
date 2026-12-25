import { useState } from "react";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { GlassSegmented, GlassSegmentedItem } from "liquidui/react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "hardware", label: "Hardware" },
  { id: "api", label: "REST API" },
  { id: "ai", label: "AI setup" },
] as const;

type TabId = (typeof TABS)[number]["id"];

const THRESHOLDS = [
  ["pH", "6.5 to 8.5", "pH", "Acidity and alkalinity balance"],
  ["Turbidity", "0 to 4", "NTU", "Suspended particulate cloudiness"],
  ["Temperature", "15 to 25", "C", "Water thermal profile"],
  ["Dissolved O2", ">= 6.0", "mg/L", "Oxygen available in solution"],
  ["TDS", "0 to 500", "ppm", "Total dissolved solids concentration"],
];

const TROUBLESHOOTING = [
  ["Station missing", 'Set SENSOR_ID to "River Station A", "Treatment Plant B", or "Distribution Point C".'],
  ["pH drifts", "Recalibrate monthly with pH 4/7/10 buffers and store in KCl solution."],
  ["Turbidity stuck at 0/max", "Check the 5V to 3.3V level shifter and clean the optical lens."],
  ["DS18B20 reads -127 C", "Verify the 4.7k ohm pull-up resistor between DATA and 3.3V VCC."],
  ["Dissolved O2 reads 0", "Allow 10 minute warm-up, hydrate the membrane cap, and run Cal."],
];

const ESP32_PINOUT = [
  ["pH (SEN0169-V2)", "GPIO34", "ADC1", "SIGNAL -> GPIO34, VCC -> 3.3V, GND -> GND"],
  ["Turbidity (SEN0189)", "GPIO35", "ADC1", "SIGNAL -> GPIO35 via level shifter, VCC -> 5V"],
  ["Temperature (DS18B20)", "GPIO4", "1-Wire", "DATA -> GPIO4 with 4.7k pull-up to 3.3V"],
  ["Dissolved O2 (EZO-DO)", "GPIO16 / 17", "UART / I2C", "TX -> GPIO16, RX -> GPIO17 (or SDA 21, SCL 22)"],
  ["TDS (SEN0244)", "GPIO32", "ADC1", "SIGNAL -> GPIO32, VCC -> 3.3V, GND -> GND"],
];

const CALIBRATION = [
  ["pH probe", "Monthly", "pH 4.0, 7.0, and 10.0 buffer solutions"],
  ["Turbidity", "Quarterly", "Distilled water (0 NTU) and 100 NTU Formazin"],
  ["DS18B20 temp", "Rarely", "Factory (+/-0.5 C); verify in 0 C ice bath"],
  ["EZO-DO", "Weekly", "Open air (~8.26 mg/L at 25 C) via Cal command"],
  ["TDS probe", "Quarterly", "1413 uS/cm solution (~707 ppm at 25 C)"],
];

const PAYLOAD_FIELDS = [
  ["sensor", "string", "Required", "Exact station name (case-sensitive)"],
  ["pH", "number", "Required", "0 to 14"],
  ["turbidity", "number", "Required", "NTU"],
  ["temperature", "number", "Required", "Degrees C"],
  ["do", "number", "Required", "Dissolved oxygen in mg/L"],
  ["tds", "number", "Required", "Total dissolved solids in ppm"],
  ["timestamp", "number", "Optional", "Unix epoch ms (defaults to server time)"],
];

const AI_ENV_VARS = [
  ["AI_API_KEY", "Server only", "Required", "OpenRouter secret key (sk-or-v1-...). Excluded from client bundles."],
  ["VITE_AI_BASE_URL", "Optional", "https://openrouter.ai/api/v1", "OpenAI-compatible endpoint URL."],
  ["VITE_AI_MODEL", "Optional", "google/gemini-2.5-flash:free", "Model slug used for chat analysis."],
];

function CodeBlock({ code, title }: { code: string; title?: string }) {
  const [copied, setCopied] = useState(false);
  const trimmed = code.trim();

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(trimmed);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="bg-zinc-950 text-zinc-100 rounded-md p-3 font-mono text-xs">
      <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-zinc-800">
        <span className="text-zinc-400 truncate">{title ?? "snippet"}</span>
        <Button
          type="button" variant="ghost" size="sm" onClick={handleCopy}
          data-sound="copy"
          className="h-6 px-2 text-xs text-zinc-300 hover:text-white hover:bg-zinc-800"
        >
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <pre className="overflow-x-auto leading-relaxed"><code>{trimmed}</code></pre>
    </div>
  );
}

function DataTable({
  title, note, badge, headers, rows, monoCols = [],
}: {
  title: string;
  note?: string;
  badge?: string;
  headers: string[];
  rows: string[][];
  monoCols?: number[];
}) {
  return (
    <section className="bg-[var(--surface)] border border-[var(--line)] rounded-lg overflow-hidden">
      <div className="px-4 py-3 border-b border-[var(--line)] flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">{title}</h2>
          {note && <p className="text-xs text-[var(--fg-muted)] mt-0.5">{note}</p>}
        </div>
        {badge && <Badge variant="secondary" className="font-mono text-[11px]">{badge}</Badge>}
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            {headers.map((h) => <TableHead key={h}>{h}</TableHead>)}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row[0]}>
              {row.map((cell, i) => (
                <TableCell
                  key={i}
                  className={`text-xs ${monoCols.includes(i) ? "font-mono tabular-nums" : ""} ${i === 0 ? "font-medium text-[var(--fg)]" : "text-[var(--fg-secondary)]"}`}
                >
                  {cell}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </section>
  );
}

export function Guide() {
  const [activeTab, setActiveTab] = useState<TabId>("overview");

  return (
    <div className="space-y-5 pb-8 max-w-4xl" data-testid="guide-page">
      <header className="space-y-1">
        <h1 className="text-xl font-semibold">Technical guide</h1>
        <p className="text-xs text-[var(--fg-muted)]">
          Sensor thresholds, ESP32 wiring, telemetry API, and AI configuration.
        </p>
      </header>

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as TabId)} className="space-y-4">
        <GlassSegmented
          floating
          kind="tabs"
          aria-label="Technical guide sections"
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as TabId)}
        >
          {TABS.map(({ id, label }) => (
            <GlassSegmentedItem key={id} value={id} data-testid={`guide-tab-${id}`}>
              {label}
            </GlassSegmentedItem>
          ))}
        </GlassSegmented>

        <TabsContent value="overview" data-testid="guide-content-overview" className="space-y-4">
          <section className="bg-[var(--surface)] border border-[var(--line)] rounded-lg p-4 space-y-1.5">
            <h2 className="text-sm font-semibold">System flow</h2>
            <p className="text-xs text-[var(--fg-secondary)] leading-relaxed">
              Field probes connect to an ESP32 node that posts JSON readings over HTTPS to{" "}
              <code className="font-mono">/api/readings</code>. The dashboard validates ranges,
              computes the water quality index, and flags out-of-range readings.
            </p>
          </section>
          <DataTable title="Safe thresholds" badge="5 metrics" headers={["Parameter", "Safe range", "Unit", "Notes"]} rows={THRESHOLDS} monoCols={[1, 2]} />
          <DataTable title="Common issues" headers={["Symptom", "Fix"]} rows={TROUBLESHOOTING} />
        </TabsContent>

        <TabsContent value="hardware" data-testid="guide-content-hardware" className="space-y-4">
          <DataTable
            title="ESP32 pinout"
            note="Use ADC1 pins (GPIO32 to GPIO35) so analog reads work alongside WiFi. Use a 5V to 3.3V level shifter on GPIO35 for SEN0189."
            headers={["Sensor", "Pin", "Bus", "Wiring"]}
            rows={ESP32_PINOUT}
            monoCols={[1, 2]}
          />
          <DataTable title="Calibration schedule" headers={["Probe", "Cadence", "Reference standard"]} rows={CALIBRATION} monoCols={[1]} />
          <section className="bg-[var(--surface)] border border-[var(--line)] rounded-lg p-4 space-y-2.5">
            <h2 className="text-sm font-semibold">ESP32 HTTP upload</h2>
            <CodeBlock
              title="telemetry.ino"
              code={`#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>

void postReading(float ph, float turb, float temp, float doVal, float tds) {
  if (WiFi.status() != WL_CONNECTED) return;
  HTTPClient http;
  http.begin("https://your-aquasense-domain.com/api/readings");
  http.addHeader("Content-Type", "application/json");
  StaticJsonDocument<256> doc;
  doc["sensor"] = "River Station A";
  doc["pH"] = ph; doc["turbidity"] = turb; doc["temperature"] = temp;
  doc["do"] = doVal; doc["tds"] = tds;
  String body; serializeJson(doc, body);
  http.POST(body);
  http.end();
}`}
            />
          </section>
        </TabsContent>

        <TabsContent value="api" data-testid="guide-content-api" className="space-y-4">
          <section className="bg-[var(--surface)] border border-[var(--line)] rounded-lg p-4 space-y-3">
            <div className="flex items-center gap-2 font-mono text-xs">
              <Badge variant="secondary">POST</Badge>
              <span className="font-semibold">/api/readings</span>
            </div>
            <CodeBlock
              title="Request JSON"
              code={`{
  "sensor": "River Station A",
  "pH": 7.25, "turbidity": 2.4, "temperature": 21.3,
  "do": 8.1, "tds": 320, "timestamp": 1714500000000
}`}
            />
            <CodeBlock
              title="Responses"
              code={`// 201 Created
{ "status": "ingested", "sensor": "River Station A", "received_at": "2025-05-02T14:30:00.000Z" }

// 400 Bad Request
{ "error": "pH must be between 0 and 14" }`}
            />
          </section>
          <DataTable title="Payload fields" headers={["Field", "Type", "Requirement", "Notes"]} rows={PAYLOAD_FIELDS} monoCols={[0, 1]} />
          <section className="bg-[var(--surface)] border border-[var(--line)] rounded-lg p-4 space-y-2.5">
            <div className="flex items-center gap-2 font-mono text-xs">
              <Badge variant="outline">GET</Badge>
              <span className="font-semibold break-all">/api/readings?sensor=River+Station+A&amp;limit=100</span>
            </div>
            <p className="text-xs text-[var(--fg-secondary)]">
              Returns recent readings sorted descending. Valid stations:{" "}
              <code className="font-mono">River Station A</code>,{" "}
              <code className="font-mono">Treatment Plant B</code>,{" "}
              <code className="font-mono">Distribution Point C</code>.
            </p>
            <CodeBlock
              title="cURL test"
              code={`curl -X POST https://your-aquasense-domain.com/api/readings \\
  -H "Content-Type: application/json" \\
  -d '{"sensor":"River Station A","pH":7.2,"turbidity":1.8,"temperature":22.5,"do":8.3,"tds":280}'`}
            />
          </section>
        </TabsContent>

        <TabsContent value="ai" data-testid="guide-content-ai" className="space-y-4">
          <section className="bg-[var(--surface)] border border-[var(--line)] rounded-lg p-4 space-y-3">
            <h2 className="text-sm font-semibold">OpenRouter configuration</h2>
            <p className="text-xs text-[var(--fg-secondary)] leading-relaxed">
              Create a key at{" "}
              <a href="https://openrouter.ai/keys" target="_blank" rel="noreferrer" className="underline text-[var(--accent)]">
                openrouter.ai/keys
              </a>
              , add it to <code className="font-mono">artifacts/aquasense/.env</code>, and restart{" "}
              <code className="font-mono">pnpm dev</code>. On static hosts without an{" "}
              <code className="font-mono">/api/chat</code> proxy, the assistant stores a key in{" "}
              <code className="font-mono">localStorage</code>.
            </p>
            <CodeBlock
              title="artifacts/aquasense/.env"
              code={`AI_API_KEY=sk-or-v1-your-key
VITE_AI_BASE_URL=https://openrouter.ai/api/v1
VITE_AI_MODEL=google/gemini-2.5-flash:free`}
            />
          </section>
          <DataTable title="Environment variables" headers={["Variable", "Scope", "Default", "Description"]} rows={AI_ENV_VARS} monoCols={[0, 2]} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
