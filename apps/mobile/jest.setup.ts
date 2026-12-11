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
  const Dialog = host("Dialog", "view");
  Dialog.Portal = host("Dialog.Portal", "view");
  Dialog.Overlay = host("Dialog.Overlay", "view");
  Dialog.Content = host("Dialog.Content", "view");
  Dialog.Title = host("Dialog.Title", "text");
  Dialog.Description = host("Dialog.Description", "text");
  Dialog.Close = host("Dialog.Close", "press");

  return {
    HeroUINativeProvider: ({ children }: { children: unknown }) => children,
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
    TextArea: host("TextArea", "input"),
    TextField: host("TextField", "view"),
  };
});

jest.mock("react-native-safe-area-context", () => {
  const mockReact = require("react");
  const { View } = require("react-native");
  return {
    SafeAreaProvider: ({ children }: { children: unknown }) => children,
    SafeAreaView: ({ children, ...props }: { children: unknown }) =>
      mockReact.createElement(View, props, children),
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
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
