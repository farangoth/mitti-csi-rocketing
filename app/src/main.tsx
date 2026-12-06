import { applyTheme, recalledTheme } from "./ui/theme";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import { SessionProvider } from "./ui/session";
import { DataProvider } from "./ui/projectsData";
import { Shell } from "./ui/Shell";

applyTheme(recalledTheme());
createRoot(document.getElementById("root")!).render(<StrictMode><SessionProvider><DataProvider><Shell /></DataProvider></SessionProvider></StrictMode>);
