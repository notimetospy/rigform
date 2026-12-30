import { GeistSans } from "geist/font/sans";
import "./style.css";
export const metadata = {
  title: "Rigform | PC Configurator",
  description: "Configure a PC and explore its components in 3D.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={GeistSans.className}>
      <body>{children}</body>
    </html>
  );
}
