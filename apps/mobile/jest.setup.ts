jest.mock("react-native-reanimated", () => require("react-native-reanimated/mock"));

jest.mock("uniwind", () => ({
  Uniwind: { setTheme: jest.fn() },
  useUniwind: () => ({ theme: "light" }),
}));

jest.mock("heroui-native", () => {
  const mockReact = require("react");
  const { Pressable, Text, TextInput, View } = require("react-native");
  const TabsContext = mockReact.createContext({});
  const SearchContext = mockReact.createContext({ text: "", setText: () => {} });
  const SheetContext = mockReact.createContext({ dismiss: () => {} });

  function renderChildren(children: unknown, onPress?: () => void): unknown {
    if (typeof children === "string" || typeof children === "number") {
      return mockReact.createElement(Text, { onPress }, children);
    }
    if (Array.isArray(children)) {
      return children.map((child: unknown) => renderChildren(child, onPress));
    }
    return children;
  }

  function host(name: string, kind: string): any {
    const Comp = Object.assign(
      (props: Record<string, unknown>) => {
      const { children, isOpen, onValueChange, onChange, ...rest } = props;
      if (isOpen === false) return null;
      if (kind === "tabs") {
        return mockReact.createElement(
          TabsContext.Provider,
          { value: { onValueChange } },
          mockReact.createElement(View, rest, children),
        );
      }
      if (kind === "trigger") {
        const ctx = mockReact.useContext(TabsContext);
        const onPress = () => ctx.onValueChange?.(rest.value);
        return mockReact.createElement(Pressable, { ...rest, onPress }, renderChildren(children, onPress));
      }
      if (kind === "search") {
        return mockReact.createElement(
          SearchContext.Provider,
          { value: { text: props.value, setText: onChange } },
          mockReact.createElement(View, rest, children),
        );
      }
      if (kind === "search-input") {
        const ctx = mockReact.useContext(SearchContext);
        return mockReact.createElement(TextInput, { ...rest, value: ctx.text, onChangeText: ctx.setText });
      }
      if (kind === "input") return mockReact.createElement(TextInput, rest);
      if (kind === "text") return mockReact.createElement(Text, rest, children);
      if (kind === "press") {
        const press = rest.onPress;
        const onPress = () => {
          if (typeof press === "function") press();
        };
        return mockReact.createElement(Pressable, rest, renderChildren(children, onPress));
      }
      return mockReact.createElement(View, rest, children);
      },
      { displayName: name },
    );
    return Comp;
  }

  const Button = host("Button", "press");
  Button.Label = host("Button.Label", "text");
  const Chip = host("Chip", "press");
  Chip.Label = host("Chip.Label", "text");
  const Card = host("Card", "view");
  Card.Title = host("Card.Title", "text");
  Card.Description = host("Card.Description", "text");
  const Alert = host("Alert", "view");
  Alert.Indicator = host("Alert.Indicator", "view");
  Alert.Content = host("Alert.Content", "view");
  Alert.Title = host("Alert.Title", "text");
  const Avatar = host("Avatar", "view");
  Avatar.Image = host("Avatar.Image", "view");
  Avatar.Fallback = host("Avatar.Fallback", "text");
  const SearchField = host("SearchField", "search");
  SearchField.Group = host("SearchField.Group", "view");
  SearchField.SearchIcon = host("SearchField.SearchIcon", "view");
  SearchField.Input = host("SearchField.Input", "search-input");
  SearchField.ClearButton = host("SearchField.ClearButton", "press");
  const Tabs = host("Tabs", "tabs");
  Tabs.List = host("Tabs.List", "view");
  Tabs.Indicator = host("Tabs.Indicator", "view");
  Tabs.Trigger = host("Tabs.Trigger", "trigger");
  Tabs.Label = host("Tabs.Label", "text");
  const TagContext = mockReact.createContext({
    selectionMode: "single",
    selectedKeys: new Set<string>(),
    onSelectionChange: (_keys: Set<string>) => {},
  });
  function TagGroup(props: Record<string, unknown>) {
    return mockReact.createElement(
      TagContext.Provider,
      {
        value: {
          selectionMode: props.selectionMode,
          selectedKeys: props.selectedKeys ?? new Set(),
          onSelectionChange: props.onSelectionChange,
        },
      },
      props.children,
    );
  }
  TagGroup.List = host("TagGroup.List", "view");
  TagGroup.Item = function TagItem(props: Record<string, unknown>) {
    const ctx = mockReact.useContext(TagContext);
    const selected =
      ctx.selectedKeys && typeof ctx.selectedKeys.has === "function" ? ctx.selectedKeys.has(String(props.id)) : false;
    return mockReact.createElement(
      Pressable,
      {
        accessibilityRole: "button",
        accessibilityState: { selected },
        onPress: () => {
          const current = new Set<string>(ctx.selectedKeys ?? []);
          const id = String(props.id);
          if (ctx.selectionMode === "multiple") {
            if (current.has(id)) current.delete(id);
            else current.add(id);
          } else {
            current.clear();
            current.add(id);
          }
          ctx.onSelectionChange?.(current);
        },
      },
      mockReact.createElement(Text, null, props.children),
    );
  };

  const MenuContext = mockReact.createContext({ open: false, setOpen: (_open: boolean) => {} });
  function Menu(props: Record<string, unknown>) {
    const [open, setOpen] = mockReact.useState(false);
    return mockReact.createElement(MenuContext.Provider, { value: { open, setOpen } }, props.children);
  }
  Menu.Trigger = function MenuTrigger(props: Record<string, unknown>) {
    const ctx = mockReact.useContext(MenuContext);
    const openMenu = () => ctx.setOpen(true);
    if (props.asChild && mockReact.isValidElement(props.children)) {
      const child = props.children as { props?: { onPress?: () => void } };
      return mockReact.cloneElement(props.children, {
        onPress: () => {
          openMenu();
          child.props?.onPress?.();
        },
      });
    }
    return mockReact.createElement(
      Pressable,
      { accessibilityLabel: props.accessibilityLabel, onPress: openMenu },
      props.children,
    );
  };
  Menu.Portal = host("Menu.Portal", "view");
  Menu.Overlay = host("Menu.Overlay", "view");
  Menu.Content = function MenuContent(props: Record<string, unknown>) {
    const ctx = mockReact.useContext(MenuContext);
    if (!ctx.open) return null;
    return mockReact.createElement(View, props, props.children);
  };
  Menu.Item = function MenuItem(props: Record<string, unknown>) {
    return mockReact.createElement(
      Pressable,
      { accessibilityLabel: props.accessibilityLabel, onPress: props.onPress },
      props.children,
    );
  };
  Menu.ItemTitle = host("Menu.ItemTitle", "text");

  const PopoverContext = mockReact.createContext({
    open: false,
    setOpen: (_open: boolean) => {},
  });
  function Popover(props: Record<string, unknown>) {
    const [inner, setInner] = mockReact.useState(Boolean(props.isOpen));
    const open = props.isOpen === undefined ? inner : Boolean(props.isOpen);
    const setOpen = (next: boolean) => {
      setInner(next);
      if (typeof props.onOpenChange === "function") props.onOpenChange(next);
    };
    return mockReact.createElement(PopoverContext.Provider, { value: { open, setOpen } }, props.children);
  }
  Popover.Trigger = function PopoverTrigger(props: Record<string, unknown>) {
    const ctx = mockReact.useContext(PopoverContext);
    const openPopover = () => ctx.setOpen(true);
    if (props.asChild && mockReact.isValidElement(props.children)) {
      const child = props.children as { props?: { onPress?: () => void } };
      return mockReact.cloneElement(props.children, {
        onPress: () => {
          openPopover();
          child.props?.onPress?.();
        },
      });
    }
    return mockReact.createElement(
      Pressable,
      { accessibilityLabel: props.accessibilityLabel, accessibilityRole: "button", onPress: openPopover },
      props.children,
    );
  };
  Popover.Portal = host("Popover.Portal", "view");
  Popover.Overlay = host("Popover.Overlay", "view");
  Popover.Content = function PopoverContent(props: Record<string, unknown>) {
    const ctx = mockReact.useContext(PopoverContext);
    if (!ctx.open) return null;
    return mockReact.createElement(View, props, props.children);
  };
  Popover.Title = host("Popover.Title", "text");
  Popover.Description = host("Popover.Description", "text");
  Popover.Close = host("Popover.Close", "press");
  Popover.Arrow = host("Popover.Arrow", "view");

  const Dialog = host("Dialog", "view");
  Dialog.Portal = host("Dialog.Portal", "view");
  Dialog.Overlay = host("Dialog.Overlay", "view");
  Dialog.Content = host("Dialog.Content", "view");
  Dialog.Title = host("Dialog.Title", "text");
  Dialog.Description = host("Dialog.Description", "text");
  Dialog.Close = host("Dialog.Close", "press");

  const ListGroup = host("ListGroup", "view");
  ListGroup.Item = function ListGroupItem(props: Record<string, unknown>) {
    const onPress = () => {
      if (typeof props.onPress === "function") props.onPress();
    };
    return mockReact.createElement(
      Pressable,
      {
        accessibilityRole: "button",
        accessibilityLabel: props.accessibilityLabel,
        accessibilityState: props.accessibilityState,
        onPress,
      },
      renderChildren(props.children, onPress),
    );
  };
  ListGroup.ItemContent = host("ListGroup.ItemContent", "view");
  ListGroup.ItemTitle = host("ListGroup.ItemTitle", "text");
  ListGroup.ItemDescription = host("ListGroup.ItemDescription", "text");
  ListGroup.ItemPrefix = host("ListGroup.ItemPrefix", "view");
  ListGroup.ItemSuffix = host("ListGroup.ItemSuffix", "view");

  function ControlField(props: Record<string, unknown>) {
    const onPress = () => {
      const change = props.onSelectedChange;
      if (typeof change === "function") change(!props.isSelected);
    };
    return mockReact.createElement(
      Pressable,
      {
        accessibilityRole: "switch",
        accessibilityLabel: props.accessibilityLabel,
        accessibilityState: { checked: Boolean(props.isSelected), disabled: Boolean(props.isDisabled) },
        onPress,
      },
      renderChildren(props.children, onPress),
    );
  }
  ControlField.Indicator = host("ControlField.Indicator", "view");

  const BottomSheet = mockReact.forwardRef(function BottomSheetMock(
    props: Record<string, unknown>,
    ref: unknown,
  ) {
    const [open, setOpen] = mockReact.useState(false);
    const propsRef = mockReact.useRef(props);
    propsRef.current = props;
    const dismiss = () => {
      setOpen(false);
      const onDidDismiss = propsRef.current.onDidDismiss;
      if (typeof onDidDismiss === "function") onDidDismiss({});
    };
    mockReact.useImperativeHandle(ref, () => ({
      present: () => setOpen(true),
      resize: () => {},
      dismiss,
      dismissStack: dismiss,
    }));
    if (!open) return null;
    return mockReact.createElement(
      SheetContext.Provider,
      { value: { dismiss } },
      mockReact.createElement(View, null, props.children),
    );
  });
  BottomSheet.Content = host("BottomSheet.Content", "view");
  BottomSheet.Header = host("BottomSheet.Header", "view");
  BottomSheet.Body = host("BottomSheet.Body", "view");
  BottomSheet.Footer = host("BottomSheet.Footer", "view");
  BottomSheet.Title = host("BottomSheet.Title", "text");
  BottomSheet.Description = host("BottomSheet.Description", "text");
  BottomSheet.Close = function BottomSheetClose(props: Record<string, unknown>) {
    const sheet = mockReact.useContext(SheetContext);
    const onPress = () => {
      sheet.dismiss();
      if (typeof props.onPress === "function") props.onPress();
    };
    return mockReact.createElement(
      Pressable,
      {
        accessibilityRole: "button",
        accessibilityLabel: props.accessibilityLabel ?? "Close",
        onPress,
      },
      props.children,
    );
  };

  return {
    HeroUINativeProvider: ({ children }: { children: unknown }) => children,
    useToast: jest.fn(() => ({ toast: { show: jest.fn() } })),
    BottomSheet,
    Button,
    Card,
    Chip,
    CloseButton: host("CloseButton", "press"),
    Description: host("Description", "text"),
    Dialog,
    FieldError: host("FieldError", "text"),
    Input: host("Input", "input"),
    Label: host("Label", "text"),
    SearchField,
    Separator: host("Separator", "view"),
    Skeleton: host("Skeleton", "view"),
    Spinner: host("Spinner", "view"),
    Alert,
    Avatar,
    Tabs,
    TagGroup,
    Slider: (() => {
      const Slider = host("Slider", "view");
      Slider.Output = host("Slider.Output", "text");
      Slider.Track = host("Slider.Track", "view");
      Slider.Fill = host("Slider.Fill", "view");
      Slider.Thumb = host("Slider.Thumb", "view");
      return Slider;
    })(),
    Menu,
    Popover,
    ListGroup,
    ControlField,
    TextArea: host("TextArea", "input"),
    TextField: host("TextField", "view"),
  };
});

jest.mock("react-native-safe-area-context", () => {
  const mockReact = require("react");
  const { View } = require("react-native");
  const insets = { top: 0, right: 0, bottom: 0, left: 0 };
  const frame = { x: 0, y: 0, width: 390, height: 844 };
  const SafeAreaInsetsContext = mockReact.createContext(insets);
  const SafeAreaFrameContext = mockReact.createContext(frame);
  return {
    SafeAreaProvider: ({ children }: { children: unknown }) => children,
    SafeAreaView: ({ children, ...props }: { children: unknown }) =>
      mockReact.createElement(View, props, children),
    useSafeAreaInsets: () => mockReact.useContext(SafeAreaInsetsContext),
    useSafeAreaFrame: () => mockReact.useContext(SafeAreaFrameContext),
    SafeAreaInsetsContext,
    SafeAreaFrameContext,
    initialWindowMetrics: { insets, frame },
  };
});

jest.mock("react-native-svg", () => {
  const mockReact = require("react");
  const { Text, View } = require("react-native");
  const mockComponent = (name: string) => {
    const Comp = ({ children, ...props }: { children?: unknown }) =>
      mockReact.createElement(View, { accessibilityLabel: name, ...props }, children);
    Comp.displayName = name;
    return Comp;
  };
  const SvgText = ({ children, ...props }: { children?: unknown }) =>
    mockReact.createElement(Text, props, children);
  return {
    __esModule: true,
    default: mockComponent("Svg"),
    Svg: mockComponent("Svg"),
    Circle: mockComponent("Circle"),
    Rect: mockComponent("Rect"),
    Line: mockComponent("Line"),
    Path: mockComponent("Path"),
    G: mockComponent("G"),
    Text: SvgText,
  };
});

jest.mock("lucide-react-native", () => {
  const mockReact = require("react");
  const { View } = require("react-native");
  return new Proxy(
    {},
    {
      get: (_target, prop: string) => {
        const Icon = (props: Record<string, unknown>) =>
          mockReact.createElement(View, { accessibilityLabel: prop, ...props });
        Icon.displayName = prop;
        return Icon;
      },
    },
  );
});

jest.mock("react-native-view-shot", () => {
  const mockReact = require("react");
  const { View } = require("react-native");
  const ViewShot = mockReact.forwardRef(({ children, ...props }: { children?: unknown }, ref: unknown) => {
    mockReact.useImperativeHandle(ref, () => ({
      capture: jest.fn().mockResolvedValue("file:///tmp/lineup.png"),
    }));
    return mockReact.createElement(View, props, children);
  });
  return { __esModule: true, default: ViewShot };
});

jest.mock("expo-sharing", () => ({
  isAvailableAsync: jest.fn().mockResolvedValue(true),
  shareAsync: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("expo-image-picker", () => ({
  requestMediaLibraryPermissionsAsync: jest.fn().mockResolvedValue({ granted: true }),
  launchImageLibraryAsync: jest.fn().mockResolvedValue({ canceled: true, assets: [] }),
}));

jest.mock("expo-document-picker", () => ({
  getDocumentAsync: jest.fn().mockResolvedValue({ canceled: true, assets: [] }),
}));

jest.mock("expo-file-system/legacy", () => ({
  readAsStringAsync: jest.fn().mockResolvedValue(""),
}));

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn().mockResolvedValue(null),
  setItemAsync: jest.fn().mockResolvedValue(undefined),
  deleteItemAsync: jest.fn().mockResolvedValue(undefined),
}));
