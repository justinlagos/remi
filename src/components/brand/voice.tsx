import { brandEn } from "@/messages/brand.en";
import { Rules } from "./parts";
import { TableWrap } from "./table-wrap";

const copy = brandEn.voice;

export function VoicePairs() {
  const head = copy.head;
  return (
    <TableWrap label={copy.v02Title}>
      <table className="bs-table bs-table--voice">
        <thead><tr><th scope="col">{head.avoid}</th><th scope="col">{head.use}</th></tr></thead>
        <tbody>
          {copy.v02.map((pair) => (
            <tr key={pair.use}><td className="bs-voice__avoid">{pair.avoid}</td><td className="bs-voice__use">{pair.use}</td></tr>
          ))}
        </tbody>
      </table>
    </TableWrap>
  );
}

export function VoicePrinciples() {
  return <Rules items={copy.principles} />;
}

export function BannedWords() {
  const head = copy.wordsHead;
  return (
    <TableWrap label={copy.wordsTitle}>
      <table className="bs-table bs-table--words">
        <thead><tr><th scope="col">{head.word}</th><th scope="col">{head.because}</th><th scope="col">{head.instead}</th></tr></thead>
        <tbody>
          {copy.words.map((row) => (
            <tr key={row.word}><th scope="row" className="bs-voice__avoid">{row.word}</th><td>{row.because}</td><td className="bs-voice__use">{row.instead}</td></tr>
          ))}
        </tbody>
      </table>
    </TableWrap>
  );
}

type Group = (typeof copy.micro)[number]["group"];

export function Microcopy({ groups }: { groups?: Group[] }) {
  const head = copy.head;
  const order: Group[] = groups ?? ["errors", "empty", "confirmations", "money"];
  return (
    <TableWrap label={copy.microTitle}>
      <table className="bs-table bs-table--micro">
        <thead><tr><th scope="col">{head.avoid}</th><th scope="col">{head.use}</th><th scope="col">{head.why}</th></tr></thead>
        {order.map((group) => (
          <tbody key={group}>
            <tr className="bs-table__group"><th scope="colgroup" colSpan={3}>{copy.groups[group]}</th></tr>
            {copy.micro.filter((row) => row.group === group).map((row) => (
              <tr key={row.use}><td className="bs-voice__avoid">{row.avoid}</td><td className="bs-voice__use">{row.use}</td><td>{row.why}</td></tr>
            ))}
          </tbody>
        ))}
      </table>
    </TableWrap>
  );
}
