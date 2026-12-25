import { createRoot } from "react-dom/client";
import { preloadGlassEngine } from "liquidui/react";
import App from "./App";
import "./index.css";

preloadGlassEngine();

createRoot(document.getElementById("root")!).render(<App />);
