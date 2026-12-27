import type { Metadata } from "next";
import { baskerville, poppins } from "./fonts";
import { Providers } from "./providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "Side quest: your 2027 Harada board",
  description: "Turn one goal for 2027 into a 9 × 9 Harada board with pictures, then into daily habits.",
};

// Sets the saved accent before the first paint so the colour never flashes
const accentScript = `try{var a=localStorage.getItem("sidequest-accent");if(/^#[0-9A-Fa-f]{6}$/.test(a))document.documentElement.style.setProperty("--pick",a)}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${baskerville.variable} ${poppins.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: accentScript }} />
      </head>
      <body className="min-h-dvh flex flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
