import type { Config } from "tailwindcss";
export default { content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"], theme: { extend: { colors: { coffee: "#6F4E37", cream: "#F8F5F2", gold: "#D4A017", ink: "#2E2E2E" }, boxShadow: { glow: "0 20px 55px rgba(111, 78, 55, .16)" } } }, plugins: [] } satisfies Config;
