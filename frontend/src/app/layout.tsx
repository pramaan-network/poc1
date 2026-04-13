import Sidebar from "@/src/components/layout/Sidebar";
import Header from "@/src/components/layout/Header";
import "./globals.css";

export const metadata = {
  title: "PRAMAAN | Sovereign Ledger System",
  description: "MetaRealm Technologies - Decentralized Trust Infrastructure",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="antialiased selection:bg-blue-100">
        {/* Sidebar is fixed, so it doesn't need a parent flex wrapper */}
        <Sidebar />

        {/* This margin-left (ml-20) offsets the fixed sidebar width (80px) */}
        <div className="flex flex-col min-h-screen ml-20 bg-[#F8FAFC]">
          <Header />
          <main className="p-8 animate-in fade-in duration-700">
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}