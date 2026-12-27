import "./globals.css";
import OpsTapFeedback from "./ops-tap-feedback";

export const metadata = {
  title: "StadiumOps",
  description: "Culinary operations platform",
  appleWebApp: { capable: true, title: "StadiumOps", statusBarStyle: "black" },
  icons: { apple: [{ url: "/pwa-icon/192", sizes: "192x192", type: "image/png" }] },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body><OpsTapFeedback />{children}</body>
    </html>
  );
}
