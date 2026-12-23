import path from "node:path";
import { Document, Font, Image, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { longDay, money, totalOf, type Proposal } from "./proposal";
import { sniffImage } from "./filetype";

const dir = path.join(process.cwd(), "src/app/fonts/pdf");
Font.register({
  family: "Barlow",
  fonts: [400, 500, 600].map((w) => ({ src: path.join(dir, `barlow-latin-${w}-normal.woff`), fontWeight: w })),
});
Font.register({ family: "BarlowC", src: path.join(dir, "barlow-semi-condensed-latin-700-normal.woff"), fontWeight: 700 });
Font.registerHyphenationCallback((w) => [w]);

const BLUE = "#1b62a8";
/** Every size is multiplied by k, so a long proposal can shrink to stay on one page. */
const styles = (k: number) => StyleSheet.create({
  page: { fontFamily: "Barlow", fontSize: 10.6 * k, lineHeight: 1.35, paddingTop: 34, paddingBottom: 34, paddingHorizontal: 43, color: "#000" },
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 20 * k },
  company: { fontFamily: "BarlowC", fontWeight: 700, fontSize: 23 * k, lineHeight: 1.1, flex: 1 },
  logo: { maxHeight: 48, maxWidth: 110, objectFit: "contain", objectPosition: "left" },
  contact: { fontSize: 10 * k, textAlign: "right" },
  band: { backgroundColor: BLUE, color: "#fff", marginHorizontal: -43, marginTop: 13 * k, marginBottom: 13 * k, paddingVertical: 13 * k, paddingHorizontal: 43, flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 24 * k },
  title: { fontFamily: "BarlowC", fontWeight: 700, fontSize: 19 * k, lineHeight: 1.15, marginBottom: 3 * k },
  total: { fontFamily: "BarlowC", fontWeight: 700, fontSize: 33 * k, lineHeight: 1.05, textAlign: "right" },
  h2: { fontFamily: "BarlowC", fontWeight: 700, fontSize: 13 * k, color: BLUE, marginBottom: 2 * k },
  row: { flexDirection: "row", justifyContent: "space-between", gap: 28 * k, paddingVertical: 4.5 * k, borderBottomWidth: 0.75, borderBottomColor: "#ccd6df" },
  strong: { fontWeight: 600 },
  detail: { color: "#3d4852", fontSize: 10 * k },
  sum: { flexDirection: "row", justifyContent: "space-between", borderTopWidth: 1.5, borderTopColor: "#000", marginTop: -0.75 * k, paddingTop: 5 * k, fontFamily: "BarlowC", fontWeight: 700, fontSize: 14 * k },
  bullet: { flexDirection: "row", gap: 6 * k, marginBottom: 1.5 * k },
  mark: { position: "absolute", top: 330, left: 0, right: 0, textAlign: "center", fontFamily: "BarlowC", fontWeight: 700, fontSize: 104, lineHeight: 1, color: "#c4322b", opacity: 0.16, transform: "rotate(-32deg)" },
});
type Styles = ReturnType<typeof styles>;

const Bullets = ({ s, lines }: { s: Styles; lines: string[] }) => (
  <>
    {lines.filter(Boolean).map((t, i) => (
      <View key={i} style={s.bullet}><Text>•</Text><Text style={{ flex: 1 }}>{t}</Text></View>
    ))}
  </>
);

const Row = ({ s, name, detail, cents }: { s: Styles; name: string; detail: string; cents: number }) => (
  <View style={s.row} wrap={false}>
    <View style={{ flex: 1 }}><Text style={s.strong}>{name}</Text>{detail ? <Text style={s.detail}>{detail}</Text> : null}</View>
    <Text style={s.strong}>{money(cents)}</Text>
  </View>
);

export type Letterhead = { company: string; phone: string | null; city: string | null; license: string | null; logo: Buffer | null };

function img(data: Buffer) {
  return { data, format: sniffImage(data) === "image/png" ? ("png" as const) : ("jpg" as const) };
}

type Options = { preview: boolean; photos: Buffer[]; footer?: string };

/** The proposal as a PDF. `preview` prints a mark across it until it is paid for. */
export async function renderProposal(p: Proposal, from: Letterhead, opts: Options): Promise<Buffer> {
  // One page: try full size first, then smaller until it fits. A job too long for one readable
  // page keeps full-size print and runs to a second.
  let k = 1;
  for (const size of [1, 0.93, 0.86, 0.8, 0.74]) {
    const pdf = await draw(p, from, { ...opts, photos: [] }, size);
    if (pdf.toString("latin1").match(/\/Type \/Page\b(?!s)/g)?.length === 1) {
      if (!opts.photos.length) return pdf;
      k = size;
      break;
    }
  }
  return draw(p, from, opts, k);
}

function draw(p: Proposal, from: Letterhead, opts: Options, k: number): Promise<Buffer> {
  const s = styles(k);
  const total = money(totalOf(p));
  const mark = opts.preview ? <Text style={s.mark} fixed>PREVIEW</Text> : null;
  return renderToBuffer(
    <Document title={`${p.title}, ${p.customerName}`} author={from.company}>
      <Page size="LETTER" style={s.page}>
        <View style={s.head}>
          {from.logo ? <Image src={img(from.logo)} style={s.logo} /> : null}
          <Text style={s.company}>{from.company}</Text>
          <View style={s.contact}>
            {from.phone ? <Text>{from.phone}</Text> : null}
            {from.city ? <Text>{from.city}</Text> : null}
            {from.license ? <Text>CSLB license no. {from.license}</Text> : null}
          </View>
        </View>
        <View style={s.band}>
          <View style={{ flex: 1 }}>
            <Text style={s.title}>{p.title}</Text>
            <Text>Prepared for {p.customerName}, {p.address}</Text>
            <Text>{longDay(p.date)}</Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={s.total}>{total}</Text>
            <Text style={{ fontWeight: 500, textAlign: "right" }}>Good through {longDay(p.goodThrough)}</Text>
          </View>
        </View>
        <Text style={s.h2}>What we will do</Text>
        {p.items.map((i, n) => <Row s={s} key={n} name={i.name} detail={i.detail} cents={i.cents} />)}
        <View style={s.sum} wrap={false}><Text>Total</Text><Text>{total}</Text></View>
        <View style={{ flexDirection: "row", gap: 30, marginTop: 10 * k }} wrap={false}>
          <View style={{ flex: 1 }}><Text style={s.h2}>How long it takes</Text><Bullets s={s} lines={p.time} /></View>
          <View style={{ flex: 1 }}><Text style={s.h2}>Not included</Text><Bullets s={s} lines={p.excluded} /></View>
        </View>
        <View style={{ marginTop: 9 * k }} wrap={false}>
          <Text style={s.h2}>When you pay</Text>
          {p.payments.map((x, n) => <Row s={s} key={n} name={x.name} detail={x.when} cents={x.cents} />)}
        </View>
        <View style={{ marginTop: 9 * k }} wrap={false}>
          <Text style={s.h2}>To go ahead</Text>
          <Text>
            Reply “yes” and tell us which start date works. We will send a written contract to sign before any deposit is paid or work
            begins. This proposal is a price, not the contract.
          </Text>
          {opts.footer ? <Text style={{ fontSize: 8.8, color: "#3d4852", marginTop: 7 }}>{opts.footer}</Text> : null}
        </View>
        {mark}
      </Page>
      {opts.photos.length > 0 && (
        <Page size="LETTER" style={s.page}>
          <Text style={[s.title, { color: BLUE, marginBottom: 10 }]}>Photos of the job</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
            {opts.photos.map((b, i) => <Image key={i} src={img(b)} style={{ width: 257, height: 200, objectFit: "contain", objectPosition: "left top" }} />)}
          </View>
          {mark}
        </Page>
      )}
    </Document>,
  );
}
