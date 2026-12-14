import { BookOpen, CalendarDays, Check, ChevronRight, ClipboardList, MapPin, MessageSquare, ShieldCheck, Smartphone } from "lucide-react";

const activity = [
  { icon: ClipboardList, label: "Incident report submitted", detail: "North Gate · INC-0241", time: "21:42" },
  { icon: MessageSquare, label: "Control room updated", detail: "Site channel", time: "21:45" },
  { icon: Check, label: "Supervisor review completed", detail: "Audit trail recorded", time: "21:51" },
];

export function IncidentPreview({ compact = false }: { compact?: boolean }) {
  return <figure className={`marketing-preview${compact ? " marketing-preview--compact" : ""}`}>
    <figcaption className="marketing-preview-caption"><ShieldCheck size={17} aria-hidden /> Incident record <small>Example</small></figcaption>
    <div className="marketing-preview-summary">
      <div><small>INC-0241</small><p>Unauthorised access attempt</p></div>
      <span><Check size={13} aria-hidden /> Reviewed</span>
    </div>
    <p className="marketing-preview-site"><MapPin size={13} aria-hidden /> North Gate</p>
    {!compact && <ol className="marketing-activity">
      {activity.map(({ icon: Icon, label, detail, time }) => <li key={label}>
        <span className="marketing-activity-icon"><Icon size={16} aria-hidden /></span>
        <div><strong>{label}</strong><small>{detail}</small></div>
        <span className="marketing-activity-time">{time}</span><ChevronRight size={13} aria-hidden />
      </li>)}
    </ol>}
  </figure>;
}

const exampleShifts = [
  { site: "North Gate", shift: "06:00–14:00", status: "Assigned" },
  { site: "Reception", shift: "08:00–16:00", status: "Assigned" },
  { site: "Service yard", shift: "14:00–22:00", status: "Open" },
];

export function RotaPreview() {
  return <figure className="marketing-preview">
    <figcaption className="marketing-preview-caption"><CalendarDays size={17} aria-hidden /> Site rota <small>Example</small></figcaption>
    <table className="marketing-rota">
      <thead><tr><th scope="col">Assignment</th><th scope="col">Shift</th><th scope="col">Coverage</th></tr></thead>
      <tbody>{exampleShifts.map(({ site, shift, status }) => <tr key={site}>
        <th scope="row">{site}</th><td>{shift}</td><td><span className={`marketing-preview-status${status === "Open" ? " marketing-preview-status--open" : ""}`}>{status}</span></td>
      </tr>)}</tbody>
    </table>
  </figure>;
}

const mobileEntries = [
  { icon: ClipboardList, title: "Report an incident", detail: "Start a new record" },
  { icon: BookOpen, title: "Pocket notebook", detail: "Record an observation" },
  { icon: MessageSquare, title: "Site messages", detail: "Updates from your team" },
];

export function MobilePreview() {
  return <figure className="marketing-preview marketing-preview--phone">
    <figcaption className="marketing-preview-caption"><Smartphone size={17} aria-hidden /> Vardren Mobile <small>Example</small></figcaption>
    <div className="marketing-phone-site"><MapPin size={17} aria-hidden /><span>North Gate</span></div>
    <ul className="marketing-activity">{mobileEntries.map(({ icon: Icon, title, detail }) => (
      <li key={title}>
        <span className="marketing-activity-icon"><Icon size={16} aria-hidden /></span>
        <div><strong>{title}</strong><small>{detail}</small></div><ChevronRight size={14} aria-hidden />
      </li>
    ))}</ul>
  </figure>;
}
