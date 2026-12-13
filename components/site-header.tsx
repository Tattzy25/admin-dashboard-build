import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"

type Props = {
  title: string
}

export function SiteHeader({ title }: Props) {
  return (
    <header className="flex h-(--header-height) shrink-0 items-center gap-2 border-b bg-background px-4 transition-[width,height] ease-linear md:px-6">
      <SidebarTrigger className="-ml-1" />
      <Separator orientation="vertical" className="mx-2 h-4" />
      <div className="flex min-w-0 flex-1 items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold tracking-[0.12em] text-muted-foreground">ROASTTID SETTINGS</p>
          <h1 className="truncate text-sm font-medium">{title}</h1>
        </div>
        <span className="hidden shrink-0 font-mono text-[10px] text-muted-foreground sm:inline">settings.roasttid.com</span>
      </div>
    </header>
  )
}
