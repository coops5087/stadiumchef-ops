import "./globals.css";

export const metadata = {
  title: "StadiumChef Ops",
  description: "Culinary operations platform",
  appleWebApp: { capable: true, title: "Stadium Ops", statusBarStyle: "black" },
  icons: { apple: [{ url: "/pwa-icon/192", sizes: "192x192", type: "image/png" }] },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
