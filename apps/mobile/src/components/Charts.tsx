import { ScrollView, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, G, Line, Rect, Text as SvgText } from "react-native-svg";
import { useTheme } from "../theme";

export interface SingleBarDatum {
  label: string;
  value: number;
}

export function SingleBarChart({
  data,
  height = 170,
  positiveColor,
  negativeColor,
}: {
  data: SingleBarDatum[];
  height?: number;
  positiveColor?: string;
  negativeColor?: string;
}) {
  const { colors } = useTheme();
  if (data.length === 0) {
    return <Text style={[styles.empty, { color: colors.inkMuted }]}>No data yet.</Text>;
  }

  const pos = positiveColor ?? colors.primary;
  const neg = negativeColor ?? colors.danger;
  const maxAbs = Math.max(1, ...data.map((d) => Math.abs(d.value)));
  const hasNeg = data.some((d) => d.value < 0);
  const barWidth = 28;
  const gap = 16;
  const padX = 16;
  const padTop = 18;
  const padBottom = 28;
  const plotHeight = height - padTop - padBottom;
  const baselineY = hasNeg ? padTop + plotHeight / 2 : padTop + plotHeight;
  const chartWidth = Math.max(280, padX * 2 + data.length * (barWidth + gap));

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      <Svg width={chartWidth} height={height}>
        <Line x1={padX} y1={baselineY} x2={chartWidth - padX} y2={baselineY} stroke={colors.hairline} strokeWidth={1} />
        {data.map((d, i) => {
          const x = padX + i * (barWidth + gap);
          const ratio = Math.abs(d.value) / maxAbs;
          const maxBarH = hasNeg ? plotHeight / 2 - 4 : plotHeight - 4;
          const h = Math.max(2, ratio * maxBarH);
          const y = d.value >= 0 ? baselineY - h : baselineY;
          const shortLabel = d.label.length > 7 ? d.label.slice(0, 6) : d.label;
          return (
            <G key={`${d.label}-${i}`}>
              <Rect x={x} y={y} width={barWidth} height={h} rx={4} fill={d.value >= 0 ? pos : neg} />
              <SvgText
                x={x + barWidth / 2}
                y={height - 8}
                fontSize={10}
                fill={colors.inkMuted}
                textAnchor="middle"
              >
                {shortLabel}
              </SvgText>
            </G>
          );
        })}
      </Svg>
    </ScrollView>
  );
}

export interface DualBarDatum {
  label: string;
  a: number;
  b: number;
}

export function DualBarChart({
  data,
  labelA = "Income",
  labelB = "Expense",
  height = 180,
}: {
  data: DualBarDatum[];
  labelA?: string;
  labelB?: string;
  height?: number;
}) {
  const { colors } = useTheme();
  if (data.length === 0) {
    return <Text style={[styles.empty, { color: colors.inkMuted }]}>No data yet.</Text>;
  }

  const maxVal = Math.max(1, ...data.flatMap((d) => [d.a, d.b]));
  const barW = 14;
  const innerGap = 3;
  const groupW = barW * 2 + innerGap;
  const groupGap = 16;
  const padX = 14;
  const padTop = 16;
  const padBottom = 26;
  const plotH = height - padTop - padBottom;
  const baselineY = padTop + plotH;
  const chartWidth = Math.max(300, padX * 2 + data.length * (groupW + groupGap));

  return (
    <View style={{ gap: 8 }}>
      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: colors.green }]} />
          <Text style={[styles.legendText, { color: colors.inkMuted }]}>{labelA}</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: colors.danger }]} />
          <Text style={[styles.legendText, { color: colors.inkMuted }]}>{labelB}</Text>
        </View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <Svg width={chartWidth} height={height}>
          <Line x1={padX} y1={baselineY} x2={chartWidth - padX} y2={baselineY} stroke={colors.hairline} strokeWidth={1} />
          {data.map((d, i) => {
            const x = padX + i * (groupW + groupGap);
            const hA = d.a > 0 ? Math.max(2, (d.a / maxVal) * (plotH - 4)) : 0;
            const hB = d.b > 0 ? Math.max(2, (d.b / maxVal) * (plotH - 4)) : 0;
            const shortLabel = d.label.split(" ")[0] ?? d.label;
            return (
              <G key={`${d.label}-${i}`}>
                {hA > 0 ? (
                  <Rect x={x} y={baselineY - hA} width={barW} height={hA} rx={3} fill={colors.green} />
                ) : null}
                {hB > 0 ? (
                  <Rect
                    x={x + barW + innerGap}
                    y={baselineY - hB}
                    width={barW}
                    height={hB}
                    rx={3}
                    fill={colors.danger}
                  />
                ) : null}
                <SvgText
                  x={x + groupW / 2}
                  y={height - 8}
                  fontSize={10}
                  fill={colors.inkMuted}
                  textAnchor="middle"
                >
                  {shortLabel}
                </SvgText>
              </G>
            );
          })}
        </Svg>
      </ScrollView>
    </View>
  );
}

export function DoughnutChart({
  segments,
  size = 140,
  strokeWidth = 20,
  centerLabel,
}: {
  segments: Array<{ label: string; value: number; color: string }>;
  size?: number;
  strokeWidth?: number;
  centerLabel?: string;
}) {
  const { colors } = useTheme();
  const total = segments.reduce((sum, s) => sum + Math.max(0, s.value), 0);
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let cumulative = 0;

  return (
    <View style={styles.doughnutWrap}>
      <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
        <Svg width={size} height={size}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={colors.hairline}
            strokeWidth={strokeWidth}
            fill="none"
          />
          {total > 0
            ? segments.map((seg, idx) => {
                if (seg.value <= 0) return null;
                const fraction = seg.value / total;
                const dash = fraction * circumference;
                const rotation = -90 + (cumulative / total) * 360;
                cumulative += seg.value;
                return (
                  <Circle
                    key={`${seg.label}-${idx}`}
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    stroke={seg.color}
                    strokeWidth={strokeWidth}
                    strokeDasharray={`${dash} ${circumference}`}
                    fill="none"
                    rotation={rotation}
                    origin={`${size / 2}, ${size / 2}`}
                  />
                );
              })
            : null}
        </Svg>
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <View style={styles.doughnutCenter}>
            <Text style={[styles.doughnutValue, { color: colors.ink }]}>{total}</Text>
            {centerLabel ? <Text style={[styles.doughnutLabel, { color: colors.inkMuted }]}>{centerLabel}</Text> : null}
          </View>
        </View>
      </View>
      <View accessibilityLabel="Yearly result legend" style={styles.doughnutLegend}>
        {segments.map((seg) => (
          <View key={seg.label} style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: seg.color }]} />
            <Text style={[styles.legendText, { color: colors.inkSecondary }]}>
              {seg.label}: {seg.value}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { fontSize: 13, paddingVertical: 12 },
  legendRow: { flexDirection: "row", gap: 16, alignItems: "center" },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { fontSize: 13, fontWeight: "500" },
  doughnutWrap: { flexDirection: "row", alignItems: "center", gap: 16 },
  doughnutCenter: { flex: 1, alignItems: "center", justifyContent: "center" },
  doughnutValue: { fontSize: 22, fontWeight: "700" },
  doughnutLabel: { fontSize: 11, fontWeight: "500" },
  doughnutLegend: { gap: 8, flex: 1, minWidth: 110 },
});
