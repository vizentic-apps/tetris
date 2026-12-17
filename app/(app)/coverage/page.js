import Link from 'next/link';
import { query } from '@/lib/db';

export const metadata = { title: 'Country coverage — CyberLast' };

const COLS = [['cyber_law', 'Cyber law'], ['cii_rules', 'CII rules'], ['dp_law', 'Data protection law'], ['cybercrime_law', 'Cybercrime law'], ['cyber_strategy', 'Strategy'], ['rail_instruments', 'Rail instruments'], ['rail_cyber_specific', 'Rail cyber']];

export default async function Coverage({ searchParams }) {
  const sp = await searchParams;
  const rows = await query(`select c.*, k.rail_priority from country_coverage c left join countries k on k.country=c.country
                            where ($1::text is null or c.region=$1) order by c.region, c.country`, [sp.region || null]);
  const regions = [...new Set((await query('select distinct region from country_coverage order by 1')).map((r) => r.region))];
  return (
    <>
      <div className="head"><div><h1>Country coverage</h1><p className="sub">Which legal building blocks exist per country, from the instruments in the library.</p></div></div>
      <form className="filters" aria-label="Filter by region">
        <div><label htmlFor="region">Region</label><select id="region" name="region" defaultValue={sp.region ?? ''}><option value="">All</option>{regions.map((r) => <option key={r}>{r}</option>)}</select></div>
        <button className="btn ghost" type="submit">Apply</button>
      </form>
      <div className="tablewrap"><table>
        <thead><tr><th scope="col">Country</th><th scope="col" className="num">Instruments</th>{COLS.map(([, l]) => <th key={l} scope="col">{l}</th>)}<th scope="col" className="num">Unsettled</th><th scope="col">Rail priority</th></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.country + r.region}>
            <td><Link href={`/regulations?country=${encodeURIComponent(r.country)}`}>{r.country}</Link><div className="sub">{r.region}</div></td>
            <td className="num">{r.instruments}</td>
            {COLS.map(([k, l]) => <td key={k} aria-label={`${l}: ${r[k] ? 'yes' : 'no'}`}>{r[k] ? <span className="pill ok">Yes</span> : <span className="pill muted">No</span>}</td>)}
            <td className="num">{r.unsettled}</td><td>{r.rail_priority ?? '—'}</td>
          </tr>
        ))}</tbody>
      </table></div>
    </>
  );
}
