import Header from "@/components/header";
import { ScrollArea } from "@/components/ui/scroll-area";

/** Every page except the full-screen game: the header above, the page scrolls below. */
export default function SiteLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="flex h-screen flex-col">
      <Header />
      <ScrollArea className="flex flex-1 flex-col px-4">{children}</ScrollArea>
    </div>
  );
}
