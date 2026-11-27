import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import {
  ActionIcon, Alert, Badge, Button, Input, MantineProvider, Modal, Paper,
  Table, Tabs, Tooltip,
} from "@mantine/core";
import type { MantineThemeOverride } from "@mantine/core";
import "@mantine/core/styles.css";
import "./index.css";
import App from "./App.tsx";
import { FeedbackProvider } from "./components/feedback/FeedbackProvider";

const theme: MantineThemeOverride = {
  primaryColor: "mindo",
  primaryShade: 6,
  defaultRadius: "md",
  fontFamily: "Inter, ui-sans-serif, system-ui, -apple-system, sans-serif",
  headings: {
    fontFamily: "Inter, ui-sans-serif, system-ui, -apple-system, sans-serif",
    fontWeight: "650",
  },
  radius: { xs: "6px", sm: "10px", md: "14px", lg: "20px", xl: "28px" },
  shadows: {
    sm: "0 4px 16px rgba(36, 48, 99, 0.05)",
    md: "0 8px 24px rgba(36, 48, 99, 0.08)",
    lg: "0 16px 48px rgba(36, 48, 99, 0.12)",
  },
  colors: {
    mindo: [
      "#edf2ff", "#dbe4ff", "#bac8ff", "#91a7ff", "#748ffc",
      "#5c7cfa", "#4c6ef5", "#4263eb", "#3b5bdb", "#364fc7",
    ],
    blue: [
      "#E8F0F7", // 0 - accent-soft
      "#8CB7D7", // 1 - accent-light
      "#5D90BD", // 2 - accent (primary)
      "#4A7BA8", // 3
      "#3D5F8F", // 4 - accent-dark
      "#2E4A6E", // 5
      "#20324D", // 6
      "#151D2E", // 7
      "#0F1620", // 8
      "#0A0D15", // 9
    ],
    gray: [
      "#FAF8F4", // 0 - canvas-alt
      "#F1EEE7", // 1 - canvas
      "#E0DDD4", // 2 - line
      "#A8B3BA", // 3 - ink-disabled
      "#6B7A86", // 4 - ink-secondary
      "#2C3E50", // 5 - ink
      "#1F2937", // 6
      "#111827", // 7
      "#030712", // 8
      "#000000", // 9
    ],
    green: [
      "#E8F3E9", // 0 - success-soft
      "#B8D9BB", // 1
      "#6FA785", // 2 - success
      "#5A9468", // 3
      "#45814B", // 4
      "#2E622E", // 5
      "#17451F", // 6
      "#0F2E14", // 7
      "#07160A", // 8
      "#000000", // 9
    ],
    red: [
      "#F5E8E5", // 0 - danger-soft
      "#E8B8B0", // 1
      "#C85A54", // 2 - danger
      "#B54D45", // 3
      "#A24036", // 4
      "#8F3327", // 5
      "#7C2618", // 6
      "#691909", // 7
      "#560C00", // 8
      "#000000", // 9
    ],
    yellow: [
      "#F7EEDB", // 0 - warm-soft
      "#F0E0B8", // 1
      "#EBC88A", // 2 - warning
      "#E8BD77", // 3
      "#D4A75C", // 4 - warm-dark
      "#C09247", // 5
      "#A07D32", // 6
      "#80681D", // 7
      "#605308", // 8
      "#000000", // 9
    ],
  },
  components: {
    Button: Button.extend({
      defaultProps: { radius: "sm" },
      styles: { root: { fontWeight: 600 } },
    }),
    ActionIcon: ActionIcon.extend({ defaultProps: { radius: "sm" } }),
    Input: Input.extend({ defaultProps: { radius: "sm" } }),
    Paper: Paper.extend({
      defaultProps: { radius: "lg" },
      styles: { root: { borderColor: "var(--line)" } },
    }),
    Tooltip: Tooltip.extend({
      defaultProps: { radius: "sm", withArrow: true },
      styles: { tooltip: { backgroundColor: "var(--ink)", color: "#fff", lineHeight: 1.5 } },
    }),
    Badge: Badge.extend({
      defaultProps: { radius: "xl" },
      styles: { root: { textTransform: "none", fontWeight: 600, letterSpacing: 0 } },
    }),
    Alert: Alert.extend({ defaultProps: { radius: "md" } }),
    Table: Table.extend({
      styles: {
        th: { fontWeight: 600, color: "var(--ink-secondary)" },
      },
    }),
    Tabs: Tabs.extend({ defaultProps: { radius: "sm" } }),
    // Every modal in the app shares the same placement, shape, overlay and title style.
    Modal: Modal.extend({
      defaultProps: {
        centered: true,
        radius: "lg",
        padding: "lg",
        overlayProps: { backgroundOpacity: 0.35, blur: 3 },
      },
      styles: {
        title: { fontWeight: 600, fontSize: "var(--mantine-font-size-lg)" },
      },
    }),
  },
};

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <MantineProvider theme={theme}>
      <FeedbackProvider>
        <App />
      </FeedbackProvider>
    </MantineProvider>
  </StrictMode>,
);
