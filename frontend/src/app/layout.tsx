import type { Metadata } from "next";
import localFont from "next/font/local";
import { JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = localFont({
  src: [
    {
      path: "../fonts/Inter-VariableFont_opsz,wght.ttf",
      weight: "100 900",
      style: "normal",
    },
    {
      path: "../fonts/Inter-Italic-VariableFont_opsz,wght.ttf",
      weight: "100 900",
      style: "italic",
    },
  ],
  variable: "--font-inter",
  display: "swap",
});

const runiga = localFont({
  src: "../fonts/Runiga.otf",
  weight: "400",
  style: "normal",
  variable: "--font-runiga",
  display: "swap",
});

const interExtraLight = localFont({
  src: "../fonts/Inter_24pt-ExtraLight.ttf",
  weight: "200",
  style: "normal",
  variable: "--font-inter-extralight",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
});

export const metadata: Metadata = {
  title: "ScholarGraph — AI Research Intelligence Workbench",
  description:
    "Auditable multi-agent academic research intelligence, full-PDF reading, knowledge graph world modeling, peer critique, and citation verification.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${runiga.variable} ${interExtraLight.variable} ${jetbrainsMono.variable}`}
    >
      <body className="bg-[#FAFAFA] text-[#111827] font-sans antialiased selection:bg-[#111111] selection:text-white">
        {children}
      </body>
    </html>
  );
}
