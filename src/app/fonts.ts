import { Libre_Baskerville, Poppins } from "next/font/google";

export const baskerville = Libre_Baskerville({
  subsets: ["latin"], weight: ["400", "700"], variable: "--font-libre-baskerville", display: "swap",
});
export const poppins = Poppins({
  subsets: ["latin"], weight: ["400", "600"], variable: "--font-poppins", display: "swap",
});
