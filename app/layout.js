import "./globals.css";
import OpsTapFeedback from "./ops-tap-feedback";
import AnalyticsCollector from "./analytics-client";
import ChefPageNavigation from "./chef-page-navigation";

export const metadata = {
  title: "StadiumOps",
  description: "Culinary operations platform",
  appleWebApp: { capable: true, title: "StadiumOps", statusBarStyle: "black" },
  icons: { apple: [{ url: "/stadiumops-icon-192.png", sizes: "192x192", type: "image/png" }] },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body><AnalyticsCollector /><OpsTapFeedback /><ChefPageNavigation />{children}</body>
    </html>
  );
}
