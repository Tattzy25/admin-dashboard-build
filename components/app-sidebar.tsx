"use client"

import { useSidebar, Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarInput, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar"
import { CommandIcon, Settings2Icon } from "lucide-react"

type SidebarRecord = {
  id: string
  metadata: {
    name?: string
    group?: string
  }
}

type Props = {
  records: SidebarRecord[]
  activeId: string
  search: string
  onSearchChange: (value: string) => void
  onSelect: (id: string) => void
}

const groupTitles: Record<string, string> = {
  checkout: "Checkout",
  theme: "Brand & theme",
  generation: "Generation",
  battle: "Battle",
  player: "Player",
  interface: "Interface",
}

function titleCase(value: string) {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/^./, (first) => first.toUpperCase())
}

export function AppSidebar({ records, activeId, search, onSearchChange, onSelect }: Props) {
  const { isMobile, setOpenMobile } = useSidebar()
  const matchingRecords = records.filter((record) =>
    `${record.metadata.name ?? record.id} ${record.id} ${record.metadata.group ?? ""}`
      .toLowerCase()
      .includes(search.toLowerCase())
  )
  const groupedRecords = matchingRecords.reduce<Record<string, SidebarRecord[]>>((groups, record) => {
    const group = record.metadata.group ?? "other"
    groups[group] = [...(groups[group] ?? []), record]
    return groups
  }, {})

  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              className="data-[slot=sidebar-menu-button]:p-1.5!"
              render={<a href="/dashboard" />}
            >
              <CommandIcon className="size-5!" />
              <span className="text-base font-semibold">Roasttid</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup className="py-2">
          <SidebarInput
            aria-label="Find a setting"
            placeholder="Find a setting"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
          />
        </SidebarGroup>
        {Object.entries(groupedRecords).map(([group, groupRecords]) => (
          <SidebarGroup key={group}>
            <SidebarGroupLabel>{groupTitles[group] ?? titleCase(group)}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {groupRecords.map((record) => {
                  const name = record.metadata.name ?? titleCase(record.id)
                  return (
                    <SidebarMenuItem key={record.id}>
                      <SidebarMenuButton
                        isActive={record.id === activeId}
                        tooltip={name}
                        onClick={() => {
                          onSelect(record.id)
                          if (isMobile) setOpenMobile(false)
                        }}
                      >
                        <Settings2Icon />
                        <span>{name}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  )
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter>
        <div className="flex items-center gap-2 px-2 py-1 text-xs text-muted-foreground">
          <span aria-hidden="true" className="size-2 rounded-full bg-sidebar-ring" />
          <span>{records.length} settings groups loaded</span>
        </div>
      </SidebarFooter>
    </Sidebar>
  )
}
