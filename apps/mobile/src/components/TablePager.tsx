import { tablePageNumbers, tablePageSummary } from "@myclub/shared";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "../theme";
import { Button } from "../ui";

export function TablePager({
  page,
  totalPages,
  start,
  end,
  total,
  noun,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  start: number;
  end: number;
  total: number;
  noun: string;
  onPageChange: (page: number) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.row} accessibilityLabel={`${noun} pagination`}>
      <Text style={[styles.summary, { color: colors.inkMuted }]}>
        {tablePageSummary(start, end, total, noun)}
      </Text>
      <View style={styles.controls}>
        <Button
          label="Prev"
          kind="utility"
          compact
          disabled={page <= 1}
          onPress={() => onPageChange(Math.max(1, page - 1))}
        />
        {tablePageNumbers(page, totalPages).map((entry, index) =>
          entry === "ellipsis" ? (
            <Text key={`ellipsis-${index}`} style={{ color: colors.inkMuted }}>
              …
            </Text>
          ) : (
            <Pressable
              key={entry}
              accessibilityRole="button"
              accessibilityLabel={`Page ${entry}`}
              accessibilityState={{ selected: entry === page }}
              onPress={() => onPageChange(entry)}
              style={[
                styles.page,
                {
                  borderColor: colors.hairline,
                  backgroundColor: entry === page ? colors.ink : colors.card,
                },
              ]}
            >
              <Text style={{ color: entry === page ? colors.canvas : colors.ink, fontWeight: "600" }}>
                {entry}
              </Text>
            </Pressable>
          ),
        )}
        <Button
          label="Next"
          kind="utility"
          compact
          disabled={page >= totalPages}
          onPress={() => onPageChange(Math.min(totalPages, page + 1))}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    flexWrap: "wrap",
  },
  summary: { fontSize: 13, lineHeight: 18 },
  controls: { flexDirection: "row", alignItems: "center", gap: 6, marginLeft: "auto" },
  page: {
    minWidth: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
});
