import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Outfit } from "next/font/google";
import { ExperienceShell } from "@/components/navigation/ExperienceShell";
import { TribunalProvider } from "@/components/providers/TribunalProvider";
import "./globals.css";

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
  display: "swap",
});

const display = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-display",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "The Cosmic Tribunal",
    template: "%s · The Cosmic Tribunal",
  },
  description:
    "Case 001, The Last Audit of Humanity. Earth is the witness. The visitor investigates the record, hears both sides, and joins the jury.",
  applicationName: "The Cosmic Tribunal",
  authors: [{ name: "Nexora" }],
};

export const viewport: Viewport = {
  themeColor: "#050509",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${outfit.variable} ${display.variable} h-full antialiased`}>
      <body>
        <TribunalProvider>
          <ExperienceShell>{children}</ExperienceShell>
        </TribunalProvider>
      </body>
    </html>
  );
}
