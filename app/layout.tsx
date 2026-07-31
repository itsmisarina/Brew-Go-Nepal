import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "BrewGo Nepal | Portable Espresso Maker", description: "Rich espresso wherever the road takes you." };
export default function RootLayout({ children }: Readonly<{children: React.ReactNode}>) { return <html lang="en"><body>{children}</body></html>; }
