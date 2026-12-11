import type { Metadata } from "next";
import "./globals.css";


export const metadata: Metadata = {
  title: "PerformLab App",
  description: "PerformLab Management App for your body",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
