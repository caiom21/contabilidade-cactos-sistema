import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { Sidebar } from "@/components/layout/Sidebar";
import { Header } from "@/components/layout/Header";
import { useUIStore } from "@/store/ui.store";

export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar />
      {/* Content offset by sidebar width on desktop */}
      <div className="flex flex-col flex-1 lg:ml-[280px] transition-all duration-300">
        <Header />
        {/* Content below fixed header */}
        <main className="flex-1 pt-16" id="main-content">
          {children}
        </main>
      </div>
    </div>
  );
}
