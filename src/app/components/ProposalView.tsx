import { longDay, money, totalOf, type Proposal } from "@/lib/proposal";

export function ProposalView({ p }: { p: Proposal }) {
  const total = totalOf(p);
  return (
    <div className="prop" data-testid="proposal">
      <div className="prop-band spread">
        <div><h2>{p.title}</h2>Prepared for {p.customerName}, {p.address}<br />Good through {longDay(p.goodThrough)}</div>
        <strong>{money(total)}</strong>
      </div>
      <div className="prop-in">
        <h3>What we will do</h3>
        <table><tbody>
          {p.items.map((i, n) => <tr key={n}><td><b>{i.name}</b><small>{i.detail}</small></td><td>{money(i.cents)}</td></tr>)}
          <tr className="sum"><td>Total</td><td>{money(total)}</td></tr>
        </tbody></table>
        <div className="grid2">
          <div><h3>How long it takes</h3><ul>{p.time.map((t, n) => <li key={n}>{t}</li>)}</ul></div>
          <div><h3>Not included</h3><ul>{p.excluded.map((t, n) => <li key={n}>{t}</li>)}</ul></div>
        </div>
        <h3>When the customer pays</h3>
        <table><tbody>{p.payments.map((x, n) => <tr key={n}><td><b>{x.name}</b><small>{x.when}</small></td><td>{money(x.cents)}</td></tr>)}</tbody></table>
      </div>
    </div>
  );
}
