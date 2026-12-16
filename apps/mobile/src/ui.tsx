import { userInitials } from "@myclub/shared";
import { ArrowDown, ArrowUp } from "lucide-react-native";
import { forwardRef, useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TurboModuleRegistry,
  useWindowDimensions,
  View,
  type ScrollViewInstance,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import {
  Alert,
  Avatar,
  BottomSheet,
  Button as HeroButton,
  Card as HeroCard,
  Chip,
  CloseButton,
  Description,
  Dialog,
  FieldError,
  Input,
  Label,
  SearchField,
  Separator,
  Skeleton,
  Spinner,
  Tabs,
  TextArea,
  TextField,
  type BottomSheetRef,
} from "heroui-native";
import { useTheme } from "./theme";

type ChipColor = "accent" | "default" | "success" | "warning" | "danger";

/** Status colors follow the web app's HeroUI Chip mapping, including the leisure purple chip. */
function chipTone(tone: string | undefined, isDark: boolean): { color: ChipColor; className?: string; labelClassName?: string } {
  const purple = tone === "leisure" || tone === "late" || tone === "admin";
  if (purple) {
    return {
      color: "default",
      className: isDark ? "bg-[#3b2a66]" : "bg-[#ede9fe]",
      labelClassName: isDark ? "text-[#c4b5fd]" : "text-[#6d28d9]",
    };
  }
  if (tone === "match" || tone === "primary") return { color: "accent" };
  if (tone === "training" || tone === "maybe" || tone === "injured" || tone === "warning") return { color: "warning" };
  if (tone === "friendly" || tone === "present" || tone === "income" || tone === "win" || tone === "active" || tone === "success") {
    return { color: "success" };
  }
  if (tone === "absent" || tone === "expense" || tone === "loss" || tone === "left" || tone === "danger") {
    return { color: "danger" };
  }
  return { color: "default" };
}

function stripFlex(style?: StyleProp<ViewStyle>) {
  const flat = StyleSheet.flatten(style);
  if (!flat) return undefined;
  const { flex: _flex, flexGrow: _flexGrow, flexBasis: _flexBasis, ...rest } = flat;
  return rest;
}

export function Field({
  label,
  error,
  hint,
  ...inputProps
}: { label: string; error?: string | null; hint?: string } & TextInputProps) {
  const invalid = Boolean(error);
  const Control = inputProps.multiline ? TextArea : Input;
  return (
    <TextField isInvalid={invalid} className="gap-1.5">
      <Label>{label}</Label>
      <Control accessibilityLabel={label} variant="primary" {...inputProps} />
      {error ? <FieldError>{error}</FieldError> : null}
      {!error && hint ? <Description>{hint}</Description> : null}
    </TextField>
  );
}

export const Button = forwardRef<
  ComponentRef<typeof Pressable>,
  {
    label: string;
    onPress: () => void;
    disabled?: boolean;
    kind?: "primary" | "utility" | "danger" | "ghost" | "danger-ghost";
    selected?: boolean;
    compact?: boolean;
    icon?: ReactNode;
    /** `only` hides the label (accessibility name kept). `leading` shows icon + label like the web app. */
    iconPlacement?: "only" | "leading";
    style?: StyleProp<ViewStyle>;
  }
>(function Button(
  {
    label,
    onPress,
    disabled,
    kind = "primary",
    selected,
    compact,
    icon,
    iconPlacement = "only",
    style,
  },
  ref,
) {
  const { colors } = useTheme();
  const [tipOpen, setTipOpen] = useState(false);
  const iconOnly = Boolean(icon) && iconPlacement === "only";
  const dangerGhost = kind === "danger-ghost";
  const variant =
    kind === "danger"
      ? "danger"
      : dangerGhost || kind === "ghost"
        ? "ghost"
        : kind === "utility" && !selected
          ? "outline"
          : "primary";
  const operational = iconOnly && (kind === "primary" || kind === undefined) && !selected;

  const button = (
    <HeroButton
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={label}
      variant={variant}
      size={compact ? "sm" : "md"}
      isIconOnly={iconOnly}
      isDisabled={disabled}
      onPress={onPress}
      onLongPress={iconOnly ? () => setTipOpen(true) : undefined}
      className={operational ? "bg-[#1aae39]" : undefined}
      style={iconOnly ? stripFlex(style) : style}
    >
      {icon && iconPlacement === "leading" ? icon : null}
      {iconOnly ? (
        icon
      ) : (
        <HeroButton.Label style={dangerGhost ? { color: colors.danger } : undefined}>{label}</HeroButton.Label>
      )}
    </HeroButton>
  );
  if (!iconOnly || !tipOpen) return button;
  return (
    <>
      {button}
      <Modal transparent animationType="fade" visible onRequestClose={() => setTipOpen(false)}>
        <Pressable style={styles.tipBackdrop} onPress={() => setTipOpen(false)}>
          <View style={[styles.tip, { backgroundColor: colors.ink }]}>
            <Text style={[styles.tipText, { color: colors.canvas }]}>{label}</Text>
          </View>
        </Pressable>
      </Modal>
    </>
  );
});

export function Banner({ text, ok, tone }: { text: string; ok?: boolean; tone?: "error" | "ok" | "warning" }) {
  const resolved = tone ?? (ok ? "ok" : "error");
  const status = resolved === "ok" ? "success" : resolved === "warning" ? "warning" : "danger";
  return (
    <Alert status={status} className="items-center">
      <Alert.Indicator />
      <Alert.Content>
        <Alert.Title>{text}</Alert.Title>
      </Alert.Content>
    </Alert>
  );
}

export function Pill({ text, tone }: { text: string; tone?: string }) {
  const { isDark } = useTheme();
  const toneStyle = chipTone(tone, isDark);
  return (
    <Chip size="sm" variant="soft" color={toneStyle.color} className={toneStyle.className}>
      <Chip.Label className={toneStyle.labelClassName}>{text}</Chip.Label>
    </Chip>
  );
}

export function Card({
  children,
  style,
  onPress,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
}) {
  const card = (
    <HeroCard variant="default" className="rounded-2xl p-4 gap-2.5" style={style}>
      {children}
    </HeroCard>
  );
  if (!onPress) return card;
  return (
    <Pressable accessibilityRole="button" onPress={onPress}>
      {card}
    </Pressable>
  );
}

export function SectionHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.flex}>
        <Text style={[styles.sectionTitle, { color: colors.ink }]}>{title}</Text>
        {subtitle ? <Text style={[styles.sectionSub, { color: colors.inkMuted }]}>{subtitle}</Text> : null}
      </View>
      {action}
    </View>
  );
}

export function EmptyState({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <Card style={styles.empty}>
      <HeroCard.Title className="text-center text-base">{title}</HeroCard.Title>
      {subtitle ? <HeroCard.Description className="text-center">{subtitle}</HeroCard.Description> : null}
      {action ? <View style={{ marginTop: 8 }}>{action}</View> : null}
    </Card>
  );
}

export function SkeletonBlock({ height = 64 }: { height?: number }) {
  return <Skeleton variant="shimmer" className="w-full rounded-xl" style={{ height }} />;
}

export function LoadingView({ label }: { label?: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.loadingWrap}>
      <Spinner size="md" color={colors.primary} />
      {label ? <Text style={{ color: colors.inkMuted, fontSize: 14 }}>{label}</Text> : null}
    </View>
  );
}

export function AvatarBadge({
  name,
  uri,
  size = 44,
}: {
  name: string;
  uri?: string | null;
  size?: number;
}) {
  const avatarSize = size >= 64 ? "lg" : size >= 48 ? "md" : "sm";
  return (
    <Avatar size={avatarSize} color="accent" style={{ width: size, height: size }}>
      {uri ? <Avatar.Image source={{ uri }} accessibilityLabel={name} /> : null}
      <Avatar.Fallback>{userInitials(name) || "?"}</Avatar.Fallback>
    </Avatar>
  );
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <Tabs value={value} onValueChange={(next) => onChange(next as T)}>
      <Tabs.List>
        <Tabs.Indicator />
        {options.map((opt) => (
          <Tabs.Trigger key={opt.value} value={opt.value}>
            <Tabs.Label onPress={() => onChange(opt.value)}>{opt.label}</Tabs.Label>
          </Tabs.Trigger>
        ))}
      </Tabs.List>
    </Tabs>
  );
}

export function OptionChips<T extends string>({
  label,
  options,
  value,
  onChange,
  multi,
  selectedValues,
  onToggleMulti,
}: {
  label?: string;
  options: Array<{ value: T; label: string }>;
  value?: T;
  onChange?: (next: T) => void;
  multi?: boolean;
  selectedValues?: readonly string[];
  onToggleMulti?: (item: T) => void;
}) {
  return (
    <View style={styles.field}>
      {label ? <Label>{label}</Label> : null}
      <View style={styles.chipRow}>
        {options.map((opt) => {
          const active = multi ? Boolean(selectedValues?.includes(opt.value)) : value === opt.value;
          return (
            <Chip
              key={opt.value}
              size="sm"
              variant={active ? "primary" : "soft"}
              color={active ? "accent" : "default"}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => {
                if (multi) onToggleMulti?.(opt.value);
                else onChange?.(opt.value);
              }}
            >
              <Chip.Label>{opt.label}</Chip.Label>
            </Chip>
          );
        })}
      </View>
    </View>
  );
}

export function SearchSortBar({
  search,
  onSearchChange,
  placeholder = "Search…",
  sortOptions,
  sortColumn,
  sortDirection,
  onSortChange,
}: {
  search: string;
  onSearchChange: (text: string) => void;
  placeholder?: string;
  sortOptions?: Array<{ column: string; label: string }>;
  sortColumn?: string;
  sortDirection?: "ascending" | "descending";
  onSortChange?: (column: string) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 8 }}>
      <SearchField value={search} onChange={onSearchChange}>
        <SearchField.Group>
          <SearchField.SearchIcon />
          <SearchField.Input placeholder={placeholder} accessibilityLabel={placeholder} />
          <SearchField.ClearButton />
        </SearchField.Group>
      </SearchField>
      {sortOptions && sortOptions.length > 0 && onSortChange ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sortRow}>
          {sortOptions.map((opt) => {
            const active = sortColumn === opt.column;
            return (
              <Chip
                key={opt.column}
                size="sm"
                variant={active ? "primary" : "soft"}
                color={active ? "accent" : "default"}
                accessibilityRole="button"
                onPress={() => onSortChange(opt.column)}
              >
                <Chip.Label>{opt.label}</Chip.Label>
                {active ? (
                  sortDirection === "ascending" ? (
                    <ArrowUp size={13} color={colors.primary} />
                  ) : (
                    <ArrowDown size={13} color={colors.primary} />
                  )
                ) : null}
              </Chip>
            );
          })}
        </ScrollView>
      ) : null}
    </View>
  );
}

type SheetPanelProps = {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  /** Control pinned to the upper left of the sheet, beside the close button. */
  leading?: ReactNode;
  /** Extra style for the sheet surface. Use it to match a screen's side padding. */
  contentStyle?: StyleProp<ViewStyle>;
  /** Extra classes for the native sheet surface, where CSS padding would override `contentStyle`. */
  contentClassName?: string;
};

/**
 * TrueSheet's JS package throws while loading when its native module is absent.
 * Expo Go has no TrueSheet binary, and HeroUI then reports the package as missing.
 * Web uses TrueSheet's web build, which does not need that native module.
 */
function trueSheetIsLinked() {
  return Platform.OS === "web" || TurboModuleRegistry.get("TrueSheetModule") != null;
}

/**
 * Presents a native bottom sheet through HeroUI Native BottomSheet (TrueSheet).
 * `visible` calls present and dismiss; dragging the sheet closed calls `onClose`.
 * Expo Go, which cannot link TrueSheet, uses the same content in a bottom dialog.
 */
export function BottomSheetPanel(props: SheetPanelProps) {
  if (!trueSheetIsLinked()) return <DialogSheet {...props} placement="bottom" />;
  return <NativeBottomSheet {...props} />;
}

function NativeBottomSheet({
  visible,
  title,
  onClose,
  children,
  footer,
  leading,
  contentStyle,
  contentClassName,
}: SheetPanelProps) {
  const { height } = useWindowDimensions();
  const sheetRef = useRef<BottomSheetRef>(null);
  const scrollRef = useRef<ScrollViewInstance>(null);
  /** Skips dismiss while the sheet is already closed, which TrueSheet warns about. */
  const isPresentedRef = useRef(false);
  const visibleRef = useRef(visible);
  visibleRef.current = visible;

  useEffect(() => {
    if (visible) {
      isPresentedRef.current = true;
      sheetRef.current?.present();
    } else if (isPresentedRef.current) {
      sheetRef.current?.dismiss();
    }
  }, [visible]);

  const handleDidDismiss = useCallback(() => {
    isPresentedRef.current = false;
    if (visibleRef.current) onClose();
  }, [onClose]);

  return (
    <BottomSheet
      ref={sheetRef}
      scrollableRef={scrollRef as RefObject<ScrollViewInstance | null>}
      onDidDismiss={handleDidDismiss}
    >
      <BottomSheet.Content className={contentClassName} style={contentStyle}>
        <BottomSheet.Header>
          {leading ? (
            <View style={styles.sheetHeading}>
              <View style={styles.modalHeader}>
                <View style={styles.flex}>{leading}</View>
                <BottomSheet.Close accessibilityLabel="Close" />
              </View>
              {title ? <BottomSheet.Title>{title}</BottomSheet.Title> : null}
            </View>
          ) : (
            <View style={styles.modalHeader}>
              <BottomSheet.Title style={styles.flex}>{title}</BottomSheet.Title>
              <BottomSheet.Close accessibilityLabel="Close" />
            </View>
          )}
          <Separator />
        </BottomSheet.Header>
        <BottomSheet.Body>
          <ScrollView
            ref={scrollRef}
            style={{ maxHeight: Math.max(240, Math.round(height * 0.55)) }}
            contentContainerStyle={styles.modalBody}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        </BottomSheet.Body>
        {footer ? (
          <BottomSheet.Footer isSticky>
            <View style={styles.modalFooter}>{footer}</View>
          </BottomSheet.Footer>
        ) : null}
      </BottomSheet.Content>
    </BottomSheet>
  );
}

export function ModalSheet(props: SheetPanelProps) {
  return <DialogSheet {...props} placement="center" />;
}

function DialogSheet({
  visible,
  title,
  onClose,
  children,
  footer,
  leading,
  placement,
  contentStyle,
}: SheetPanelProps & { placement: "center" | "bottom" }) {
  const { height } = useWindowDimensions();
  const bottom = placement === "bottom";
  return (
    <Dialog isOpen={visible} onOpenChange={(open) => { if (!open) onClose(); }}>
      <Dialog.Portal style={bottom ? styles.sheetPortal : undefined}>
        <Dialog.Overlay />
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={bottom ? styles.sheetAvoid : styles.modalAvoid}
        >
          <Dialog.Content style={[bottom ? styles.sheetContent : styles.dialogContent, contentStyle]}>
            {leading ? (
              <View style={styles.sheetHeading}>
                <View style={styles.modalHeader}>
                  <View style={styles.flex}>{leading}</View>
                  <CloseButton accessibilityLabel="Close" onPress={onClose} />
                </View>
                {title ? <Dialog.Title>{title}</Dialog.Title> : null}
              </View>
            ) : (
              <View style={styles.modalHeader}>
                <Dialog.Title style={styles.flex}>{title}</Dialog.Title>
                <CloseButton accessibilityLabel="Close" onPress={onClose} />
              </View>
            )}
            <Separator />
            <ScrollView
              style={{ maxHeight: Math.max(240, Math.round(height * 0.55)) }}
              contentContainerStyle={styles.modalBody}
              keyboardShouldPersistTaps="handled"
            >
              {children}
            </ScrollView>
            {footer ? <View style={styles.modalFooter}>{footer}</View> : null}
          </Dialog.Content>
        </KeyboardAvoidingView>
      </Dialog.Portal>
    </Dialog>
  );
}

export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  danger,
  pending,
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  pending?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Dialog isOpen={visible} onOpenChange={(open) => { if (!open) onCancel(); }}>
      <Dialog.Portal>
        <Dialog.Overlay />
        <Dialog.Content style={styles.confirmContent}>
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Description>{message}</Dialog.Description>
          <View style={styles.dialogActions}>
            <Button label={cancelLabel} kind="utility" onPress={onCancel} disabled={pending} style={styles.flex} />
            <Button
              label={pending ? "Working…" : confirmLabel}
              kind={danger ? "danger" : "primary"}
              onPress={onConfirm}
              disabled={pending}
              style={styles.flex}
            />
          </View>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  field: { gap: 6 },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  sectionTitle: { fontSize: 22, fontWeight: "700", letterSpacing: -0.66 },
  sectionSub: { fontSize: 13, lineHeight: 18 },
  empty: { alignItems: "center", paddingVertical: 24, gap: 6 },
  loadingWrap: { padding: 32, alignItems: "center", justifyContent: "center", gap: 10 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  sortRow: { gap: 8, paddingVertical: 2 },
  modalAvoid: { width: "100%", maxWidth: 520, paddingHorizontal: 16 },
  sheetPortal: { justifyContent: "flex-end", padding: 0 },
  sheetAvoid: { width: "100%", maxWidth: 520 },
  sheetContent: {
    width: "100%",
    maxWidth: 520,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    padding: 16,
    gap: 14,
  },
  dialogContent: {
    width: "100%",
    maxWidth: 520,
    borderRadius: 16,
    padding: 16,
    gap: 14,
  },
  confirmContent: {
    width: "100%",
    maxWidth: 380,
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  sheetHeading: { gap: 8 },
  modalBody: { gap: 14, paddingBottom: 8 },
  modalFooter: { flexDirection: "row", gap: 10 },
  dialogActions: { flexDirection: "row", gap: 10, marginTop: 4 },
  tipBackdrop: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  tip: { borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, maxWidth: 240 },
  tipText: { fontSize: 13, fontWeight: "600" },
});
