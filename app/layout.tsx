import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NYC Restaurant Reservation Assistant",
  description: "AI Voice Assistant for Restaurant Reservations in New York",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
