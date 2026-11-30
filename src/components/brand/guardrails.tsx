import { brandEn, fill } from "@/messages/brand.en";
import { BRAND_DIR, PDF_FILE, PDF_PATH } from "./data";
import { ItemTitle, Rules, type ItemTag } from "./parts";
import { TableWrap } from "./table-wrap";

export function Guardrails({ as, part = "both" }: { as?: ItemTag; part?: "access" | "compliance" | "both" }) {
  const copy = brandEn.a11y;
  return (
    <div className={part === "both" ? "bs-grid bs-grid--2" : undefined}>
      {part !== "compliance" && (
        <div className="bs-item">
          <ItemTitle as={as}>{copy.accessTitle}</ItemTitle>
          <Rules items={copy.access} tone="do" />
        </div>
      )}
      {part !== "access" && (
        <div className="bs-item">
          <ItemTitle as={as}>{copy.complianceTitle}</ItemTitle>
          <Rules items={copy.compliance} tone="do" />
          <p className="bs-caption">{copy.sourceNote}</p>
        </div>
      )}
    </div>
  );
}

export function GovernanceAreas({ as }: { as?: ItemTag }) {
  return (
    <ul className="bs-grid bs-grid--4">
      {brandEn.governance.v02.map((area) => (
        <li key={area.title} className="bs-item">
          <ItemTitle as={as}>{area.title}</ItemTitle>
          <p className="bs-item__body">{area.body}</p>
        </li>
      ))}
    </ul>
  );
}

type Status = (typeof brandEn.governance.items)[number]["status"];
const ORDER: Status[] = ["open", "decision", "interim", "done"];

export function Checklist({ statuses = ORDER }: { statuses?: Status[] }) {
  const copy = brandEn.governance;
  const items = statuses.flatMap((status) => copy.items.filter((item) => item.status === status));
  return (
    <TableWrap label={copy.checklistTitle}>
      <table className="bs-table bs-checklist">
        <thead><tr><th scope="col">{copy.head.status}</th><th scope="col">{copy.head.item}</th><th scope="col">{copy.head.owner}</th></tr></thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.item}>
              <td><span className={`bs-status-tag bs-status-tag--${item.status}`}>{copy.statusLabels[item.status]}</span></td>
              <td>{item.item}</td>
              <td>{item.owner}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableWrap>
  );
}

export function Downloads({ links = true }: { links?: boolean }) {
  const copy = brandEn.downloads;
  return (
    <TableWrap label={brandEn.chapters.downloads.name}>
      <table className="bs-table bs-downloads">
        <thead><tr><th scope="col">{copy.head.file}</th><th scope="col">{copy.head.use}</th></tr></thead>
        <tbody>
          <tr>
            <th scope="row">
              {links
                ? <a className="bs-link" href={PDF_PATH} download aria-label={fill(copy.download, { file: PDF_FILE })}>{copy.pdf.label}</a>
                : <span className="bs-strong">{copy.pdf.label}</span>}
            </th>
            <td>{copy.pdf.use}</td>
          </tr>
          {copy.files.map((file) => (
            <tr key={file.file}>
              <th scope="row">
                {links
                  ? <a className="bs-link" href={`${BRAND_DIR}/${file.file}`} download aria-label={fill(copy.download, { file: file.file })}>{file.file}</a>
                  : <span className="bs-strong">{`${BRAND_DIR}/${file.file}`}</span>}
              </th>
              <td>{file.use}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableWrap>
  );
}
