import * as React from "react";
import type { Meta } from "@storybook/nextjs-vite";
import { Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Banner } from "@/components/ui/banner";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Pagination } from "@/components/ui/pagination";
import { Stepper } from "@/components/ui/stepper";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Progress } from "@/components/ui/progress";
import { Kbd } from "@/components/ui/kbd";
import { RadioGroup, RadioItem } from "@/components/ui/radio-group";
import { Combobox } from "@/components/ui/combobox";
import { DatePicker } from "@/components/ui/date-picker";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CommandPalette } from "@/components/ui/command-palette";
import { SplitView } from "@/components/ui/split-view";

const meta: Meta = { title: "Components/Controls", parameters: { layout: "padded" } };
export default meta;

export const Buttons = () => (
  <div className="flex flex-wrap items-center gap-2">
    <Button><Plus /> New</Button><Button variant="secondary">Secondary</Button><Button variant="subtle">Subtle</Button><Button variant="ghost">Ghost</Button>
    <Button variant="critical">Raise alert</Button><Button variant="critical-outline">Withdraw</Button><Button loading>Saving</Button><Button disabled>Disabled</Button>
    <Button size="sm">Small</Button><Button size="lg">Large (48px)</Button>
  </div>
);

export const Badges = () => <div className="flex gap-2"><Badge tone="neutral">Draft</Badge><Badge tone="info">Submitted</Badge><Badge tone="success">Verified</Badge><Badge tone="warning">Expiring</Badge><Badge tone="critical">Expired</Badge></div>;

export const Banners = () => (
  <div className="grid max-w-xl gap-2">
    <Banner tone="info" title="Synthetic data">These records are invented for testing.</Banner>
    <Banner tone="success" title="Saved">Your changes were received by the server.</Banner>
    <Banner tone="warning" title="Not yet sent">3 items are queued on this device.</Banner>
    <Banner tone="critical" title="Connection lost" action={<Button size="sm" variant="critical-outline">Retry</Button>}>Alerts may be delayed until you are back online.</Banner>
  </div>
);

export const Navigation = () => {
  const [page, setPage] = React.useState(2);
  const [view, setView] = React.useState("week");
  return (
    <div className="grid max-w-2xl gap-5">
      <Breadcrumbs items={[{ label: "Workforce", href: "#" }, { label: "Schedule", href: "#" }, { label: "Week of 14 December" }]} />
      <SegmentedControl label="Roster view" value={view} onValueChange={setView} items={[{ value: "day", label: "Day" }, { value: "week", label: "Week" }, { value: "month", label: "Month" }]} />
      <Stepper current="details" steps={[{ id: "what", label: "What happened" }, { id: "details", label: "Details" }, { id: "people", label: "People" }, { id: "review", label: "Review" }]} />
      <Stepper compact current="people" steps={[{ id: "what", label: "What happened" }, { id: "details", label: "Details" }, { id: "people", label: "People" }, { id: "review", label: "Review" }]} />
      <Pagination page={page} pageSize={25} total={212} onPageChange={setPage} noun="officers" />
      <Progress label="Onboarding" value={60} />
    </div>
  );
};

export const Forms = () => {
  const [date, setDate] = React.useState<string | null>("2026-12-18");
  const [officer, setOfficer] = React.useState<string | null>(null);
  return (
    <div className="grid max-w-sm gap-4">
      <label className="grid gap-1 text-sm">Shift date<DatePicker value={date} onChange={setDate} today="2026-12-18" aria-label="Shift date" /></label>
      <label className="grid gap-1 text-sm">Officer<Combobox aria-label="Officer" value={officer} onValueChange={setOfficer} placeholder="Choose an officer" options={[{ value: "1", label: "Aisha Kerr", hint: "E1012" }, { value: "2", label: "Amara Hughes", hint: "E1014" }, { value: "3", label: "Callum Price", hint: "E1019" }]} /></label>
      <RadioGroup defaultValue="day" aria-label="Shift type"><RadioItem value="day" label="Day" hint="07:00 to 19:00" /><RadioItem value="night" label="Night" hint="19:00 to 07:00" /></RadioGroup>
      <Popover><PopoverTrigger asChild><Button variant="secondary">Open popover</Button></PopoverTrigger><PopoverContent>Filters go here.</PopoverContent></Popover>
    </div>
  );
};

export const Palette = () => {
  const [open, setOpen] = React.useState(true);
  return (
    <div>
      <Button variant="secondary" onClick={() => setOpen(true)}><Search /> Search <Kbd>Ctrl</Kbd><Kbd>K</Kbd></Button>
      <CommandPalette open={open} onOpenChange={setOpen} commands={[{ id: "a", label: "Schedule", group: "Workforce", onSelect: () => undefined }, { id: "b", label: "Employees", group: "People", onSelect: () => undefined }, { id: "c", label: "Incidents", group: "Operations", onSelect: () => undefined }]} />
    </div>
  );
};

export const MasterDetail = () => {
  const [open, setOpen] = React.useState(true);
  return (
    <div className="flex h-80 rounded-md border border-border">
      <SplitView detailOpen={open} onCloseDetail={() => setOpen(false)} detailTitle="INC-2003" list={<div className="p-4"><Button variant="secondary" onClick={() => setOpen(true)}>Open record</Button></div>} detail={<p className="p-4 text-sm">Detail content sits beside the list on wide screens and covers it on narrow ones.</p>} />
    </div>
  );
};
