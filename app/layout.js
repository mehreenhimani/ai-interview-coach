import "./globals.css";

export const metadata = {
  title: "Interview Coach AI — PM / AI PM practice",
  description: "Timed PM and AI PM interview practice with a transparent scoring rubric, follow-up questions, and local progress history.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
