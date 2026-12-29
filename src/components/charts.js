import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Rect, Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { colors, bristolColors, fonts } from '../theme';
import { formatShort, minutesOf } from '../lib/dates';
import { T } from './ui';

function useWidth() {
  const [w, setW] = useState(0);
  return [w, (e) => setW(Math.round(e.nativeEvent.layout.width))];
}

// Consistenza di ogni evacuazione negli ultimi 30 giorni.
// Fascia verde = tipi 3–5, la zona "normale".
export function BristolTimeline({ series }) {
  const [W, onLayout] = useWidth();
  const H = 176;
  const pad = { l: 26, r: 8, t: 8, b: 24 };
  const iw = Math.max(1, W - pad.l - pad.r);
  const ih = H - pad.t - pad.b;
  const y = (b) => pad.t + ((7 - b) / 6) * ih;
  const step = iw / series.length;
  const x = (i, t) => pad.l + step * i + step * (0.15 + 0.7 * (minutesOf(t) / 1440));
  return (
    <View onLayout={onLayout}>
      {W > 0 ? (
        <Svg width={W} height={H}>
          <Rect x={pad.l} y={y(5.4)} width={iw} height={y(2.6) - y(5.4)} fill={colors.floraSoft} rx={6} />
          {[1, 4, 7].map((b) => (
            <SvgText key={b} x={pad.l - 8} y={y(b) + 4} fontSize={10} fill={colors.inkSoft} textAnchor="end" fontFamily={fonts.semibold}>{b}</SvgText>
          ))}
          <Line x1={pad.l} x2={pad.l + iw} y1={y(4)} y2={y(4)} stroke={colors.flora} strokeWidth={1} strokeDasharray="3 4" />
          {series.map((d, i) => d.stools.map((s, k) => (
            <Circle key={`${d.date}-${k}`} cx={x(i, s.time)} cy={y(s.bristol)} r={4.6} fill={bristolColors[s.bristol]} stroke={colors.surface} strokeWidth={1.4} />
          )))}
          {[0, Math.floor(series.length / 2), series.length - 1].map((i) => (
            <SvgText key={i} x={pad.l + step * i + step / 2} y={H - 6} fontSize={10} fill={colors.inkSoft} textAnchor="middle" fontFamily={fonts.medium}>
              {formatShort(series[i].date)}
            </SvgText>
          ))}
        </Svg>
      ) : <View style={{ height: H }} />}
      <View style={styles.legend}>
        <T v="tiny">1 = dura</T>
        <T v="tiny">fascia verde = normale</T>
        <T v="tiny">7 = liquida</T>
      </View>
    </View>
  );
}

// Barre = quanto è andata male la pancia, linea = stress del giorno
export function StressGutChart({ series }) {
  const [W, onLayout] = useWidth();
  const H = 150;
  const pad = { l: 8, r: 8, t: 10, b: 22 };
  const iw = Math.max(1, W - pad.l - pad.r);
  const ih = H - pad.t - pad.b;
  const step = iw / series.length;
  const maxScore = Math.max(3, ...series.map((d) => (d.gut ? d.gut.score : 0)));
  const ys = (s) => pad.t + ((5 - s) / 4) * ih;
  let path = '';
  let pen = false;
  series.forEach((d, i) => {
    const s = d.psy && d.psy.stress;
    if (s) {
      path += `${pen ? 'L' : 'M'}${(pad.l + step * i + step / 2).toFixed(1)} ${ys(s).toFixed(1)} `;
      pen = true;
    } else pen = false;
  });
  return (
    <View onLayout={onLayout}>
      {W > 0 ? (
        <Svg width={W} height={H}>
          {series.map((d, i) => {
            if (!d.gut) return null;
            const h = Math.max(3, (d.gut.score / maxScore) * ih);
            return (
              <Rect key={d.date} x={pad.l + step * i + step * 0.18} y={pad.t + ih - h} width={step * 0.64} height={h} rx={Math.min(3, step * 0.3)}
                fill={d.gut.bad ? colors.beet : colors.line} opacity={d.gut.bad ? 0.45 : 1} />
            );
          })}
          <Path d={path} stroke={colors.plum} strokeWidth={2.8} fill="none" strokeLinejoin="round" strokeLinecap="round" />
          {series.map((d, i) => (d.psy && d.psy.stress ? (
            <Circle key={`s${d.date}`} cx={pad.l + step * i + step / 2} cy={ys(d.psy.stress)} r={2.6} fill={colors.plum} />
          ) : null))}
          {[0, series.length - 1].map((i) => (
            <SvgText key={i} x={pad.l + step * i + step / 2} y={H - 6} fontSize={10} fill={colors.inkSoft} textAnchor={i ? 'end' : 'start'} fontFamily={fonts.medium}>
              {formatShort(series[i].date)}
            </SvgText>
          ))}
        </Svg>
      ) : <View style={{ height: H }} />}
      <View style={styles.legendRow}>
        <View style={[styles.key, { backgroundColor: colors.beet }]} /><T v="tiny">giornata difficile</T>
        <View style={[styles.key, { backgroundColor: colors.line, marginLeft: 12 }]} /><T v="tiny">normale</T>
        <View style={[styles.keyLine, { marginLeft: 12 }]} /><T v="tiny">stress</T>
      </View>
    </View>
  );
}

export function DistributionBars({ dist }) {
  const max = Math.max(1, ...Object.values(dist));
  const total = Object.values(dist).reduce((a, b) => a + b, 0) || 1;
  return (
    <View style={{ gap: 7 }}>
      {[1, 2, 3, 4, 5, 6, 7].map((n) => (
        <View key={n} style={styles.distRow}>
          <Text style={styles.distLabel}>{n}</Text>
          <View style={styles.distTrack}>
            <View style={{ width: `${Math.max(dist[n] ? 4 : 0, (dist[n] / max) * 100)}%`, height: '100%', borderRadius: 6, backgroundColor: bristolColors[n] }} />
          </View>
          <Text style={styles.distValue}>{dist[n] ? `${Math.round((dist[n] / total) * 100)}%` : '–'}</Text>
        </View>
      ))}
    </View>
  );
}

export function WeekBars({ weeks }) {
  const max = Math.max(1, ...weeks.map((w) => w.total));
  return (
    <View style={styles.weekWrap}>
      {weeks.map((w) => (
        <View key={w.start} style={styles.weekCol}>
          <Text style={styles.weekVal}>{w.total || ''}</Text>
          <View style={[styles.weekBar, { height: 8 + (w.total / max) * 86 }]}>
            {w.bad ? <View style={{ height: `${(w.bad / Math.max(1, w.total)) * 100}%`, backgroundColor: colors.beet }} /> : null}
          </View>
          <Text style={styles.weekLabel} numberOfLines={1}>{w.label}</Text>
        </View>
      ))}
    </View>
  );
}

// Rischio relativo su scala logaritmica: il centro è ×1 (nessun effetto)
export function RiskScale({ rr, color = colors.beet }) {
  const lo = Math.log(0.5);
  const hi = Math.log(4);
  const pos = (v) => (Math.log(Math.max(0.5, Math.min(4, v))) - lo) / (hi - lo);
  const one = pos(1);
  const p = pos(rr);
  const left = Math.min(one, p);
  const width = Math.abs(p - one);
  return (
    <View style={styles.riskTrack}>
      <View style={[styles.riskFill, { left: `${left * 100}%`, width: `${Math.max(width * 100, 1.5)}%`, backgroundColor: rr >= 1 ? color : colors.flora }]} />
      <View style={[styles.riskOne, { left: `${one * 100}%` }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  legend: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  legendRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6, flexWrap: 'wrap' },
  key: { width: 10, height: 10, borderRadius: 3, marginRight: 5 },
  keyLine: { width: 14, height: 3, borderRadius: 2, backgroundColor: colors.plum, marginRight: 5 },
  distRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  distLabel: { width: 14, fontFamily: fonts.bold, fontSize: 13, color: colors.inkSoft, textAlign: 'center' },
  distTrack: { flex: 1, height: 14, borderRadius: 7, backgroundColor: colors.sunken, overflow: 'hidden' },
  distValue: { width: 40, textAlign: 'right', fontFamily: fonts.semibold, fontSize: 13, color: colors.ink },
  weekWrap: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  weekCol: { flex: 1, alignItems: 'center' },
  weekVal: { fontFamily: fonts.bold, fontSize: 12, color: colors.ink, marginBottom: 4 },
  weekBar: { width: '70%', borderRadius: 6, backgroundColor: colors.flora, overflow: 'hidden', justifyContent: 'flex-end' },
  weekLabel: { fontFamily: fonts.medium, fontSize: 10, color: colors.inkSoft, marginTop: 6 },
  riskTrack: { height: 8, borderRadius: 4, backgroundColor: colors.sunken, overflow: 'hidden', position: 'relative' },
  riskFill: { position: 'absolute', top: 0, bottom: 0, borderRadius: 4 },
  riskOne: { position: 'absolute', top: -2, bottom: -2, width: 2, backgroundColor: colors.inkSoft },
  cmpRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cmpLabel: { width: 92, color: colors.ink },
  cmpTrack: { flex: 1, height: 10, borderRadius: 5, backgroundColor: colors.sunken, overflow: 'hidden' },
  cmpValue: { width: 38, textAlign: 'right', fontFamily: fonts.bold, fontSize: 13, color: colors.ink },
  cmpCount: { width: 56, textAlign: 'right' },
});

// ---------------------------------------------------------------------
//  Grafici per periodi e raggruppamenti scelti dall'utente
// ---------------------------------------------------------------------

function axisLabels(items) {
  if (items.length <= 8) return items.map((_, i) => i);
  return [0, Math.floor((items.length - 1) / 2), items.length - 1];
}

// Colonne con fascia di riferimento opzionale e linea sovrapposta (0..lineMax)
export function ColumnChart({ items, value, max, color, band, line, lineMax = 5, height = 150, empty }) {
  const [W, onLayout] = useWidth();
  const pad = { l: 36, r: 8, t: 10, b: 22 };
  const iw = Math.max(1, W - pad.l - pad.r);
  const ih = height - pad.t - pad.b;
  const step = iw / Math.max(1, items.length);
  const vals = items.map(value);
  const top = Math.max(max || 0, ...vals.filter((v) => v !== null), 0.0001);
  const y = (v) => pad.t + ih - (v / top) * ih;
  const yl = (v) => pad.t + ih - ((v - 1) / (lineMax - 1)) * ih;
  let path = '';
  let pen = false;
  if (line) {
    items.forEach((it, i) => {
      const v = line(it);
      if (v !== null && v !== undefined) {
        path += `${pen ? 'L' : 'M'}${(pad.l + step * i + step / 2).toFixed(1)} ${yl(v).toFixed(1)} `;
        pen = true;
      } else pen = false;
    });
  }
  const fmt = (v) => (top <= 1.0001 ? `${Math.round(v * 100)}%` : Number.isInteger(v) ? String(v) : v.toFixed(1).replace('.', ','));
  return (
    <View onLayout={onLayout}>
      {W > 0 ? (
        <Svg width={W} height={height}>
          {band ? <Rect x={pad.l} y={y(Math.min(band[1], top))} width={iw} height={Math.max(0, y(band[0]) - y(Math.min(band[1], top)))} fill={colors.floraSoft} rx={4} /> : null}
          {[0, top].map((v) => (
            <SvgText key={v} x={pad.l - 6} y={y(v) + 4} fontSize={10} fill={colors.inkSoft} textAnchor="end" fontFamily={fonts.semibold}>{fmt(v)}</SvgText>
          ))}
          <Line x1={pad.l} x2={pad.l + iw} y1={y(0)} y2={y(0)} stroke={colors.line} strokeWidth={1} />
          {items.map((it, i) => {
            const v = vals[i];
            const w = Math.max(2, step * 0.64);
            const x = pad.l + step * i + (step - w) / 2;
            if (v === null || v === undefined) {
              return <Rect key={i} x={x} y={y(0) - 2} width={w} height={2} fill={colors.line} />;
            }
            const h = Math.max(2, (v / top) * ih);
            return <Rect key={i} x={x} y={pad.t + ih - h} width={w} height={h} rx={Math.min(3, w / 3)} fill={color ? color(it, v) : colors.flora} />;
          })}
          {line ? <Path d={path} stroke={colors.plum} strokeWidth={2.6} fill="none" strokeLinejoin="round" strokeLinecap="round" /> : null}
          {line ? items.map((it, i) => {
            const v = line(it);
            return v !== null && v !== undefined ? <Circle key={`l${i}`} cx={pad.l + step * i + step / 2} cy={yl(v)} r={2.6} fill={colors.plum} /> : null;
          }) : null}
          {axisLabels(items).map((i) => (
            <SvgText key={`x${i}`} x={pad.l + step * i + step / 2} y={height - 6} fontSize={10} fill={colors.inkSoft}
              textAnchor={items.length > 8 ? (i === 0 ? 'start' : i === items.length - 1 ? 'end' : 'middle') : 'middle'} fontFamily={fonts.medium}>
              {items[i].label}
            </SvgText>
          ))}
        </Svg>
      ) : <View style={{ height }} />}
      {empty ? <T v="tiny" style={{ textAlign: 'center' }}>{empty}</T> : null}
    </View>
  );
}

// Composizione della consistenza per periodo: dure / normali / molli
export function CompositionChart({ items, height = 150 }) {
  const [W, onLayout] = useWidth();
  const pad = { l: 36, r: 8, t: 8, b: 22 };
  const iw = Math.max(1, W - pad.l - pad.r);
  const ih = height - pad.t - pad.b;
  const step = iw / Math.max(1, items.length);
  const parts = [['hard', bristolColors[2]], ['normal', colors.flora], ['loose', colors.beet]];
  return (
    <View onLayout={onLayout}>
      {W > 0 ? (
        <Svg width={W} height={height}>
          {[0, 1].map((v) => (
            <SvgText key={v} x={pad.l - 6} y={pad.t + ih - v * ih + 4} fontSize={10} fill={colors.inkSoft} textAnchor="end" fontFamily={fonts.semibold}>{`${v * 100}%`}</SvgText>
          ))}
          {items.map((it, i) => {
            const w = Math.max(2, step * 0.64);
            const x = pad.l + step * i + (step - w) / 2;
            if (!it.total) return <Rect key={i} x={x} y={pad.t + ih - 2} width={w} height={2} fill={colors.line} />;
            let acc = 0;
            return parts.map(([k, c]) => {
              const h = (it[k] / it.total) * ih;
              const r = <Rect key={`${i}${k}`} x={x} y={pad.t + ih - acc - h} width={w} height={h} fill={c} />;
              acc += h;
              return r;
            });
          })}
          {axisLabels(items).map((i) => (
            <SvgText key={`x${i}`} x={pad.l + step * i + step / 2} y={height - 6} fontSize={10} fill={colors.inkSoft}
              textAnchor={items.length > 8 ? (i === 0 ? 'start' : i === items.length - 1 ? 'end' : 'middle') : 'middle'} fontFamily={fonts.medium}>
              {items[i].label}
            </SvgText>
          ))}
        </Svg>
      ) : <View style={{ height }} />}
      <View style={styles.legendRow}>
        <View style={[styles.key, { backgroundColor: bristolColors[2] }]} /><T v="tiny">dure (tipo 1–2)</T>
        <View style={[styles.key, { backgroundColor: colors.flora, marginLeft: 12 }]} /><T v="tiny">normali (3–5)</T>
        <View style={[styles.key, { backgroundColor: colors.beet, marginLeft: 12 }]} /><T v="tiny">molli (6–7)</T>
      </View>
    </View>
  );
}

// Due barre a confronto, con percentuale e conteggio: il mattone di tutte
// le spiegazioni ("con X: 56%, 22 su 39" contro "senza X: 11%, 3 su 28")
export function CompareBars({ rows }) {
  return (
    <View style={{ gap: 6 }}>
      {rows.map((r) => (
        <View key={r.label} style={styles.cmpRow}>
          <T v="tiny" style={styles.cmpLabel} numberOfLines={2}>{r.label}</T>
          <View style={styles.cmpTrack}>
            <View style={{ width: `${Math.max(r.n ? 2 : 0, (r.k / Math.max(1, r.n)) * 100)}%`, height: '100%', borderRadius: 5, backgroundColor: r.color || colors.beet }} />
          </View>
          <Text style={styles.cmpValue}>{r.n ? `${Math.round((r.k / r.n) * 100)}%` : '–'}</Text>
          <T v="tiny" style={styles.cmpCount}>{r.n ? `${r.k} su ${r.n}` : 'nessun dato'}</T>
        </View>
      ))}
    </View>
  );
}
